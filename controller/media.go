package controller

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"unicode"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

const (
	mediaIconMaxBytes  = 2 << 20
	mediaImageMaxBytes = 5 << 20
	mediaVideoMaxBytes = 20 << 20
	mediaAudioMaxBytes = 20 << 20
)

var mediaAllowedExt = map[string]map[string]string{
	model.MediaKindIcon: {
		".svg":  "image/svg+xml",
		".png":  "image/png",
		".webp": "image/webp",
		".ico":  "image/x-icon",
	},
	model.MediaKindImage: {
		".png":  "image/png",
		".jpg":  "image/jpeg",
		".jpeg": "image/jpeg",
		".webp": "image/webp",
		".gif":  "image/gif",
	},
	model.MediaKindVideo: {
		".mp4":  "video/mp4",
		".webm": "video/webm",
		".mov":  "video/quicktime",
	},
	model.MediaKindAudio: {
		".mp3": "audio/mpeg",
		".wav": "audio/wav",
		".m4a": "audio/mp4",
	},
}

func GetMediaAssets(c *gin.Context) {
	pageInfo := common.GetPageQuery(c)
	items, total, err := model.ListMediaAssetViews(model.MediaAssetQuery{
		Kind:    c.Query("kind"),
		Keyword: c.Query("keyword"),
	}, pageInfo.GetStartIdx(), pageInfo.GetPageSize())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(items)
	common.ApiSuccess(c, pageInfo)
}

func UploadMediaAsset(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(
		c.Writer,
		c.Request.Body,
		mediaAudioMaxBytes+(1<<20),
	)
	kind := strings.TrimSpace(c.PostForm("kind"))
	if kind == "" {
		kind = strings.TrimSpace(c.Query("kind"))
	}
	allowed, ok := mediaAllowedExt[kind]
	if !ok {
		common.ApiErrorT(c, "Media kind must be icon, image, video, or audio")
		return
	}
	file, header, err := c.Request.FormFile("file")
	if err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			common.ApiErrorStatus(c, http.StatusRequestEntityTooLarge, common.NewMessage("File exceeds the size limit for this media kind"))
			return
		}
		common.ApiErrorT(c, "File is required")
		return
	}
	defer file.Close()

	ext := strings.ToLower(filepath.Ext(header.Filename))
	mimeType, ok := allowed[ext]
	if !ok {
		common.ApiErrorT(c, "Unsupported file type for this media kind")
		return
	}
	maxBytes := mediaMaxBytes(kind)
	if header.Size > maxBytes {
		common.ApiErrorStatus(c, http.StatusRequestEntityTooLarge, common.NewMessage("File exceeds the size limit for this media kind"))
		return
	}
	limited := io.LimitReader(file, maxBytes+1)
	payload, err := io.ReadAll(limited)
	if err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			common.ApiErrorStatus(c, http.StatusRequestEntityTooLarge, common.NewMessage("File exceeds the size limit for this media kind"))
			return
		}
		common.ApiError(c, err)
		return
	}
	if int64(len(payload)) > maxBytes {
		common.ApiErrorStatus(c, http.StatusRequestEntityTooLarge, common.NewMessage("File exceeds the size limit for this media kind"))
		return
	}
	if !mediaPayloadMatchesExt(ext, payload) {
		common.ApiErrorT(c, "File content does not match the selected media type")
		return
	}
	if ext == ".svg" {
		sanitized, sanitizeErr := sanitizeSVG(payload)
		if sanitizeErr != nil {
			common.ApiErrorT(c, "SVG contains blocked content")
			return
		}
		payload = sanitized
	}

	if err := model.EnsureMediaDir(); err != nil {
		common.ApiError(c, err)
		return
	}
	filename := uuid.NewString() + ext
	storagePath := model.MediaStoragePath(filename)
	if err := os.WriteFile(storagePath, payload, 0o644); err != nil {
		common.ApiError(c, err)
		return
	}
	probe := model.ProbeMediaPayload(kind, ext, payload)
	asset := &model.MediaAsset{
		Filename:     filename,
		OriginalName: sanitizeOriginalName(header.Filename),
		MimeType:     mimeType,
		MediaKind:    kind,
		SizeBytes:    int64(len(payload)),
		Width:        probe.Width,
		Height:       probe.Height,
		DurationMs:   probe.DurationMs,
		StoragePath:  storagePath,
		CreatedBy:    c.GetInt("id"),
	}
	if err := asset.Insert(); err != nil {
		_ = os.Remove(storagePath)
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{
		"id":            asset.ID,
		"filename":      asset.Filename,
		"original_name": asset.OriginalName,
		"mime_type":     asset.MimeType,
		"media_kind":    asset.MediaKind,
		"size_bytes":    asset.SizeBytes,
		"width":         asset.Width,
		"height":        asset.Height,
		"duration_ms":   asset.DurationMs,
		"url":           asset.PublicURL(),
		"created_by":    asset.CreatedBy,
		"created_time":  asset.CreatedTime,
	})
}

