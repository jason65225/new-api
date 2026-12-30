package model

import (
	"bytes"
	"encoding/binary"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"math"
	"os"
	"path/filepath"
	"strings"

	_ "golang.org/x/image/webp"
)

type MediaProbe struct {
	Width      int
	Height     int
	DurationMs int
}

func ProbeMediaPayload(kind, ext string, payload []byte) MediaProbe {
	switch kind {
	case MediaKindIcon, MediaKindImage:
		return probeImage(payload)
	case MediaKindVideo:
		if ext == ".webm" {
			return probeWebM(payload)
		}
		return probeISOBMFF(payload)
	case MediaKindAudio:
		switch ext {
		case ".wav":
			return probeWAV(payload)
		case ".mp3":
			return probeMP3(payload)
		default:
			return probeISOBMFF(payload)
		}
	default:
		return MediaProbe{}
	}
}

func probeImage(payload []byte) MediaProbe {
	cfg, _, err := image.DecodeConfig(bytes.NewReader(payload))
	if err != nil {
		return MediaProbe{}
	}
	return MediaProbe{Width: cfg.Width, Height: cfg.Height}
}

func probeWAV(payload []byte) MediaProbe {
	if len(payload) < 44 || string(payload[0:4]) != "RIFF" || string(payload[8:12]) != "WAVE" {
		return MediaProbe{}
	}
	offset := 12
	var byteRate uint32
	var dataSize uint32
	for offset+8 <= len(payload) {
		chunkID := string(payload[offset : offset+4])
		chunkSize := binary.LittleEndian.Uint32(payload[offset+4 : offset+8])
		next := offset + 8 + int(chunkSize)
		if chunkID == "fmt " && offset+16 <= len(payload) {
			byteRate = binary.LittleEndian.Uint32(payload[offset+16 : offset+20])
		}
		if chunkID == "data" {
			dataSize = chunkSize
			break
		}
		if next <= offset {
			break
		}
		offset = next
		if chunkSize%2 == 1 {
			offset++
		}
	}
	if byteRate == 0 || dataSize == 0 {
		return MediaProbe{}
	}
	ms := int(math.Round(float64(dataSize) * 1000 / float64(byteRate)))
	return MediaProbe{DurationMs: ms}
}

func probeMP3(payload []byte) MediaProbe {
	offset := 0
	if len(payload) >= 10 && string(payload[0:3]) == "ID3" {
		size := int(payload[6]&0x7f)<<21 | int(payload[7]&0x7f)<<14 | int(payload[8]&0x7f)<<7 | int(payload[9]&0x7f)
		offset = 10 + size
	}
	bitrates := [16]int{0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0}
	for offset+4 <= len(payload) {
		if payload[offset] == 0xff && payload[offset+1]&0xe0 == 0xe0 {
			bitrateIdx := int(payload[offset+2] >> 4)
			sampleIdx := int((payload[offset+2] >> 2) & 0x3)
			if bitrateIdx > 0 && bitrateIdx < 15 && sampleIdx < 3 {
				kbps := bitrates[bitrateIdx]
				audioBytes := len(payload) - offset
				if kbps > 0 {
					ms := int(math.Round(float64(audioBytes) * 8 / float64(kbps)))
					return MediaProbe{DurationMs: ms}
				}
			}
		}
		offset++
		if offset > 64*1024 {
			break
		}
	}
	return MediaProbe{}
}

func probeISOBMFF(payload []byte) MediaProbe {
	var probe MediaProbe
	walkISOBMFF(payload, 0, len(payload), &probe)
	return probe
}

func walkISOBMFF(payload []byte, start, end int, probe *MediaProbe) {
	offset := start
	for offset+8 <= end {
		size := int(binary.BigEndian.Uint32(payload[offset : offset+4]))
		typ := string(payload[offset+4 : offset+8])
		header := 8
		if size == 1 && offset+16 <= end {
			size = int(binary.BigEndian.Uint64(payload[offset+8 : offset+16]))
			header = 16
		}
		if size < header || offset+size > end {
			return
		}
		bodyStart := offset + header
		bodyEnd := offset + size
		switch typ {
		case "moov", "trak", "mdia", "minf", "stbl":
			walkISOBMFF(payload, bodyStart, bodyEnd, probe)
		case "mvhd":
			if probe.DurationMs == 0 {
				probe.DurationMs = parseMvhdDuration(payload[bodyStart:bodyEnd])
			}
		case "tkhd":
			w, h := parseTkhdSize(payload[bodyStart:bodyEnd])
			if w > 0 && h > 0 && (probe.Width == 0 || w*h > probe.Width*probe.Height) {
				probe.Width = w
				probe.Height = h
			}
		}
		offset += size
	}
}

