package controller

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"unicode"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

const (
	mcpProtocolLatest = "2025-03-26"
	mcpProtocolLegacy = "2024-11-05"
	mcpServerName     = "nocto-mcp"
	mcpServerVersion  = "1.0.0"
)

var mcpEngine http.Handler

func SetMCPEngine(handler http.Handler) {
	mcpEngine = handler
}

type mcpRequest struct {
	JSONRPC string `json:"jsonrpc"`
	ID      any    `json:"id"`
	Method  string `json:"method"`
	Params  any    `json:"params"`
}

type mcpError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type mcpResponse struct {
	JSONRPC string    `json:"jsonrpc"`
	ID      any       `json:"id"`
	Result  any       `json:"result,omitempty"`
	Error   *mcpError `json:"error,omitempty"`
}

func HandleMCPGet(c *gin.Context) {
	c.Header("Allow", "POST")
	c.JSON(http.StatusMethodNotAllowed, gin.H{
		"error": "MCP Streamable HTTP uses POST /mcp",
	})
}

func HandleMCP(c *gin.Context) {
	body, err := io.ReadAll(c.Request.Body)
	if err != nil {
		c.JSON(http.StatusBadRequest, mcpResponse{
			JSONRPC: "2.0",
			Error:   &mcpError{Code: -32700, Message: "Parse error"},
		})
		return
	}

	if len(bytes.TrimSpace(body)) == 0 {
		c.JSON(http.StatusBadRequest, mcpResponse{
			JSONRPC: "2.0",
			Error:   &mcpError{Code: -32700, Message: "Parse error"},
		})
		return
	}

	if bytes.HasPrefix(bytes.TrimSpace(body), []byte("[")) {
		var batch []mcpRequest
		if err := common.Unmarshal(body, &batch); err != nil {
			c.JSON(http.StatusBadRequest, mcpResponse{
				JSONRPC: "2.0",
				Error:   &mcpError{Code: -32700, Message: "Parse error"},
			})
			return
		}
		responses := make([]mcpResponse, 0, len(batch))
		for _, req := range batch {
			resp, notification := handleMCPRequest(c, req)
			if !notification {
				responses = append(responses, resp)
			}
		}
		if len(responses) == 0 {
			c.Status(http.StatusAccepted)
			return
		}
		c.JSON(http.StatusOK, responses)
		return
	}

	var req mcpRequest
	if err := common.Unmarshal(body, &req); err != nil {
		c.JSON(http.StatusBadRequest, mcpResponse{
			JSONRPC: "2.0",
			Error:   &mcpError{Code: -32700, Message: "Parse error"},
		})
		return
	}
	resp, notification := handleMCPRequest(c, req)
	if notification {
		c.Status(http.StatusAccepted)
		return
	}
	c.JSON(http.StatusOK, resp)
}

func handleMCPRequest(c *gin.Context, req mcpRequest) (mcpResponse, bool) {
	if req.JSONRPC != "2.0" || strings.TrimSpace(req.Method) == "" {
		return mcpResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Error:   &mcpError{Code: -32600, Message: "Invalid Request"},
		}, false
	}
	if req.ID == nil && strings.HasPrefix(req.Method, "notifications/") {
		return mcpResponse{}, true
	}

	switch req.Method {
	case "initialize":
		return mcpResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result:  mcpInitializeResult(req.Params),
		}, false
	case "notifications/initialized":
		return mcpResponse{}, true
	case "ping":
		return mcpResponse{JSONRPC: "2.0", ID: req.ID, Result: gin.H{}}, false
	case "tools/list":
		tools, err := mcpListTools()
		if err != nil {
			return mcpResponse{
				JSONRPC: "2.0",
				ID:      req.ID,
				Error:   &mcpError{Code: -32603, Message: "Failed to list tools"},
			}, false
		}
		return mcpResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result:  gin.H{"tools": tools},
		}, false
	case "tools/call":
		result, rpcErr := mcpCallTool(c, req.Params)
		if rpcErr != nil {
			return mcpResponse{JSONRPC: "2.0", ID: req.ID, Error: rpcErr}, false
		}
		return mcpResponse{JSONRPC: "2.0", ID: req.ID, Result: result}, false
	default:
		return mcpResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Error:   &mcpError{Code: -32601, Message: "Method not found"},
		}, false
	}
}

