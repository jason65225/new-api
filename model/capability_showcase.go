package model

import (
	"errors"
	"fmt"
	"math"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"unicode"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
)

const (
	ShowcaseStatusDraft     = "draft"
	ShowcaseStatusPublished = "published"
	ShowcaseMaxPublished    = 3
	HomeFeaturedMax         = 6
	HomeFeaturedMinVisible  = 3
	HomeFeaturedOptionKey   = "NoctoHomeFeatured"
)

var (
	showcaseBannedNeedles = []string{
		"xj/", "xingjian", "星鉴", "nova", "titan", "miaojiang", "妙匠",
	}
	showcaseSecretPattern = regexp.MustCompile(`(?i)(sk-[a-z0-9]{8,}|bearer\s+[a-z0-9\-_\.]{12,}|api[_-]?key\s*[:=]\s*\S+)`)
	showcaseTempURLHost   = regexp.MustCompile(`(?i)(localhost|127\.0\.0\.1|ngrok|cloudfront\.net|aliyuncs\.com|amazonaws\.com|googleapis\.com)`)
)

type ShowcaseMediaRef struct {
	Role    string `json:"role"`
	Type    string `json:"type"`
	MediaID int    `json:"media_id,omitempty"`
	Text    string `json:"text,omitempty"`
}

type ShowcaseSubtitleTrack struct {
	Language string `json:"language"`
	Text     string `json:"text"`
	Speaker  string `json:"speaker,omitempty"`
}

type CapabilityShowcaseSample struct {
	ID               int     `json:"id"`
	CapabilityID     int     `json:"capability_id" gorm:"index;not null"`
	SortOrder        int     `json:"sort_order" gorm:"index"`
	Status           string  `json:"status" gorm:"size:16;index;not null"`
	TitleI18n        string  `json:"title_i18n" gorm:"type:text"`
	CaptionI18n      string  `json:"caption_i18n" gorm:"type:text"`
	Inputs           string  `json:"inputs" gorm:"type:text"`
	Outputs          string  `json:"outputs" gorm:"type:text"`
	PosterMediaID    int     `json:"poster_media_id"`
	SubtitleTracks   string  `json:"subtitle_tracks" gorm:"type:text"`
	ResponseSnapshot string  `json:"response_snapshot" gorm:"type:text"`
	HighlightPaths   string  `json:"highlight_paths" gorm:"type:text"`
	RequestParams    string  `json:"request_params" gorm:"type:text"`
	ChargeUSD        float64 `json:"charge_usd"`
	ChargedAt        int64   `json:"charged_at" gorm:"bigint"`
	ElapsedMs        *int    `json:"elapsed_ms"`
	SourceLogRef     string  `json:"-" gorm:"size:128"`
	RightsConfirmed  bool    `json:"rights_confirmed"`
	CreatedBy        int     `json:"created_by"`
	UpdatedBy        int     `json:"updated_by"`
	CreatedTime      int64   `json:"created_time" gorm:"bigint"`
	UpdatedTime      int64   `json:"updated_time" gorm:"bigint"`
}

func (CapabilityShowcaseSample) TableName() string {
	return "capability_showcase_samples"
}

type HomeFeaturedItem struct {
	CapabilityID int `json:"capability_id"`
	SampleID     int `json:"sample_id"`
}

type PublicShowcaseMedia struct {
	Role string `json:"role"`
	Type string `json:"type"`
	URL  string `json:"url,omitempty"`
	Text string `json:"text,omitempty"`
}

type PublicShowcaseSample struct {
	ID               int                     `json:"id"`
	Title            string                  `json:"title"`
	Caption          string                  `json:"caption"`
	TitleI18n        map[string]string       `json:"title_i18n,omitempty"`
	CaptionI18n      map[string]string       `json:"caption_i18n,omitempty"`
	Inputs           []PublicShowcaseMedia   `json:"inputs"`
	Outputs          []PublicShowcaseMedia   `json:"outputs"`
	PosterURL        string                  `json:"poster_url,omitempty"`
	SubtitleTracks   []ShowcaseSubtitleTrack `json:"subtitle_tracks,omitempty"`
	ResponseSnapshot any                     `json:"response_snapshot,omitempty"`
	HighlightPaths   []string                `json:"highlight_paths,omitempty"`
	RequestParams    any                     `json:"request_params,omitempty"`
	ChargeUSD        float64                 `json:"charge_usd"`
	ChargeFormula    string                  `json:"charge_formula,omitempty"`
	ElapsedMs        *int                    `json:"elapsed_ms,omitempty"`
}

