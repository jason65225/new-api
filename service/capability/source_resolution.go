package capability

import (
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/abema/go-mp4"
)

// Source-resolution billing for capabilities whose output keeps the source
// resolution and whose tier is decided by the source video (vsr).
const (
	SourceResolutionBillingKey = "source_resolution_billing"
	sourceProbeTimeout         = 12 * time.Second
	sourceProbeMaxBytes        = 96 << 20
	sourceProbeChunk           = 512 << 10
)

var (
	ErrSourceVideoMissing     = errors.New("video_url is required")
	ErrSourceProbeFailed      = errors.New("could not read the source video resolution from video_url; make sure it is a public, directly downloadable MP4, MOV, or WebM video")
	ErrSourceResolutionTooBig = errors.New("source video resolution is not supported")
)

type sourceTierRule struct {
	MaxShortSide int    `json:"max_short_side"`
	Tier         string `json:"tier"`
}

type sourceAreaTierRule struct {
	MaxArea int64  `json:"max_area"`
	Tier    string `json:"tier"`
}

type sourceResolutionConfig struct {
	Enabled   bool                 `json:"enabled"`
	Tiers     []sourceTierRule     `json:"tiers,omitempty"`
	AreaTiers []sourceAreaTierRule `json:"area_tiers,omitempty"`
}

var defaultSourceTiers = []sourceTierRule{
	{MaxShortSide: 480, Tier: "480p"},
	{MaxShortSide: 720, Tier: "720p"},
	{MaxShortSide: 1080, Tier: "1080p"},
	{MaxShortSide: 1440, Tier: "1440p"},
}

var defaultSourceAreaTiers = []sourceAreaTierRule{
	{MaxArea: 854 * 480, Tier: "480p"},
	{MaxArea: 1280 * 720, Tier: "720p"},
	{MaxArea: 1920 * 1080, Tier: "1080p"},
	{MaxArea: 2560 * 1440, Tier: "1440p"},
}

var sourceTierRank = map[string]int{
	"480p":  1,
	"720p":  2,
	"1080p": 3,
	"1440p": 4,
}

func readSourceResolutionConfig(capability *model.Capability) (sourceResolutionConfig, bool) {
	if capability == nil || strings.TrimSpace(capability.ProtocolConfig) == "" {
		return sourceResolutionConfig{}, false
	}
	var wrapper map[string]any
	if err := common.UnmarshalJsonStr(capability.ProtocolConfig, &wrapper); err != nil {
		return sourceResolutionConfig{}, false
	}
	raw, ok := wrapper[SourceResolutionBillingKey]
	if !ok {
		return sourceResolutionConfig{}, false
	}
	encoded, err := common.Marshal(raw)
	if err != nil {
		return sourceResolutionConfig{}, false
	}
	var cfg sourceResolutionConfig
	if err := common.Unmarshal(encoded, &cfg); err != nil || !cfg.Enabled {
		return sourceResolutionConfig{}, false
	}
	tiers := make([]sourceTierRule, 0, len(cfg.Tiers))
	for _, rule := range cfg.Tiers {
		if rule.MaxShortSide > 0 && strings.TrimSpace(rule.Tier) != "" {
			rule.Tier = strings.ToLower(strings.TrimSpace(rule.Tier))
			tiers = append(tiers, rule)
		}
	}
	if len(tiers) == 0 {
		tiers = append(tiers, defaultSourceTiers...)
	}
	sort.Slice(tiers, func(i, j int) bool { return tiers[i].MaxShortSide < tiers[j].MaxShortSide })
	cfg.Tiers = tiers
	areas := make([]sourceAreaTierRule, 0, len(cfg.AreaTiers))
	for _, rule := range cfg.AreaTiers {
		if rule.MaxArea > 0 && strings.TrimSpace(rule.Tier) != "" {
			rule.Tier = strings.ToLower(strings.TrimSpace(rule.Tier))
			areas = append(areas, rule)
		}
	}
	if len(areas) == 0 {
		areas = append(areas, defaultSourceAreaTiers...)
	}
	sort.Slice(areas, func(i, j int) bool { return areas[i].MaxArea < areas[j].MaxArea })
	cfg.AreaTiers = areas
	return cfg, true
}

// UsesSourceResolutionBilling reports whether the capability bills by the
// source video resolution instead of a user-selected resolution.
func UsesSourceResolutionBilling(capability *model.Capability) bool {
	_, ok := readSourceResolutionConfig(capability)
	return ok
}

