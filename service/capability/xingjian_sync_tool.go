package capability

func init() {
	Register(xingjianSyncToolAdapter{})
}

type xingjianSyncToolAdapter struct{}

func (xingjianSyncToolAdapter) Key() string { return ProtocolXingjianSyncTool }

func (xingjianSyncToolAdapter) Template() Template {
	return Template{
		Key:          ProtocolXingjianSyncTool,
		Name:         "Xingjian sync tool",
		EndpointPath: "/v1/moderations",
		HTTPMethod:   "POST",
		IsAsync:      false,
		DefaultDocSchema: `{
  "parameters": [
    {"name": "model", "in": "body", "required": true, "description_i18n": {"zh-CN": "能力公开 ID", "zh-TW": "能力公開 ID", "en": "Capability public ID"}},
    {"name": "input", "in": "body", "required": false, "description_i18n": {"zh-CN": "待处理文本或媒体输入", "zh-TW": "待處理文字或媒體輸入", "en": "Text or media input"}},
    {"name": "file", "in": "body", "required": false, "description_i18n": {"zh-CN": "上传文件", "zh-TW": "上傳檔案", "en": "Uploaded file"}}
  ],
  "example_request": {"model": "capability-id", "input": "example"},
  "example_response": {"id": "tool-example", "model": "capability-id"}
}`,
	}
}