type PublicHomeFeaturedItem struct {
	PublicID       string                `json:"public_id"`
	Name           string                `json:"name"`
	Description    string                `json:"description"`
	Category       string                `json:"category"`
	CoverURL       string                `json:"cover_url,omitempty"`
	CoverType       string                `json:"cover_type"`
	IconURL        string                `json:"icon_url,omitempty"`
	DisplayPattern string                `json:"display_pattern"`
	PriceLine      string                `json:"price_line,omitempty"`
	EndpointPath   string                `json:"endpoint_path"`
	HTTPMethod     string                `json:"http_method"`
	Sample         *PublicShowcaseSample `json:"sample,omitempty"`
}

func IsWatermarkCapability(publicID string) bool {
	id := strings.ToLower(strings.TrimSpace(publicID))
	return strings.Contains(id, "watermark-remove")
}

func SuggestDisplayPattern(capability *Capability) string {
	if capability == nil {
		return "P5"
	}
	if IsWatermarkCapability(capability.PublicID) {
		return "P1"
	}
	switch strings.TrimSpace(capability.PublicID) {
	case "video-upscale", "video-subtitle-render":
		return "P1"
	case "audio-asr", "audio-subtitles-auto", "audio-subtitles-translate":
		return "P4"
	case "moderation-multimodal":
		return "P5"
	}
	switch strings.ToLower(strings.TrimSpace(capability.Category)) {
	case "video", "image":
		return "P1"
	case "audio":
		return "P4"
	default:
		return "P5"
	}
}

func ParseShowcaseMediaList(raw string) []ShowcaseMediaRef {
	items := []ShowcaseMediaRef{}
	if strings.TrimSpace(raw) == "" {
		return items
	}
	_ = common.UnmarshalJsonStr(raw, &items)
	if items == nil {
		return []ShowcaseMediaRef{}
	}
	return items
}

func ParseShowcaseSubtitles(raw string) []ShowcaseSubtitleTrack {
	items := []ShowcaseSubtitleTrack{}
	if strings.TrimSpace(raw) == "" {
		return items
	}
	_ = common.UnmarshalJsonStr(raw, &items)
	if items == nil {
		return []ShowcaseSubtitleTrack{}
	}
	return items
}

func ParseHighlightPaths(raw string) []string {
	items := []string{}
	if strings.TrimSpace(raw) == "" {
		return items
	}
	_ = common.UnmarshalJsonStr(raw, &items)
	if items == nil {
		return []string{}
	}
	return items
}

func ParseI18nMap(raw string) map[string]string {
	values := map[string]string{}
	if strings.TrimSpace(raw) != "" {
		_ = common.UnmarshalJsonStr(raw, &values)
	}
	return values
}

func (sample *CapabilityShowcaseSample) Normalize() {
	sample.Status = strings.ToLower(strings.TrimSpace(sample.Status))
	if sample.Status == "" {
		sample.Status = ShowcaseStatusDraft
	}
	sample.TitleI18n = strings.TrimSpace(sample.TitleI18n)
	sample.CaptionI18n = strings.TrimSpace(sample.CaptionI18n)
	sample.Inputs = strings.TrimSpace(sample.Inputs)
	sample.Outputs = strings.TrimSpace(sample.Outputs)
	sample.SubtitleTracks = strings.TrimSpace(sample.SubtitleTracks)
	sample.ResponseSnapshot = strings.TrimSpace(sample.ResponseSnapshot)
	sample.HighlightPaths = strings.TrimSpace(sample.HighlightPaths)
	sample.RequestParams = strings.TrimSpace(sample.RequestParams)
	sample.SourceLogRef = strings.TrimSpace(sample.SourceLogRef)
}

func ListShowcaseSamples(capabilityID int) ([]*CapabilityShowcaseSample, error) {
	var items []*CapabilityShowcaseSample
	err := DB.Where("capability_id = ?", capabilityID).Order("sort_order asc, id asc").Find(&items).Error
	return items, err
}