func DeleteMediaAsset(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	force := c.Query("force") == "true" || c.Query("force") == "1"
	refs, err := model.DeleteMediaAsset(id, force)
	if err != nil {
		if len(refs) > 0 && (!force || strings.Contains(err.Error(), "showcase")) {
			message := "Media is still used by capabilities"
			if strings.Contains(err.Error(), "showcase") {
				message = "Media is still used by showcase samples"
			}
			c.JSON(http.StatusConflict, gin.H{
				"success":    false,
				"message":    message,
				"references": refs,
			})
			return
		}
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

func ServeMediaAsset(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.Status(http.StatusNotFound)
		return
	}
	asset, err := model.GetMediaAssetByID(id)
	if err != nil {
		c.Status(http.StatusNotFound)
		return
	}
	if _, err := os.Stat(asset.StoragePath); err != nil {
		c.Status(http.StatusNotFound)
		return
	}
	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Cache-Control", "public, max-age=31536000, immutable")
	c.Header("Content-Type", asset.MimeType)
	if asset.MimeType == "image/svg+xml" {
		c.Header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")
	}
	http.ServeFile(c.Writer, c.Request, asset.StoragePath)
}

func mediaPayloadMatchesExt(ext string, payload []byte) bool {
	// Trust file signatures over http.DetectContentType and the browser
	// Content-Type. DetectContentType reports SVG with an XML header as
	// text/xml, raw SVG as text/plain, and some MP4/MOV files as
	// application/octet-stream, which would otherwise reject valid uploads.
	switch ext {
	case ".png":
		return bytes.HasPrefix(payload, []byte{0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a})
	case ".jpg", ".jpeg":
		return bytes.HasPrefix(payload, []byte{0xff, 0xd8, 0xff})
	case ".gif":
		return bytes.HasPrefix(payload, []byte("GIF87a")) ||
			bytes.HasPrefix(payload, []byte("GIF89a"))
	case ".webp":
		return len(payload) >= 12 &&
			bytes.Equal(payload[0:4], []byte("RIFF")) &&
			bytes.Equal(payload[8:12], []byte("WEBP"))
	case ".ico":
		return len(payload) >= 4 &&
			payload[0] == 0 &&
			payload[1] == 0 &&
			(payload[2] == 1 || payload[2] == 2) &&
			payload[3] == 0
	case ".svg":
		return looksLikeSVG(payload)
	case ".mp4":
		return hasISOBaseMediaFTYP(payload)
	case ".mov":
		return hasISOBaseMediaFTYP(payload) || hasQuickTimeAtom(payload)
	case ".webm":
		return bytes.HasPrefix(payload, []byte{0x1a, 0x45, 0xdf, 0xa3})
	case ".mp3":
		return bytes.HasPrefix(payload, []byte("ID3")) ||
			(len(payload) >= 2 && payload[0] == 0xff && payload[1]&0xe0 == 0xe0)
	case ".wav":
		return len(payload) >= 12 &&
			bytes.Equal(payload[0:4], []byte("RIFF")) &&
			bytes.Equal(payload[8:12], []byte("WAVE"))
	case ".m4a":
		return hasISOBaseMediaFTYP(payload)
	default:
		return false
	}
}

func looksLikeSVG(payload []byte) bool {
	trimmed := bytes.TrimSpace(bytes.TrimPrefix(payload, []byte{0xef, 0xbb, 0xbf}))
	lower := bytes.ToLower(trimmed)
	if bytes.HasPrefix(lower, []byte("<svg")) {
		return true
	}
	limit := min(len(lower), 1024)
	return bytes.Contains(lower[:limit], []byte("<svg"))
}

func hasISOBaseMediaFTYP(payload []byte) bool {
	return len(payload) >= 12 && string(payload[4:8]) == "ftyp"
}

func hasQuickTimeAtom(payload []byte) bool {
	if len(payload) < 8 {
		return false
	}
	switch string(payload[4:8]) {
	case "ftyp", "moov", "mdat", "free", "wide", "skip", "pnot":
		return true
	default:
		return false
	}
}

func mediaMaxBytes(kind string) int64 {
	switch kind {
	case model.MediaKindIcon:
		return mediaIconMaxBytes
	case model.MediaKindImage:
		return mediaImageMaxBytes
	case model.MediaKindAudio:
		return mediaAudioMaxBytes
	default:
		return mediaVideoMaxBytes
	}
}

func sanitizeOriginalName(name string) string {
	base := filepath.Base(strings.TrimSpace(name))
	var b strings.Builder
	for _, r := range base {
		if unicode.IsControl(r) {
			continue
		}
		b.WriteRune(r)
	}
	cleaned := strings.TrimSpace(b.String())
	if cleaned == "" {
		return "upload"
	}
	return cleaned
}

func sanitizeSVG(payload []byte) ([]byte, error) {
	lower := bytes.ToLower(payload)
	blocked := [][]byte{
		[]byte("<script"),
		[]byte("javascript:"),
		[]byte("onload="),
		[]byte("onerror="),
		[]byte("onclick="),
		[]byte("<foreignobject"),
	}
	for _, token := range blocked {
		if bytes.Contains(lower, token) {
			return nil, fmt.Errorf("SVG contains blocked content")
		}
	}
	return payload, nil
}
