package xingjian

const ChannelName = "xingjian"

const (
	ModelModeration              = "xj/moderation"
	ModelImageRemoveWatermark    = "xj/image_remove_watermark"
	ModelAudioSubtitlesASR       = "xj/audio_subtitles_asr"
	ModelAudioSubtitlesAuto      = "xj/audio_subtitles_auto"
	ModelAudioSubtitlesTranslate = "xj/audio_subtitles_translate"
	ModelVideoRemoveWatermark    = "xj/video_remove_watermark"
	ModelVideoRemoveWatermarkVSR = "xj/video_remove_watermark_vsr"
	ModelVideoUpscale            = "xj/video_upscale"
	ModelSubtitleRender          = "xj/xingjian_subtitle_render"
)

var ModelList = []string{
	ModelModeration,
	ModelImageRemoveWatermark,
	ModelAudioSubtitlesASR,
	ModelAudioSubtitlesAuto,
	ModelAudioSubtitlesTranslate,
	ModelVideoRemoveWatermark,
	ModelVideoRemoveWatermarkVSR,
	ModelVideoUpscale,
	ModelSubtitleRender,
}

const (
	pathModerations = "/v1/moderations"
	pathTasks       = "/api/nova/v1/xj/tasks"
)