func ListPublishedShowcaseSamples(capabilityID int) ([]*CapabilityShowcaseSample, error) {
	var items []*CapabilityShowcaseSample
	err := DB.Where("capability_id = ? AND status = ?", capabilityID, ShowcaseStatusPublished).
		Order("sort_order asc, id asc").Find(&items).Error
	return items, err
}

func GetShowcaseSampleByID(id int) (*CapabilityShowcaseSample, error) {
	var sample CapabilityShowcaseSample
	if err := DB.First(&sample, id).Error; err != nil {
		return nil, err
	}
	return &sample, nil
}

func CountPublishedShowcaseSamples(capabilityID int, excludeID int) (int64, error) {
	tx := DB.Model(&CapabilityShowcaseSample{}).Where("capability_id = ? AND status = ?", capabilityID, ShowcaseStatusPublished)
	if excludeID > 0 {
		tx = tx.Where("id <> ?", excludeID)
	}
	var count int64
	err := tx.Count(&count).Error
	return count, err
}

func (sample *CapabilityShowcaseSample) Insert() error {
	sample.Normalize()
	now := common.GetTimestamp()
	sample.CreatedTime = now
	sample.UpdatedTime = now
	return DB.Create(sample).Error
}

func (sample *CapabilityShowcaseSample) Update() error {
	if sample.ID <= 0 {
		return errors.New("id is required")
	}
	sample.Normalize()
	sample.UpdatedTime = common.GetTimestamp()
	return DB.Save(sample).Error
}

func DeleteShowcaseSample(id int) error {
	return DB.Delete(&CapabilityShowcaseSample{}, id).Error
}

