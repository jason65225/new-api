package publicapi

import (
	"net/http"
	"strings"

	"github.com/QuantumNous/new-api/common"
)

type ClassifiedError struct {
	Status  int
	Type    string
	Code    string
	Param   string
	Message string
}

type errorBody struct {
	Error struct {
		Message   string `json:"message"`
		Type      string `json:"type"`
		Code      string `json:"code"`
		Param     string `json:"param"`
		RequestID string `json:"request_id"`
	} `json:"error"`
}

// Classify maps an existing status, code, and message onto the public error contract.
func Classify(status int, code, message, lang string) ClassifiedError {
	code = strings.TrimSpace(code)
	message = strings.TrimSpace(message)
	lowerCode := strings.ToLower(code)
	lowerMessage := strings.ToLower(message)

	if param := ExtractRequiredParam(message); param != "" || lowerCode == "plugin_request_invalid" || strings.Contains(lowerMessage, "plugin_request_invalid") {
		if param == "" {
			param = ExtractRequiredParam(message)
		}
		classified := ClassifiedError{
			Status:  http.StatusBadRequest,
			Type:    "invalid_request_error",
			Code:    "invalid_request_error",
			Param:   param,
			Message: Message(lang, "invalid_request_error"),
		}
		if param != "" {
			classified.Message = Message(lang, "missing_parameter", param)
		}
		return classified
	}

	switch {
	case status == http.StatusUnauthorized || lowerCode == "invalid_api_key" || strings.Contains(lowerMessage, "invalid token") || strings.Contains(lowerMessage, "invalid api"):
		return classified(http.StatusUnauthorized, "invalid_api_key", "invalid_api_key", lang)
	case lowerCode == "insufficient_user_quota" || lowerCode == "insufficient_balance" || strings.Contains(lowerMessage, "insufficient user quota") || strings.Contains(lowerMessage, "insufficient balance") || strings.Contains(message, "余额不足") || strings.Contains(message, "餘額不足"):
		return classified(http.StatusPaymentRequired, "insufficient_balance", "insufficient_balance", lang)
	case lowerCode == "pre_consume_token_quota_failed" || lowerCode == "key_limit_exceeded" || strings.Contains(lowerMessage, "token quota is not enough") || strings.Contains(lowerMessage, "token remain"):
		item := classified(http.StatusPaymentRequired, "key_limit_exceeded", "key_limit_exceeded_plain", lang)
		item.Code = "key_limit_exceeded"
		if need, remain, ok := ParseHoldAmounts(message); ok {
			item.Message = Message(lang, "key_limit_exceeded", need, remain)
		}
		return item
	case lowerCode == "task_not_exist" || lowerCode == "task_not_found" || strings.Contains(lowerMessage, "task_not_exist") || strings.Contains(lowerMessage, "task not found"):
		return classified(http.StatusNotFound, "task_not_found", "task_not_found", lang)
	case lowerCode == "capability_not_allowed" || strings.Contains(lowerMessage, "not allowed to use") || strings.Contains(lowerMessage, "no access to model") || strings.Contains(lowerMessage, "无权"):
		return classified(http.StatusForbidden, "capability_not_allowed", "capability_not_allowed", lang)
	case lowerCode == "capability_not_found" || lowerCode == "model_not_found" || strings.Contains(lowerMessage, "not configured for any group") || strings.Contains(lowerMessage, "no available channel"):
		return classified(http.StatusNotFound, "capability_not_found", "capability_not_found", lang)
	case lowerCode == "image_fetch_failed" || strings.Contains(lowerMessage, "image_fetch_failed") || strings.Contains(message, "图片获取失败") || strings.Contains(message, "圖片獲取失敗"):
		return classified(http.StatusBadRequest, "image_fetch_failed", "image_fetch_failed", lang)
	case lowerCode == "moderation_failed" || strings.Contains(lowerMessage, "moderation_failed"):
		return classified(http.StatusBadGateway, "moderation_failed", "moderation_failed", lang)
	case status == http.StatusTooManyRequests || lowerCode == "rate_limit_exceeded":
		return classified(http.StatusTooManyRequests, "rate_limit_exceeded", "rate_limit_exceeded", lang)
	case status == http.StatusBadRequest && (strings.Contains(lowerMessage, "upstream") || lowerCode == "fail_to_fetch_task" || lowerCode == "upstream_error"):
		return ClassifiedError{
			Status:  http.StatusBadRequest,
			Type:    "invalid_request_error",
			Code:    "invalid_request_error",
			Message: Message(lang, "upstream_request_rejected"),
		}
	case status == http.StatusBadGateway || status == http.StatusServiceUnavailable || status == http.StatusGatewayTimeout ||
		lowerCode == "upstream_error" || lowerCode == "service_unavailable" || strings.Contains(lowerMessage, "upstream"):
		outStatus := status
		if outStatus != http.StatusBadGateway && outStatus != http.StatusServiceUnavailable && outStatus != http.StatusGatewayTimeout {
			outStatus = http.StatusBadGateway
		}
		if outStatus == http.StatusGatewayTimeout {
			outStatus = http.StatusServiceUnavailable
		}
		return classified(outStatus, "service_unavailable", "service_unavailable", lang)
	}

	if status < 400 {
		status = http.StatusBadRequest
	}
	item := ClassifiedError{
		Status:  status,
		Type:    publicType(status),
		Code:    publicCode(status, lowerCode),
		Message: Message(lang, messageKeyForStatus(status)),
	}
	if status < 500 && message != "" && !ContainsLeak(message) && ExtractRequiredParam(message) == "" {
		item.Message = stripRequestID(message)
	}
	if ContainsLeak(item.Message) || item.Message == "" {
		item.Message = Message(lang, messageKeyForStatus(status))
	}
	return item
}

