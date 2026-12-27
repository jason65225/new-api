package model

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
)

const (
	MediaKindIcon  = "icon"
	MediaKindImage = "image"
	MediaKindVideo = "video"
)

type MediaAsset struct {
	ID           int    `json:"id"`
	Filename     string `json:"filename" gorm:"size:191;uniqueIndex;not null"`
	OriginalName string `json:"original_name" gorm:"size:255"`
	MimeType     string `json:"mime_type" gorm:"size:128"`
	MediaKind    string `json:"media_kind" gorm:"size:16;index"`
	SizeBytes    int64  `json:"size_bytes"`
	StoragePath  string `json:"storage_path" gorm:"size:512"`
	CreatedBy    int    `json:"created_by" gorm:"index"`
	CreatedTime  int64  `json:"created_time" gorm:"bigint"`
}

func (MediaAsset) TableName() string {
	return "media_assets"
}

func (asset *MediaAsset) PublicURL() string {
	if asset == nil || asset.ID <= 0 {
		return ""
	}
	return fmt.Sprintf("/api/media/%d", asset.ID)
}

type MediaAssetQuery struct {
	Kind    string
	Keyword string
}

type MediaAssetView struct {
	MediaAsset
	URL    string           `json:"url"`
	InUse  bool             `json:"in_use"`
	UsedBy []MediaReference `json:"used_by"`
}

func ListMediaAssets(query MediaAssetQuery, startIdx int, pageSize int) ([]*MediaAsset, int64, error) {
	tx := DB.Model(&MediaAsset{})
	if kind := strings.TrimSpace(query.Kind); kind != "" {
		tx = tx.Where("media_kind = ?", kind)
	}
	if keyword := strings.TrimSpace(query.Keyword); keyword != "" {
		like := "%" + keyword + "%"
		tx = tx.Where("filename LIKE ? OR original_name LIKE ?", like, like)
	}
	var total int64
	if err := tx.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var items []*MediaAsset
	err := tx.Order("id desc").Offset(startIdx).Limit(pageSize).Find(&items).Error
	return items, total, err
}

func GetMediaAssetByID(id int) (*MediaAsset, error) {
	var asset MediaAsset
	if err := DB.First(&asset, id).Error; err != nil {
		return nil, err
	}
	return &asset, nil
}

func (asset *MediaAsset) Insert() error {
	if asset.CreatedTime == 0 {
		asset.CreatedTime = common.GetTimestamp()
	}
	return DB.Create(asset).Error
}

type MediaReference struct {
	ID       int    `json:"id"`
	PublicID string `json:"public_id"`
	Name     string `json:"name"`
}

func FindCapabilitiesReferencingMedia(id int) ([]MediaReference, error) {
	usage, err := capabilityMediaUsage()
	if err != nil {
		return nil, err
	}
	refs := usage[id]
	if refs == nil {
		return []MediaReference{}, nil
	}
	return refs, nil
}

func capabilityMediaUsage() (map[int][]MediaReference, error) {
	var items []Capability
	if err := DB.Select("id", "public_id", "name_i18n", "icon_url", "cover_url").Find(&items).Error; err != nil {
		return nil, err
	}
	usage := make(map[int][]MediaReference)
	for _, item := range items {
		ref := MediaReference{
			ID:       item.ID,
			PublicID: item.PublicID,
			Name:     CapabilityLocaleText(item.NameI18n, "en"),
		}
		seen := map[int]struct{}{}
		for _, mediaID := range mediaIDsFromURLs(item.IconURL, item.CoverURL) {
			if _, ok := seen[mediaID]; ok {
				continue
			}
			seen[mediaID] = struct{}{}
			usage[mediaID] = append(usage[mediaID], ref)
		}
	}
	return usage, nil
}

func mediaIDsFromURLs(urls ...string) []int {
	ids := make([]int, 0, len(urls))
	for _, raw := range urls {
		value := strings.TrimSpace(raw)
		if value == "" {
			continue
		}
		const prefix = "/api/media/"
		idx := strings.Index(value, prefix)
		if idx < 0 {
			continue
		}
		rest := value[idx+len(prefix):]
		end := 0
		for end < len(rest) && rest[end] >= '0' && rest[end] <= '9' {
			end++
		}
		if end == 0 {
			continue
		}
		id, err := strconv.Atoi(rest[:end])
		if err != nil || id <= 0 {
			continue
		}
		ids = append(ids, id)
	}
	return ids
}

func ListMediaAssetViews(query MediaAssetQuery, startIdx int, pageSize int) ([]*MediaAssetView, int64, error) {
	items, total, err := ListMediaAssets(query, startIdx, pageSize)
	if err != nil {
		return nil, 0, err
	}
	usage, err := capabilityMediaUsage()
	if err != nil {
		return nil, 0, err
	}
	views := make([]*MediaAssetView, 0, len(items))
	for _, item := range items {
		refs := usage[item.ID]
		if refs == nil {
			refs = []MediaReference{}
		}
		views = append(views, &MediaAssetView{
			MediaAsset: *item,
			URL:        item.PublicURL(),
			InUse:      len(refs) > 0,
			UsedBy:     refs,
		})
	}
	return views, total, nil
}

func DeleteMediaAsset(id int, force bool) ([]MediaReference, error) {
	asset, err := GetMediaAssetByID(id)
	if err != nil {
		return nil, err
	}
	refs, err := FindCapabilitiesReferencingMedia(id)
	if err != nil {
		return nil, err
	}
	if len(refs) > 0 && !force {
		return refs, errors.New("media is still used by capabilities")
	}
	if err := DB.Delete(&MediaAsset{}, id).Error; err != nil {
		return refs, err
	}
	if asset.StoragePath != "" {
		_ = os.Remove(asset.StoragePath)
	}
	return refs, nil
}

func MediaStoragePath(filename string) string {
	return filepath.Join(common.MediaDir(), filename)
}

func EnsureMediaDir() error {
	return os.MkdirAll(common.MediaDir(), 0o755)
}

func MediaAssetExists(id int) bool {
	if DB == nil || id <= 0 {
		return false
	}
	var count int64
	_ = DB.Model(&MediaAsset{}).Where("id = ?", id).Count(&count).Error
	return count > 0
}

func IsMediaNotFound(err error) bool {
	return errors.Is(err, gorm.ErrRecordNotFound)
}