// SourceResolutionTier maps a source frame to a billing tier. The short-side
// tier and the pixel-area tier are both computed, and the higher one is billed.
// ok is false when the short side or the area exceeds every configured tier.
func SourceResolutionTier(cfg sourceResolutionConfig, width, height int) (string, bool) {
	short := width
	if height < short {
		short = height
	}
	shortTier := ""
	for _, rule := range cfg.Tiers {
		if short <= rule.MaxShortSide {
			shortTier = rule.Tier
			break
		}
	}
	if shortTier == "" {
		return "", false
	}
	area := int64(width) * int64(height)
	areaTier := ""
	for _, rule := range cfg.AreaTiers {
		if area <= rule.MaxArea {
			areaTier = rule.Tier
			break
		}
	}
	if areaTier == "" {
		return "", false
	}
	if sourceTierRank[areaTier] > sourceTierRank[shortTier] {
		return areaTier, true
	}
	return shortTier, true
}

func videoURLFromPayload(payload map[string]any) string {
	if v, ok := payload["video_url"].(string); ok && strings.TrimSpace(v) != "" {
		return strings.TrimSpace(v)
	}
	switch prompt := payload["prompt"].(type) {
	case map[string]any:
		if v, ok := prompt["video_url"].(string); ok {
			return strings.TrimSpace(v)
		}
	case string:
		text := strings.TrimSpace(prompt)
		if strings.HasPrefix(text, "{") {
			var obj map[string]any
			if err := common.UnmarshalJsonStr(text, &obj); err == nil {
				if v, ok := obj["video_url"].(string); ok {
					return strings.TrimSpace(v)
				}
			}
		} else if strings.HasPrefix(text, "http://") || strings.HasPrefix(text, "https://") {
			return text
		}
	}
	if input, ok := payload["input"].(map[string]any); ok {
		if v, ok := input["video_url"].(string); ok {
			return strings.TrimSpace(v)
		}
	}
	return ""
}

// ResolveSourceResolutionTier probes the source video and returns the billing tier.
func ResolveSourceResolutionTier(ctx context.Context, capability *model.Capability, payload map[string]any) (string, error) {
	cfg, ok := readSourceResolutionConfig(capability)
	if !ok {
		return "", nil
	}
	videoURL := videoURLFromPayload(payload)
	if videoURL == "" {
		return "", ErrSourceVideoMissing
	}
	parsed, err := url.Parse(videoURL)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return "", ErrSourceProbeFailed
	}
	width, height, err := ProbeVideoDimensions(ctx, videoURL)
	if err != nil || width <= 0 || height <= 0 {
		return "", ErrSourceProbeFailed
	}
	tier, supported := SourceResolutionTier(cfg, width, height)
	if !supported {
		short := width
		if height < short {
			short = height
		}
		return "", fmt.Errorf("%w: %dx%d (short side %d) exceeds the largest supported tier %s", ErrSourceResolutionTooBig, width, height, short, cfg.Tiers[len(cfg.Tiers)-1].Tier)
	}
	// Only bill tiers that are actually priced for this capability.
	if capability.HasSkuPricing() {
		if _, ok := capability.MatchSku(tier); !ok {
			return "", fmt.Errorf("%w: tier %s is not available", ErrSourceResolutionTooBig, tier)
		}
	}
	return tier, nil
}

// httpRangeReader is an io.ReadSeeker over HTTP Range requests with a small
// block cache, so probing only downloads the container metadata.
type httpRangeReader struct {
	ctx       context.Context
	client    *http.Client
	url       string
	size      int64
	pos       int64
	fetched   int64
	blocks    map[int64][]byte
	rangeable bool
	mu        sync.Mutex
}

func (r *httpRangeReader) fetch(start int64) ([]byte, error) {
	if block, ok := r.blocks[start]; ok {
		return block, nil
	}
	if r.fetched >= sourceProbeMaxBytes {
		return nil, errors.New("probe download limit reached")
	}
	end := start + sourceProbeChunk - 1
	if r.size > 0 && end >= r.size {
		end = r.size - 1
	}
	req, err := http.NewRequestWithContext(r.ctx, http.MethodGet, r.url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Range", fmt.Sprintf("bytes=%d-%d", start, end))
	req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; NoctoProbe/1.0)")
	resp, err := r.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	var data []byte
	switch resp.StatusCode {
	case http.StatusPartialContent:
		data, err = io.ReadAll(io.LimitReader(resp.Body, sourceProbeChunk))
	case http.StatusOK:
		if start != 0 {
			return nil, errors.New("server does not support range requests")
		}
		r.rangeable = false
		data, err = io.ReadAll(io.LimitReader(resp.Body, sourceProbeMaxBytes))
	default:
		return nil, fmt.Errorf("unexpected status %d", resp.StatusCode)
	}
	if err != nil {
		return nil, err
	}
	r.fetched += int64(len(data))
	if resp.StatusCode == http.StatusPartialContent {
		if cr := resp.Header.Get("Content-Range"); cr != "" {
			if idx := strings.LastIndex(cr, "/"); idx >= 0 {
				if total, perr := strconv.ParseInt(strings.TrimSpace(cr[idx+1:]), 10, 64); perr == nil && total > 0 {
					r.size = total
				}
			}
		}
	} else if r.size <= 0 && resp.ContentLength > 0 {
		r.size = resp.ContentLength
	}
	r.blocks[start] = data
	return data, nil
}

