package model

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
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
	needle := fmt.Sprintf("/api/media/%d", id)
	var items []Capability
	if err := DB.Where("icon_url LIKE ? OR cover_url LIKE ?", "%"+needle+"%", "%"+needle+"%").Find(&items).Error; err != nil {
		return nil, err
	}
	refs := make([]MediaReference, 0, len(items))
	for _, item := range items {
		if !mediaURLReferences(item.IconURL, needle) && !mediaURLReferences(item.CoverURL, needle) {
			continue
		}
		refs = append(refs, MediaReference{
			ID:       item.ID,
			PublicID: item.PublicID,
			Name:     CapabilityLocaleText(item.NameI18n, "en"),
		})
	}
	return refs, nil
}

func mediaURLReferences(raw string, needle string) bool {
	value := strings.TrimSpace(raw)
	if value == "" {
		return false
	}
	if value == needle {
		return true
	}
	return strings.Contains(value, needle)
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