func mcpInitializeResult(params any) gin.H {
	version := mcpProtocolLatest
	if raw, ok := params.(map[string]any); ok {
		if requested, ok := raw["protocolVersion"].(string); ok {
			if requested == mcpProtocolLegacy || requested == mcpProtocolLatest {
				version = requested
			}
		}
	}
	return gin.H{
		"protocolVersion": version,
		"serverInfo": gin.H{
			"name":    mcpServerName,
			"version": mcpServerVersion,
		},
		"capabilities": gin.H{
			"tools": gin.H{},
		},
	}
}

func mcpListTools() ([]gin.H, error) {
	items, err := model.ListEnabledCapabilities()
	if err != nil {
		return nil, err
	}
	tools := []gin.H{
		{
			"name":        "nocto_list_capabilities",
			"description": "List enabled public Nocto capabilities with public IDs, categories, and billing units.",
			"inputSchema": gin.H{
				"type":       "object",
				"properties": gin.H{},
			},
		},
		{
			"name":        "nocto_get_balance",
			"description": "Return the authenticated user's remaining USD balance.",
			"inputSchema": gin.H{
				"type":       "object",
				"properties": gin.H{},
			},
		},
		{
			"name":        "nocto_get_task",
			"description": "Return the status of an async video task.",
			"inputSchema": gin.H{
				"type": "object",
				"properties": gin.H{
					"task_id": gin.H{
						"type":        "string",
						"description": "Async video task ID returned by a video capability (e.g. task_...)",
					},
				},
				"required": []string{"task_id"},
			},
		},
	}
	for _, item := range items {
		tools = append(tools, gin.H{
			"name":        mcpToolName(item.PublicID),
			"description": mcpCapabilityDescription(item),
			"inputSchema": mcpCapabilitySchema(item),
		})
	}
	return tools, nil
}

func mcpCallTool(c *gin.Context, params any) (gin.H, *mcpError) {
	raw, _ := params.(map[string]any)
	name, _ := raw["name"].(string)
	name = strings.TrimSpace(name)
	if name == "" {
		return nil, &mcpError{Code: -32602, Message: "Tool name is required"}
	}
	args, _ := raw["arguments"].(map[string]any)
	if args == nil {
		args = map[string]any{}
	}

	switch name {
	case "nocto_list_capabilities":
		payload, err := mcpPublicCapabilityList()
		if err != nil {
			return mcpToolError("Failed to list capabilities"), nil
		}
		return mcpToolText(payload), nil
	case "nocto_get_balance":
		payload, err := mcpUserBalance(c.GetInt("id"))
		if err != nil {
			return mcpToolError("Failed to load balance"), nil
		}
		return mcpToolText(payload), nil
	case "nocto_get_task":
		taskID, _ := args["task_id"].(string)
		return mcpGetVideoTask(c, taskID), nil
	}

	capability, err := mcpFindCapabilityByTool(name)
	if err != nil || capability == nil {
		return nil, &mcpError{Code: -32602, Message: "Unknown tool"}
	}
	return mcpDispatchCapability(c, capability, args), nil
}

func mcpPublicCapabilityList() (string, error) {
	items, err := model.ListEnabledCapabilities()
	if err != nil {
		return "", err
	}
	result := make([]gin.H, 0, len(items))
	for _, item := range items {
		result = append(result, gin.H{
			"id":           item.PublicID,
			"name":         model.CapabilityLocaleText(item.NameI18n, "en"),
			"category":     item.Category,
			"billing_mode": item.BillingMode,
			"price_unit":   item.PriceUnit,
			"price":        item.PricePerUnit,
			"input_price":  item.InputPrice,
			"output_price": item.OutputPrice,
			"is_free":      item.IsFree,
		})
	}
	encoded, err := common.Marshal(result)
	if err != nil {
		return "", err
	}
	return string(encoded), nil
}

func mcpUserBalance(userID int) (string, error) {
	quota, err := model.GetUserQuota(userID, false)
	if err != nil {
		return "", err
	}
	unit := common.QuotaPerUnit
	if unit <= 0 {
		unit = 500000
	}
	payload := gin.H{
		"balance_usd": float64(quota) / unit,
		"quota":       quota,
	}
	encoded, err := common.Marshal(payload)
	if err != nil {
		return "", err
	}
	return string(encoded), nil
}