func (r *httpRangeReader) Read(p []byte) (int, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.size > 0 && r.pos >= r.size {
		return 0, io.EOF
	}
	start := (r.pos / sourceProbeChunk) * sourceProbeChunk
	block, err := r.fetch(start)
	if err != nil {
		return 0, err
	}
	offset := r.pos - start
	if offset >= int64(len(block)) {
		return 0, io.EOF
	}
	n := copy(p, block[offset:])
	r.pos += int64(n)
	return n, nil
}

func (r *httpRangeReader) Seek(offset int64, whence int) (int64, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	var next int64
	switch whence {
	case io.SeekStart:
		next = offset
	case io.SeekCurrent:
		next = r.pos + offset
	case io.SeekEnd:
		if r.size <= 0 {
			return 0, errors.New("unknown content length")
		}
		next = r.size + offset
	default:
		return 0, errors.New("invalid whence")
	}
	if next < 0 {
		return 0, errors.New("negative position")
	}
	r.pos = next
	return next, nil
}

// probeHTTPClient blocks requests to private, loopback, and link-local addresses.
var probeHTTPClient = sync.OnceValue(func() *http.Client {
	dialer := &net.Dialer{Timeout: 5 * time.Second}
	transport := &http.Transport{
		Proxy: http.ProxyFromEnvironment,
		DialContext: func(ctx context.Context, network, address string) (net.Conn, error) {
			host, port, err := net.SplitHostPort(address)
			if err != nil {
				return nil, err
			}
			ips, err := net.DefaultResolver.LookupIPAddr(ctx, host)
			if err != nil {
				return nil, err
			}
			for _, ip := range ips {
				if !isPublicIP(ip.IP) {
					return nil, errors.New("video_url must point to a public address")
				}
			}
			if len(ips) == 0 {
				return nil, errors.New("video_url host did not resolve")
			}
			return dialer.DialContext(ctx, network, net.JoinHostPort(ips[0].IP.String(), port))
		},
	}
	return &http.Client{
		Transport: transport,
		Timeout:   sourceProbeTimeout,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 5 {
				return errors.New("too many redirects")
			}
			if req.URL.Scheme != "http" && req.URL.Scheme != "https" {
				return errors.New("unsupported redirect scheme")
			}
			return nil
		},
	}
})

func isPublicIP(ip net.IP) bool {
	if ip == nil || ip.IsLoopback() || ip.IsPrivate() || ip.IsUnspecified() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsMulticast() {
		return false
	}
	if v4 := ip.To4(); v4 != nil && v4[0] == 100 && v4[1] >= 64 && v4[1] <= 127 {
		return false
	}
	return true
}

// ProbeVideoDimensions reads the width and height of a remote MP4/MOV/WebM video.
func ProbeVideoDimensions(ctx context.Context, videoURL string) (int, int, error) {
	ctx, cancel := context.WithTimeout(ctx, sourceProbeTimeout)
	defer cancel()
	client := probeHTTPClient()
	reader := &httpRangeReader{ctx: ctx, client: client, url: videoURL, blocks: map[int64][]byte{}, rangeable: true}
	head := make([]byte, 16)
	n, err := io.ReadFull(reader, head)
	if err != nil && n < 12 {
		return 0, 0, err
	}
	head = head[:n]
	if len(head) >= 4 && binary.BigEndian.Uint32(head[:4]) == 0x1A45DFA3 {
		return probeWebM(reader)
	}
	if len(head) >= 8 {
		box := string(head[4:8])
		if box == "ftyp" || box == "moov" || box == "mdat" || box == "free" || box == "wide" || box == "skip" {
			return probeMP4(reader)
		}
	}
	return 0, 0, errors.New("unsupported container")
}

func probeMP4(reader io.ReadSeeker) (int, int, error) {
	if _, err := reader.Seek(0, io.SeekStart); err != nil {
		return 0, 0, err
	}
	boxes, err := mp4.ExtractBoxWithPayload(reader, nil, mp4.BoxPath{mp4.BoxTypeMoov(), mp4.BoxTypeTrak(), mp4.BoxTypeTkhd()})
	if err != nil {
		return 0, 0, err
	}
	bestW, bestH := 0, 0
	for _, box := range boxes {
		tkhd, ok := box.Payload.(*mp4.Tkhd)
		if !ok {
			continue
		}
		w := int(tkhd.Width >> 16)
		h := int(tkhd.Height >> 16)
		if w <= 0 || h <= 0 {
			continue
		}
		if w*h > bestW*bestH {
			bestW, bestH = w, h
		}
	}
	if bestW == 0 || bestH == 0 {
		return 0, 0, errors.New("no video track dimensions")
	}
	return bestW, bestH, nil
}

