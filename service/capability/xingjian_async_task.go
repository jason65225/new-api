package capability

func init() {
	Register(xingjianAsyncTaskAdapter{})
}

type xingjianAsyncTaskAdapter struct{}

func (xingjianAsyncTaskAdapter) Key() string { return ProtocolXingjianAsyncTask }

func (xingjianAsyncTaskAdapter) Template() Template {
	return Template{
		Key:          ProtocolXingjianAsyncTask,
		Name:         "Xingjian async task",
		EndpointPath: "/v1/videos",
		HTTPMethod:   "POST",
		IsAsync:      true,
		DefaultDocSchema: `{
  "parameters": [
    {"name": "model", "in": "body", "required": true, "description_i18n": {"zh-CN": "能力公开 ID", "zh-TW": "能力公開 ID", "en": "Capability public ID"}},
    {"name": "prompt", "in": "body", "required": false, "description_i18n": {"zh-CN": "任务提示或素材说明", "zh-TW": "任務提示或素材說明", "en": "Task prompt or source description"}},
    {"name": "input_reference", "in": "body", "required": false, "description_i18n": {"zh-CN": "输入视频或图片", "zh-TW": "輸入影片或圖片", "en": "Input video or image"}}
  ],
  "example_request": {"model": "capability-id", "prompt": "example"},
  "example_response": {"id": "video-example", "object": "video", "status": "queued", "model": "capability-id"},
  "lifecycle": ["POST /v1/videos", "GET /v1/videos/{id}", "GET /v1/videos/{id}/content"]
}`,
	}
}
