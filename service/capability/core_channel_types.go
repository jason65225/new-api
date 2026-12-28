package capability

import (
	"github.com/QuantumNous/new-api/constant"
)

// CoreChannelType is a backend-driven upstream adapter shown in the
// streamlined admin channel form. Adding an entry here exposes it without
// hardcoding the list in the frontend.
type CoreChannelType struct {
	Type           int    `json:"type"`
	Name           string `json:"name"`
	DefaultBaseURL string `json:"default_base_url"`
	DefaultModels  string `json:"default_models,omitempty"`
}

func CoreChannelTypes() []CoreChannelType {
	return []CoreChannelType{
		{
			Type:           constant.ChannelTypeXingjian,
			Name:           constant.GetChannelTypeName(constant.ChannelTypeXingjian),
			DefaultBaseURL: constant.GetChannelBaseURL(constant.ChannelTypeXingjian),
			DefaultModels:  "xj/moderation,xj/video_remove_watermark,xj/video_remove_watermark_audit,xj/video_remove_watermark_vsr,xj/video_upscale,xj/xingjian_subtitle_render,xj/image_remove_watermark,xj/audio_subtitles_asr,xj/audio_subtitles_auto,xj/audio_subtitles_translate",
		},
		{
			Type:           constant.ChannelTypeOpenAI,
			Name:           "OpenAI Compatible",
			DefaultBaseURL: constant.GetChannelBaseURL(constant.ChannelTypeOpenAI),
		},
	}
}

func IsCoreChannelType(channelType int) bool {
	for _, item := range CoreChannelTypes() {
		if item.Type == channelType {
			return true
		}
	}
	return false
}