func classified(status int, code, messageKey, lang string) ClassifiedError {
	return ClassifiedError{
		Status:  status,
		Type:    code,
		Code:    code,
		Message: Message(lang, messageKey),
	}
}

func publicType(status int) string {
	if status >= 500 {
		return "service_unavailable"
	}
	if status == http.StatusUnauthorized {
		return "invalid_api_key"
	}
	if status == http.StatusForbidden {
		return "capability_not_allowed"
	}
	return "invalid_request_error"
}

func publicCode(status int, code string) string {
	if code != "" && !ContainsLeak(code) && !strings.Contains(code, "upstream") {
		return code
	}
	if status >= 500 {
		return "service_unavailable"
	}
	return "invalid_request_error"
}

func messageKeyForStatus(status int) string {
	if status >= 500 {
		return "service_unavailable"
	}
	return "invalid_request_error"
}

func stripRequestID(message string) string {
	if idx := strings.LastIndex(message, "(request id:"); idx >= 0 {
		return strings.TrimSpace(message[:idx])
	}
	return message
}

// RewriteErrorJSON converts any public error payload into the OpenAI-style envelope.
func RewriteErrorJSON(status int, raw []byte, lang, requestID string) (int, []byte, bool) {
	code, message, param := extractError(raw)
	if code == "" && message == "" && status < 400 {
		return status, raw, false
	}
	classified := Classify(status, code, message, lang)
	if param != "" && classified.Param == "" {
		classified.Param = param
	}
	body := errorBody{}
	body.Error.Message = classified.Message
	body.Error.Type = classified.Type
	body.Error.Code = classified.Code
	body.Error.Param = classified.Param
	body.Error.RequestID = requestID
	encoded, err := common.Marshal(body)
	if err != nil {
		return classified.Status, raw, false
	}
	return classified.Status, encoded, true
}

func extractError(raw []byte) (code, message, param string) {
	var payload map[string]any
	if err := common.Unmarshal(raw, &payload); err != nil {
		return "", strings.TrimSpace(string(raw)), ""
	}
	if errObj, ok := payload["error"].(map[string]any); ok {
		return stringField(errObj, "code"), stringField(errObj, "message"), stringField(errObj, "param")
	}
	if success, ok := payload["success"].(bool); ok && !success {
		return stringField(payload, "code"), stringField(payload, "message"), ""
	}
	if _, hasMessage := payload["message"]; hasMessage {
		if _, hasCode := payload["code"]; hasCode {
			return stringField(payload, "code"), stringField(payload, "message"), ""
		}
	}
	return "", "", ""
}

func stringField(payload map[string]any, key string) string {
	value, _ := payload[key].(string)
	return value
}

// LooksLikeError reports whether a JSON body is an error envelope rather than a success payload.
func LooksLikeError(status int, raw []byte) bool {
	if status >= 400 {
		return true
	}
	var payload map[string]any
	if err := common.Unmarshal(raw, &payload); err != nil {
		return false
	}
	// Async task objects (e.g. OpenAI video status payloads with status:"failed"
	// and error:{...} or error:null) are valid HTTP 200 status responses, not
	// HTTP error envelopes.
	if stringField(payload, "object") == "video" && stringField(payload, "status") != "" {
		return false
	}
	if errVal, ok := payload["error"]; ok && errVal != nil {
		return true
	}
	if success, ok := payload["success"].(bool); ok && !success {
		return true
	}
	_, hasCode := payload["code"]
	_, hasMessage := payload["message"]
	_, hasData := payload["data"]
	return hasCode && hasMessage && hasData
}