func ReorderShowcaseSamples(capabilityID int, ids []int) error {
	return DB.Transaction(func(tx *gorm.DB) error {
		for i, id := range ids {
			if err := tx.Model(&CapabilityShowcaseSample{}).
				Where("id = ? AND capability_id = ?", id, capabilityID).
				Update("sort_order", i).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

func FindShowcaseSamplesReferencingMedia(mediaID int) ([]MediaReference, error) {
	if mediaID <= 0 {
		return []MediaReference{}, nil
	}
	var samples []CapabilityShowcaseSample
	if err := DB.Find(&samples).Error; err != nil {
		return nil, err
	}
	refs := make([]MediaReference, 0)
	seen := map[int]struct{}{}
	for _, sample := range samples {
		if !showcaseSampleUsesMedia(&sample, mediaID) {
			continue
		}
		capability, err := GetCapabilityByID(sample.CapabilityID)
		if err != nil {
			continue
		}
		if _, ok := seen[capability.ID]; ok {
			continue
		}
		seen[capability.ID] = struct{}{}
		refs = append(refs, MediaReference{
			ID:       capability.ID,
			PublicID: capability.PublicID,
			Name:     CapabilityLocaleText(capability.NameI18n, "en"),
		})
	}
	return refs, nil
}

func showcaseSampleUsesMedia(sample *CapabilityShowcaseSample, mediaID int) bool {
	if sample.PosterMediaID == mediaID {
		return true
	}
	for _, item := range ParseShowcaseMediaList(sample.Inputs) {
		if item.MediaID == mediaID {
			return true
		}
	}
	for _, item := range ParseShowcaseMediaList(sample.Outputs) {
		if item.MediaID == mediaID {
			return true
		}
	}
	return false
}

func PublicShowcaseMediaURL(mediaID int) string {
	if mediaID <= 0 {
		return ""
	}
	return fmt.Sprintf("/api/media/%d", mediaID)
}

func ToPublicShowcaseSample(sample *CapabilityShowcaseSample, locale string) PublicShowcaseSample {
	out := PublicShowcaseSample{
		ID:             sample.ID,
		Title:          CapabilityLocaleText(sample.TitleI18n, locale),
		Caption:        CapabilityLocaleText(sample.CaptionI18n, locale),
		TitleI18n:      ParseI18nMap(sample.TitleI18n),
		CaptionI18n:    ParseI18nMap(sample.CaptionI18n),
		Inputs:         publicShowcaseMedia(sample.Inputs),
		Outputs:        publicShowcaseMedia(sample.Outputs),
		PosterURL:      PublicShowcaseMediaURL(sample.PosterMediaID),
		SubtitleTracks: ParseShowcaseSubtitles(sample.SubtitleTracks),
		HighlightPaths: ParseHighlightPaths(sample.HighlightPaths),
		ChargeUSD:      sample.ChargeUSD,
		ElapsedMs:      sample.ElapsedMs,
	}
	if sample.ResponseSnapshot != "" {
		var snapshot any
		if err := common.UnmarshalJsonStr(sample.ResponseSnapshot, &snapshot); err == nil {
			out.ResponseSnapshot = snapshot
		}
	}
	if sample.RequestParams != "" {
		var params any
		if err := common.UnmarshalJsonStr(sample.RequestParams, &params); err == nil {
			out.RequestParams = params
		}
	}
	return out
}

func publicShowcaseMedia(raw string) []PublicShowcaseMedia {
	items := ParseShowcaseMediaList(raw)
	out := make([]PublicShowcaseMedia, 0, len(items))
	for _, item := range items {
		out = append(out, PublicShowcaseMedia{
			Role: item.Role,
			Type: item.Type,
			URL:  PublicShowcaseMediaURL(item.MediaID),
			Text: item.Text,
		})
	}
	return out
}

func GetHomeFeaturedConfig() []HomeFeaturedItem {
	raw := strings.TrimSpace(common.OptionMap[HomeFeaturedOptionKey])
	items := []HomeFeaturedItem{}
	if raw == "" {
		return items
	}
	_ = common.UnmarshalJsonStr(raw, &items)
	if items == nil {
		return []HomeFeaturedItem{}
	}
	if len(items) > HomeFeaturedMax {
		items = items[:HomeFeaturedMax]
	}
	return items
}

func SaveHomeFeaturedConfig(items []HomeFeaturedItem) error {
	if len(items) > HomeFeaturedMax {
		return fmt.Errorf("at most %d featured capabilities", HomeFeaturedMax)
	}
	cleaned := make([]HomeFeaturedItem, 0, len(items))
	seen := map[int]struct{}{}
	for _, item := range items {
		if item.CapabilityID <= 0 {
			continue
		}
		if _, ok := seen[item.CapabilityID]; ok {
			continue
		}
		seen[item.CapabilityID] = struct{}{}
		cleaned = append(cleaned, item)
	}
	encoded, err := common.Marshal(cleaned)
	if err != nil {
		return err
	}
	return UpdateOption(HomeFeaturedOptionKey, string(encoded))
}

func ListPublicHomeFeatured(locale string) []PublicHomeFeaturedItem {
	config := GetHomeFeaturedConfig()
	result := make([]PublicHomeFeaturedItem, 0, len(config))
	for _, item := range config {
		capability, err := GetCapabilityByID(item.CapabilityID)
		if err != nil || capability == nil || !capability.Enabled {
			continue
		}
		entry := PublicHomeFeaturedItem{
			PublicID:       capability.PublicID,
			Name:           CapabilityLocaleText(capability.NameI18n, locale),
			Description:    CapabilityLocaleText(capability.DescriptionI18n, locale),
			Category:       capability.Category,
			CoverURL:       capability.CoverURL,
			CoverType:      capability.CoverType,
			IconURL:        capability.IconURL,
			DisplayPattern: capability.DisplayPattern,
			EndpointPath:   capability.EndpointPath,
			HTTPMethod:     capability.HTTPMethod,
		}
		if capability.DisplayPattern == "" {
			entry.DisplayPattern = SuggestDisplayPattern(capability)
		}
		sampleID := item.SampleID
		if sampleID <= 0 {
			published, pubErr := ListPublishedShowcaseSamples(capability.ID)
			if pubErr == nil && len(published) > 0 {
				sampleID = published[0].ID
			}
		}
		if sampleID > 0 {
			sample, sampleErr := GetShowcaseSampleByID(sampleID)
			if sampleErr == nil && sample != nil && sample.CapabilityID == capability.ID && sample.Status == ShowcaseStatusPublished {
				pub := ToPublicShowcaseSample(sample, locale)
				pub.ChargeFormula = ShowcaseChargeFormula(capability, sample)
				entry.Sample = &pub
			}
		}
		result = append(result, entry)
	}
	if len(result) < HomeFeaturedMinVisible {
		return []PublicHomeFeaturedItem{}
	}
	return result
}

func ValidateShowcaseSample(sample *CapabilityShowcaseSample, capability *Capability, publishing bool) error {
	sample.Normalize()
	if sample.CapabilityID <= 0 {
		return errors.New("capability_id is required")
	}
	if sample.Status != ShowcaseStatusDraft && sample.Status != ShowcaseStatusPublished {
		return errors.New("status must be draft or published")
	}
	titles := ParseI18nMap(sample.TitleI18n)
	if strings.TrimSpace(titles["en"]) == "" {
		return errors.New("English title is required")
	}
	if !publishing && sample.Status != ShowcaseStatusPublished {
		return scanShowcaseBanned(sample)
	}
	if err := scanShowcaseBanned(sample); err != nil {
		return err
	}
	pattern := capability.DisplayPattern
	if pattern == "" {
		pattern = SuggestDisplayPattern(capability)
	}
	if IsWatermarkCapability(capability.PublicID) {
		pattern = "P1"
	}
	if err := validateShowcaseMedia(sample, pattern); err != nil {
		return err
	}
	if err := validateShowcaseSubtitles(sample, pattern); err != nil {
		return err
	}
	if err := validateShowcaseRequestParams(sample, capability); err != nil {
		return err
	}
	if err := validateHighlightPaths(sample); err != nil {
		return err
	}
	if publishing || sample.Status == ShowcaseStatusPublished {
		if !sample.RightsConfirmed {
			return errors.New("confirm the media is cleared for public use")
		}
		count, err := CountPublishedShowcaseSamples(capability.ID, sample.ID)
		if err != nil {
			return err
		}
		if count >= ShowcaseMaxPublished {
			return fmt.Errorf("at most %d published samples per capability", ShowcaseMaxPublished)
		}
	}
	return nil
}

func validateShowcaseMedia(sample *CapabilityShowcaseSample, pattern string) error {
	inputs := ParseShowcaseMediaList(sample.Inputs)
	outputs := ParseShowcaseMediaList(sample.Outputs)
	if err := ensureShowcaseMedia(inputs); err != nil {
		return err
	}
	if err := ensureShowcaseMedia(outputs); err != nil {
		return err
	}
	if sample.PosterMediaID > 0 && !MediaAssetExists(sample.PosterMediaID) {
		return errors.New("poster media does not exist")
	}
	switch pattern {
	case "P1":
		if len(inputs) == 0 || len(outputs) == 0 {
			return errors.New("before/after samples need an input and an output")
		}
		if inputs[0].Type != outputs[0].Type {
			return errors.New("before/after media types must match")
		}
		before, beforeErr := GetMediaAssetByID(inputs[0].MediaID)
		after, afterErr := GetMediaAssetByID(outputs[0].MediaID)
		if beforeErr != nil || afterErr != nil {
			return errors.New("showcase media is missing")
		}
		if err := EnsureMediaMetadata(before); err != nil {
			return err
		}
		if err := EnsureMediaMetadata(after); err != nil {
			return err
		}
		if !AspectRatioClose(before.Width, before.Height, after.Width, after.Height) {
			return errors.New("before/after media must share the same aspect ratio")
		}
		if inputs[0].Type == "video" && !DurationClose(before.DurationMs, after.DurationMs, 500) {
			return errors.New("before/after video duration must differ by at most 0.5 seconds")
		}
	case "P4":
		if len(inputs) == 0 && len(outputs) == 0 {
			return errors.New("audio samples need media or subtitle tracks")
		}
	case "P5":
		if len(inputs) == 0 {
			return errors.New("analysis samples need an input preview")
		}
	}
	return nil
}

func ensureShowcaseMedia(items []ShowcaseMediaRef) error {
	for _, item := range items {
		switch item.Type {
		case "image", "video", "audio", "text":
		default:
			return fmt.Errorf("unsupported media type %q", item.Type)
		}
		if item.Type == "text" {
			continue
		}
		if item.MediaID <= 0 || !MediaAssetExists(item.MediaID) {
			return errors.New("showcase media is missing")
		}
		asset, err := GetMediaAssetByID(item.MediaID)
		if err != nil {
			return errors.New("showcase media is missing")
		}
		if item.Type == "image" && asset.MediaKind != MediaKindImage && asset.MediaKind != MediaKindIcon {
			return errors.New("image slot requires an image")
		}
		if item.Type == "video" && asset.MediaKind != MediaKindVideo {
			return errors.New("video slot requires a video")
		}
		if item.Type == "audio" && asset.MediaKind != MediaKindAudio {
			return errors.New("audio slot requires audio")
		}
		if containsBanned(MediaMetadataText(asset)) {
			return errors.New("media metadata contains blocked upstream text")
		}
	}
	return nil
}

func validateShowcaseSubtitles(sample *CapabilityShowcaseSample, pattern string) error {
	if pattern != "P4" {
		return nil
	}
	tracks := ParseShowcaseSubtitles(sample.SubtitleTracks)
	if len(tracks) == 0 {
		return errors.New("audio samples need at least one subtitle track")
	}
	for _, track := range tracks {
		if strings.TrimSpace(track.Language) == "" || strings.TrimSpace(track.Text) == "" {
			return errors.New("subtitle tracks need a language and cue text")
		}
		if !subtitleTimingsValid(track.Text) {
			return errors.New("subtitle timings are invalid")
		}
	}
	return nil
}

func subtitleTimingsValid(text string) bool {
	lines := strings.Split(text, "\n")
	found := false
	for _, line := range lines {
		line = strings.TrimSpace(line)
		if !strings.Contains(line, "-->") {
			continue
		}
		found = true
		parts := strings.Split(line, "-->")
		if len(parts) != 2 {
			return false
		}
		start, okStart := parseSubtitleTimestamp(strings.TrimSpace(parts[0]))
		end, okEnd := parseSubtitleTimestamp(strings.Fields(strings.TrimSpace(parts[1]))[0])
		if !okStart || !okEnd || end < start {
			return false
		}
	}
	return found
}

func parseSubtitleTimestamp(raw string) (float64, bool) {
	raw = strings.ReplaceAll(raw, ",", ".")
	parts := strings.Split(raw, ":")
	if len(parts) < 2 || len(parts) > 3 {
		return 0, false
	}
	var hours, minutes, seconds float64
	var err error
	if len(parts) == 3 {
		hours, err = strconv.ParseFloat(parts[0], 64)
		if err != nil {
			return 0, false
		}
		minutes, err = strconv.ParseFloat(parts[1], 64)
		if err != nil {
			return 0, false
		}
		seconds, err = strconv.ParseFloat(parts[2], 64)
		if err != nil {
			return 0, false
		}
	} else {
		minutes, err = strconv.ParseFloat(parts[0], 64)
		if err != nil {
			return 0, false
		}
		seconds, err = strconv.ParseFloat(parts[1], 64)
		if err != nil {
			return 0, false
		}
	}
	return hours*3600 + minutes*60 + seconds, true
}

func validateShowcaseRequestParams(sample *CapabilityShowcaseSample, capability *Capability) error {
	if strings.TrimSpace(sample.RequestParams) == "" {
		return errors.New("request params are required")
	}
	var params map[string]any
	if err := common.UnmarshalJsonStr(sample.RequestParams, &params); err != nil {
		return errors.New("request params must be a JSON object")
	}
	allowed := capabilityPublicParamNames(capability)
	for key := range params {
		if _, ok := allowed[key]; !ok {
			return fmt.Errorf("request param %q is not a public parameter of this capability", key)
		}
	}
	return nil
}

func capabilityPublicParamNames(capability *Capability) map[string]struct{} {
	names := map[string]struct{}{"model": {}}
	if capability == nil || strings.TrimSpace(capability.DocSchema) == "" {
		return names
	}
	var schema map[string]any
	if err := common.UnmarshalJsonStr(capability.DocSchema, &schema); err != nil {
		return names
	}
	raw, _ := schema["parameters"].([]any)
	for _, item := range raw {
		row, _ := item.(map[string]any)
		name, _ := row["name"].(string)
		name = strings.TrimSpace(name)
		if name != "" {
			names[name] = struct{}{}
		}
	}
	return names
}

func validateHighlightPaths(sample *CapabilityShowcaseSample) error {
	paths := ParseHighlightPaths(sample.HighlightPaths)
	if len(paths) == 0 || strings.TrimSpace(sample.ResponseSnapshot) == "" {
		return nil
	}
	var snapshot any
	if err := common.UnmarshalJsonStr(sample.ResponseSnapshot, &snapshot); err != nil {
		return errors.New("response snapshot must be JSON")
	}
	for _, path := range paths {
		if !jsonPathExists(snapshot, path) {
			return fmt.Errorf("highlight path %q is missing from the response snapshot", path)
		}
	}
	return nil
}

func jsonPathExists(value any, path string) bool {
	path = strings.TrimSpace(path)
	path = strings.TrimPrefix(path, "$.")
	path = strings.TrimPrefix(path, "$")
	if path == "" {
		return true
	}
	current := value
	for _, part := range splitJSONPath(path) {
		switch node := current.(type) {
		case map[string]any:
			next, ok := node[part]
			if !ok {
				return false
			}
			current = next
		case []any:
			index, err := strconv.Atoi(part)
			if err != nil || index < 0 || index >= len(node) {
				return false
			}
			current = node[index]
		default:
			return false
		}
	}
	return true
}

func splitJSONPath(path string) []string {
	path = strings.ReplaceAll(path, "[", ".")
	path = strings.ReplaceAll(path, "]", "")
	parts := strings.Split(path, ".")
	out := make([]string, 0, len(parts))
	for _, part := range parts {
		part = strings.TrimSpace(part)
		if part != "" {
			out = append(out, part)
		}
	}
	return out
}

func scanShowcaseBanned(sample *CapabilityShowcaseSample) error {
	blobs := []string{
		sample.TitleI18n, sample.CaptionI18n, sample.Inputs, sample.Outputs,
		sample.SubtitleTracks, sample.ResponseSnapshot, sample.HighlightPaths,
		sample.RequestParams,
	}
	for _, blob := range blobs {
		if containsBanned(blob) {
			return errors.New("sample text contains blocked upstream names")
		}
		if showcaseSecretPattern.MatchString(blob) {
			return errors.New("sample text contains a secret or API key")
		}
		if containsExternalTempURL(blob) {
			return errors.New("sample contains an external temporary URL")
		}
	}
	return nil
}

func containsBanned(text string) bool {
	lower := strings.ToLower(text)
	for _, needle := range showcaseBannedNeedles {
		if strings.Contains(lower, strings.ToLower(needle)) || strings.Contains(text, needle) {
			return true
		}
	}
	return false
}

func containsExternalTempURL(text string) bool {
	for _, field := range strings.FieldsFunc(text, func(r rune) bool {
		return unicode.IsSpace(r) || r == '"' || r == '\'' || r == '<' || r == '>'
	}) {
		if !strings.HasPrefix(field, "http://") && !strings.HasPrefix(field, "https://") {
			continue
		}
		parsed, err := url.Parse(field)
		if err != nil {
			continue
		}
		host := strings.ToLower(parsed.Host)
		if strings.Contains(host, "nocto") {
			continue
		}
		if showcaseTempURLHost.MatchString(host) || strings.Contains(parsed.RawQuery, "X-Amz-") || strings.Contains(parsed.RawQuery, "Expires=") {
			return true
		}
	}
	return false
}

func ShowcaseChargeFormula(capability *Capability, sample *CapabilityShowcaseSample) string {
	if capability == nil || sample == nil || sample.ChargeUSD <= 0 {
		return ""
	}
	if capability.BillingMode == CapabilityBillingPerSecond {
		inputs := ParseShowcaseMediaList(sample.Inputs)
		if len(inputs) > 0 && inputs[0].MediaID > 0 {
			asset, err := GetMediaAssetByID(inputs[0].MediaID)
			if err == nil && asset.DurationMs > 0 {
				seconds := math.Round(float64(asset.DurationMs)/100.0) / 10
				if seconds > 0 {
					unit := sample.ChargeUSD / seconds
					return fmt.Sprintf("%g × $%.2f", seconds, unit)
				}
			}
		}
	}
	if capability.PricePerUnit > 0 {
		qty := sample.ChargeUSD / capability.PricePerUnit
		if qty > 0 {
			return fmt.Sprintf("%g × $%.3f", math.Round(qty*1000)/1000, capability.PricePerUnit)
		}
	}
	return ""
}

func GetLogByIDOrRequestID(ref string) (*Log, error) {
	ref = strings.TrimSpace(ref)
	if ref == "" {
		return nil, errors.New("log id or request id is required")
	}
	var log Log
	if id, err := strconv.Atoi(ref); err == nil && id > 0 {
		if err := LOG_DB.First(&log, id).Error; err == nil {
			return &log, nil
		}
	}
	if err := LOG_DB.Where("request_id = ?", ref).Order("id desc").First(&log).Error; err != nil {
		return nil, err
	}
	return &log, nil
}