func mcpFindCapabilityByTool(name string) (*model.Capability, error) {
	items, err := model.ListEnabledCapabilities()
	if err != nil {
		return nil, err
	}
	for _, item := range items {
		if mcpToolName(item.PublicID) == name || item.PublicID == name {
			return item, nil
		}
	}
	return nil, nil
}

func mcpDispatchCapability(c *gin.Context, capability *model.Capability, args map[string]any) gin.H {
	if mcpEngine == nil {
		return mcpToolError("MCP relay engine is not ready")
	}
	payload := map[string]any{}
	for key, value := range args {
		payload[key] = value
	}
	if _, ok := payload["model"]; !ok {
		payload["model"] = capability.PublicID
	}
	body, err := common.Marshal(payload)
	if err != nil {
		return mcpToolError("Failed to encode capability request")
	}
	path := strings.TrimSpace(capability.EndpointPath)
	if path == "" {
		path = "/v1/chat/completions"
	}
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	method := strings.ToUpper(strings.TrimSpace(capability.HTTPMethod))
	if method == "" {
		method = http.MethodPost
	}
	req := httptest.NewRequest(method, path, bytes.NewReader(body))
	req = req.WithContext(c.Request.Context())
	req.Header.Set("Authorization", c.GetHeader("Authorization"))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	if lang := c.GetHeader("Accept-Language"); lang != "" {
		req.Header.Set("Accept-Language", lang)
	}
	if c.Request.RemoteAddr != "" {
		req.RemoteAddr = c.Request.RemoteAddr
	}
	recorder := httptest.NewRecorder()
	mcpEngine.ServeHTTP(recorder, req)
	text := sanitizeMCPPublicText(recorder.Body.String())
	if recorder.Code >= 400 {
		return gin.H{
			"content": []gin.H{{"type": "text", "text": text}},
			"isError": true,
		}
	}
	return gin.H{
		"content": []gin.H{{"type": "text", "text": text}},
	}
}

func mcpCapabilityDescription(item *model.Capability) string {
	name := model.CapabilityLocaleText(item.NameI18n, "en")
	if name == "" {
		name = item.PublicID
	}
	desc := model.CapabilityLocaleText(item.DescriptionI18n, "en")
	text := "Run the " + name + " capability."
	if desc != "" {
		text = name + ": " + desc
	}
	if mcpCapabilityHasFileParam(item) {
		text += " Binary audio upload requires HTTP multipart/form-data (curl -F) rather than JSON MCP tool calls."
	}
	return sanitizeMCPPublicText(text)
}

func mcpCapabilityHasFileParam(item *model.Capability) bool {
	schema := map[string]any{}
	if strings.TrimSpace(item.DocSchema) != "" {
		_ = common.UnmarshalJsonStr(item.DocSchema, &schema)
	}
	params, _ := schema["parameters"].([]any)
	for _, raw := range params {
		param, ok := raw.(map[string]any)
		if !ok {
			continue
		}
		typeName, _ := param["type"].(string)
		if strings.Contains(strings.ToLower(typeName), "file") {
			return true
		}
	}
	endpoint := strings.ToLower(strings.TrimSpace(item.EndpointPath))
	return endpoint == "/v1/audio/transcriptions" || endpoint == "/v1/audio/subtitles"
}

func mcpCapabilitySchema(item *model.Capability) gin.H {
	properties := gin.H{
		"model": gin.H{
			"type":        "string",
			"description": "Capability public ID",
		},
	}
	required := []string{}
	schema := map[string]any{}
	if strings.TrimSpace(item.DocSchema) != "" {
		_ = common.UnmarshalJsonStr(item.DocSchema, &schema)
	}
	if params, ok := schema["parameters"].([]any); ok {
		for _, raw := range params {
			param, ok := raw.(map[string]any)
			if !ok {
				continue
			}
			name, _ := param["name"].(string)
			name = strings.TrimSpace(name)
			if name == "" {
				continue
			}
			description, _ := param["description"].(string)
			if description == "" {
				if descI18n, ok := param["description_i18n"].(map[string]any); ok {
					description, _ = descI18n["en"].(string)
				}
			}
			properties[name] = mcpParameterSchema(param["type"], sanitizeMCPPublicText(description))
			if requiredFlag, _ := param["required"].(bool); requiredFlag && name != "model" {
				required = append(required, name)
			}
		}
	}
	result := gin.H{
		"type":       "object",
		"properties": properties,
	}
	if len(required) > 0 {
		result["required"] = required
	}
	return result
}

