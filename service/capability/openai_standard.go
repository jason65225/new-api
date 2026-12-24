package capability

func init() {
	Register(openaiStandardAdapter{})
}

type openaiStandardAdapter struct{}

func (openaiStandardAdapter) Key() string { return ProtocolOpenAIStandard }

func (openaiStandardAdapter) Template() Template {
	return Template{
		Key:          ProtocolOpenAIStandard,
		Name:         "OpenAI standard",
		EndpointPath: "/v1/chat/completions",
		HTTPMethod:   "POST",
		IsAsync:      false,
		DefaultDocSchema: `{
  "parameters": [
    {"name": "model", "in": "body", "required": true, "description_i18n": {"zh-CN": "能力公开 ID", "zh-TW": "能力公開 ID", "en": "Capability public ID"}},
    {"name": "messages", "in": "body", "required": false, "description_i18n": {"zh-CN": "对话消息列表", "zh-TW": "對話訊息列表", "en": "Chat messages"}},
    {"name": "input", "in": "body", "required": false, "description_i18n": {"zh-CN": "嵌入或审核输入", "zh-TW": "嵌入或審核輸入", "en": "Embedding or moderation input"}}
  ],
  "example_request": {"model": "capability-id", "messages": [{"role": "user", "content": "Hello"}]},
  "example_response": {"id": "chatcmpl-example", "object": "chat.completion", "model": "capability-id"}
}`,
	}
}
