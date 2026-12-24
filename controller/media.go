package controller

import (
	"bytes"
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
	},
}

func GetMediaAssets(c *gin.Context) {
	pageInfo := common.GetPageQuery(c)
	items, total, err := model.ListMediaAssets(model.MediaAssetQuery{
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
	kind := strings.TrimSpace(c.PostForm("kind"))
	if kind == "" {
		kind = strings.TrimSpace(c.Query("kind"))
	}
	allowed, ok := mediaAllowedExt[kind]
	if !ok {
		common.ApiErrorT(c, "Media kind must be icon, image, or video")
		return
	}
	file, header, err := c.Request.FormFile("file")
	if err != nil {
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
		common.ApiErrorT(c, "File exceeds the size limit for this media kind")
		return
	}
	limited := io.LimitReader(file, maxBytes+1)
	payload, err := io.ReadAll(limited)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if int64(len(payload)) > maxBytes {
		common.ApiErrorT(c, "File exceeds the size limit for this media kind")
		return
	}
	if ext == ".svg" {
		sanitized, sanitizeErr := sanitizeSVG(payload)
		if sanitizeErr != nil {
			common.ApiError(c, sanitizeErr)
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
	asset := &model.MediaAsset{
		Filename:     filename,
		OriginalName: sanitizeOriginalName(header.Filename),
		MimeType:     mimeType,
		MediaKind:    kind,
		SizeBytes:    int64(len(payload)),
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
		if len(refs) > 0 && !force {
			c.JSON(http.StatusConflict, gin.H{
				"success":    false,
				"message":    "Media is still used by capabilities",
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

func mediaMaxBytes(kind string) int64 {
	switch kind {
	case model.MediaKindIcon:
		return mediaIconMaxBytes
	case model.MediaKindImage:
		return mediaImageMaxBytes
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