// Minimal EBML walk for WebM/Matroska Segment > Tracks > TrackEntry > Video > PixelWidth/PixelHeight.
type ebmlElem struct {
	id        uint32
	dataStart int
	dataEnd   int
}

func ebmlVint(data []byte, pos int, keepMarker bool) (uint64, int, bool) {
	if pos >= len(data) {
		return 0, 0, false
	}
	first := data[pos]
	length := 0
	for b := 0; b < 8; b++ {
		if first&(0x80>>b) != 0 {
			length = b + 1
			break
		}
	}
	if length == 0 || pos+length > len(data) {
		return 0, 0, false
	}
	var value uint64
	if keepMarker {
		value = uint64(first)
	} else {
		value = uint64(first & (0xFF >> length))
	}
	for k := 1; k < length; k++ {
		value = value<<8 | uint64(data[pos+k])
	}
	return value, length, true
}

func ebmlChildren(data []byte, start, end int) []ebmlElem {
	var out []ebmlElem
	pos := start
	for pos < end {
		id, idLen, ok := ebmlVint(data, pos, true)
		if !ok {
			break
		}
		size, sizeLen, ok := ebmlVint(data, pos+idLen, false)
		if !ok {
			break
		}
		dataStart := pos + idLen + sizeLen
		dataEnd := end
		unknown := size == (uint64(1)<<(7*sizeLen))-1
		if !unknown {
			dataEnd = dataStart + int(size)
			if dataEnd > end {
				dataEnd = end
			}
		}
		out = append(out, ebmlElem{id: uint32(id), dataStart: dataStart, dataEnd: dataEnd})
		if dataEnd <= pos {
			break
		}
		pos = dataEnd
	}
	return out
}

func ebmlUint(data []byte, e ebmlElem) int {
	n := 0
	for i := e.dataStart; i < e.dataEnd && i < len(data); i++ {
		n = n<<8 | int(data[i])
	}
	return n
}

func probeWebM(reader *httpRangeReader) (int, int, error) {
	if _, err := reader.Seek(0, io.SeekStart); err != nil {
		return 0, 0, err
	}
	data, err := io.ReadAll(io.LimitReader(reader, 16<<20))
	if err != nil && len(data) == 0 {
		return 0, 0, err
	}
	for _, top := range ebmlChildren(data, 0, len(data)) {
		if top.id != 0x18538067 {
			continue
		}
		for _, seg := range ebmlChildren(data, top.dataStart, top.dataEnd) {
			if seg.id != 0x1654AE6B {
				continue
			}
			for _, entry := range ebmlChildren(data, seg.dataStart, seg.dataEnd) {
				if entry.id != 0xAE {
					continue
				}
				for _, video := range ebmlChildren(data, entry.dataStart, entry.dataEnd) {
					if video.id != 0xE0 {
						continue
					}
					w, h := 0, 0
					for _, field := range ebmlChildren(data, video.dataStart, video.dataEnd) {
						switch field.id {
						case 0xB0:
							w = ebmlUint(data, field)
						case 0xBA:
							h = ebmlUint(data, field)
						}
					}
					if w > 0 && h > 0 {
						return w, h, nil
					}
				}
			}
		}
	}
	return 0, 0, errors.New("webm dimensions not found")
}

// SourceResolutionErrorMessage returns a user-facing message for probe errors.
func SourceResolutionErrorMessage(err error) string {
	switch {
	case err == nil:
		return ""
	case errors.Is(err, ErrSourceVideoMissing):
		return "video_url is required"
	case errors.Is(err, ErrSourceProbeFailed):
		return ErrSourceProbeFailed.Error()
	case errors.Is(err, ErrSourceResolutionTooBig):
		return err.Error() + "; this capability supports source videos up to 1440p"
	}
	return ""
}

// IsSourceResolutionCapability reports whether a stored capability bills by
// source resolution. Looked up by public ID for settlement.
func IsSourceResolutionCapability(publicID string) bool {
	publicID = strings.TrimSpace(publicID)
	if publicID == "" {
		return false
	}
	row, err := model.GetEnabledCapabilityByPublicID(publicID)
	if err != nil || row == nil {
		return false
	}
	return UsesSourceResolutionBilling(row)
}