func mcpParameterSchema(rawType any, description string) gin.H {
	if mcpTypeAcceptsStringAndArray(rawType) {
		return gin.H{
			"oneOf": []gin.H{
				{"type": "string"},
				{"type": "array", "items": gin.H{}},
			},
			"description": description,
		}
	}
	return gin.H{
		"type":        mcpJSONType(rawType),
		"description": description,
	}
}

func mcpTypeAcceptsStringAndArray(raw any) bool {
	value := strings.ToLower(strings.TrimSpace(fmt.Sprint(raw)))
	return strings.Contains(value, "string") && strings.Contains(value, "array")
}

func mcpJSONType(raw any) string {
	value, _ := raw.(string)
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "number", "integer", "boolean", "array", "object":
		return strings.ToLower(strings.TrimSpace(value))
	default:
		return "string"
	}
}

func mcpGetVideoTask(c *gin.Context, taskID string) gin.H {
	taskID = strings.TrimSpace(taskID)
	if taskID == "" || strings.Contains(taskID, "/") || strings.Contains(taskID, "..") {
		return mcpToolError("task_id is required")
	}
	if mcpEngine == nil {
		return mcpToolError("MCP relay engine is not ready")
	}
	req := httptest.NewRequest(http.MethodGet, "/v1/videos/"+taskID, nil)
	req = req.WithContext(c.Request.Context())
	req.Header.Set("Authorization", c.GetHeader("Authorization"))
	req.Header.Set("Accept", "application/json")
	if lang := c.GetHeader("Accept-Language"); lang != "" {
		req.Header.Set("Accept-Language", lang)
	}
	if c.Request.RemoteAddr != "" {
		req.RemoteAddr = c.Request.RemoteAddr
	}
	recorder := httptest.NewRecorder()
	mcpEngine.ServeHTTP(recorder, req)
	text := sanitizeMCPPublicText(recorder.Body.String())
	if recorder.Code >= 400 {
		return gin.H{
			"content": []gin.H{{"type": "text", "text": text}},
			"isError": true,
		}
	}
	payload := map[string]any{}
	if err := common.Unmarshal([]byte(text), &payload); err == nil {
		status, _ := payload["status"].(string)
		if strings.EqualFold(status, "completed") {
			if _, ok := payload["download_url"]; !ok {
				payload["download_url"] = "/v1/videos/" + taskID + "/content"
			}
			if encoded, err := common.Marshal(payload); err == nil {
				text = string(encoded)
			}
		}
	}
	return gin.H{
		"content": []gin.H{{"type": "text", "text": text}},
	}
}

func mcpToolName(publicID string) string {
	var b strings.Builder
	for _, r := range publicID {
		if unicode.IsLetter(r) || unicode.IsDigit(r) || r == '_' || r == '-' {
			b.WriteRune(r)
			continue
		}
		b.WriteByte('_')
	}
	name := strings.Trim(b.String(), "_-")
	if name == "" {
		name = "capability"
	}
	if name == "nocto_list_capabilities" || name == "nocto_get_balance" || name == "nocto_get_task" {
		return "cap_" + name
	}
	return name
}

func mcpToolText(text string) gin.H {
	return gin.H{
		"content": []gin.H{{"type": "text", "text": sanitizeMCPPublicText(text)}},
	}
}

func mcpToolError(message string) gin.H {
	return gin.H{
		"content": []gin.H{{"type": "text", "text": message}},
		"isError": true,
	}
}

func sanitizeMCPPublicText(value string) string {
	replacer := strings.NewReplacer(
		"xingjian", "nocto",
		"Xingjian", "Nocto",
		"XINGJIAN", "NOCTO",
		"xj/", "",
		"XJ/", "",
	)
	return replacer.Replace(value)
}