func parseMvhdDuration(body []byte) int {
	if len(body) < 20 {
		return 0
	}
	version := body[0]
	var timescale uint32
	var duration uint64
	if version == 1 {
		if len(body) < 32 {
			return 0
		}
		timescale = binary.BigEndian.Uint32(body[20:24])
		duration = binary.BigEndian.Uint64(body[24:32])
	} else {
		timescale = binary.BigEndian.Uint32(body[12:16])
		duration = uint64(binary.BigEndian.Uint32(body[16:20]))
	}
	if timescale == 0 {
		return 0
	}
	return int(math.Round(float64(duration) * 1000 / float64(timescale)))
}

func parseTkhdSize(body []byte) (int, int) {
	if len(body) < 84 {
		return 0, 0
	}
	version := body[0]
	offset := 76
	if version == 1 {
		offset = 88
	}
	if len(body) < offset+8 {
		return 0, 0
	}
	width := int(binary.BigEndian.Uint32(body[offset:offset+4]) >> 16)
	height := int(binary.BigEndian.Uint32(body[offset+4:offset+8]) >> 16)
	return width, height
}

func probeWebM(payload []byte) MediaProbe {
	// Minimal EBML scan for PixelWidth, PixelHeight and Duration.
	probe := MediaProbe{}
	limit := len(payload)
	if limit > 2<<20 {
		limit = 2 << 20
	}
	data := payload[:limit]
	for i := 0; i+4 < len(data); i++ {
		if data[i] == 0xB0 && i+3 < len(data) { // PixelWidth
			if w := readEBMLUint(data[i+1:]); w > 0 {
				probe.Width = w
			}
		}
		if data[i] == 0xBA && i+3 < len(data) { // PixelHeight
			if h := readEBMLUint(data[i+1:]); h > 0 {
				probe.Height = h
			}
		}
		if data[i] == 0x44 && i+1 < len(data) && data[i+1] == 0x89 { // Duration
			if i+4 < len(data) {
				size := int(data[i+2] & 0x7f)
				if size == 4 && i+7 < len(data) {
					bits := binary.BigEndian.Uint32(data[i+3 : i+7])
					probe.DurationMs = int(math.Round(float64(math.Float32frombits(bits))))
				} else if size == 8 && i+11 < len(data) {
					bits := binary.BigEndian.Uint64(data[i+3 : i+11])
					probe.DurationMs = int(math.Round(math.Float64frombits(bits)))
				}
			}
		}
	}
	return probe
}

func readEBMLUint(data []byte) int {
	if len(data) < 2 {
		return 0
	}
	sizeByte := data[0]
	size := 0
	switch {
	case sizeByte&0x80 != 0:
		size = 1
	case sizeByte&0x40 != 0:
		size = 2
	default:
		return 0
	}
	if len(data) < 1+size {
		return 0
	}
	value := 0
	if size == 1 {
		value = int(data[1])
	} else {
		value = int(data[1])<<8 | int(data[2])
	}
	return value
}

func EnsureMediaMetadata(asset *MediaAsset) error {
	if asset == nil {
		return nil
	}
	needsSize := asset.Width <= 0 || asset.Height <= 0
	needsDuration := (asset.MediaKind == MediaKindVideo || asset.MediaKind == MediaKindAudio) && asset.DurationMs <= 0
	if !needsSize && !needsDuration {
		return nil
	}
	if strings.TrimSpace(asset.StoragePath) == "" {
		return nil
	}
	payload, err := os.ReadFile(asset.StoragePath)
	if err != nil {
		return err
	}
	probe := ProbeMediaPayload(asset.MediaKind, strings.ToLower(filepath.Ext(asset.Filename)), payload)
	updates := map[string]any{}
	if asset.Width <= 0 && probe.Width > 0 {
		asset.Width = probe.Width
		updates["width"] = probe.Width
	}
	if asset.Height <= 0 && probe.Height > 0 {
		asset.Height = probe.Height
		updates["height"] = probe.Height
	}
	if asset.DurationMs <= 0 && probe.DurationMs > 0 {
		asset.DurationMs = probe.DurationMs
		updates["duration_ms"] = probe.DurationMs
	}
	if len(updates) == 0 || DB == nil || asset.ID <= 0 {
		return nil
	}
	return DB.Model(asset).Updates(updates).Error
}

func AspectRatioClose(w1, h1, w2, h2 int) bool {
	if w1 <= 0 || h1 <= 0 || w2 <= 0 || h2 <= 0 {
		return false
	}
	left := float64(w1) / float64(h1)
	right := float64(w2) / float64(h2)
	return math.Abs(left-right) <= 0.02
}

func DurationClose(a, b, toleranceMs int) bool {
	if a <= 0 || b <= 0 {
		return false
	}
	diff := a - b
	if diff < 0 {
		diff = -diff
	}
	return diff <= toleranceMs
}

func MediaMetadataText(asset *MediaAsset) string {
	if asset == nil {
		return ""
	}
	return strings.Join([]string{asset.OriginalName, asset.Filename, asset.MimeType, asset.MediaKind}, " ")
}
