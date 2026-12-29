package middleware

import (
	"bytes"
	"net/http"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/service/publicapi"
	"github.com/gin-gonic/gin"
)

type publicAPIWriter struct {
	gin.ResponseWriter
	body        bytes.Buffer
	status      int
	passthrough bool
}

func (w *publicAPIWriter) WriteHeader(statusCode int) {
	w.status = statusCode
	if w.passthrough {
		w.ResponseWriter.WriteHeader(statusCode)
	}
}

func (w *publicAPIWriter) Write(data []byte) (int, error) {
	if w.passthrough || w.shouldPassThrough() {
		w.startPassthrough()
		return w.ResponseWriter.Write(data)
	}
	if w.status == 0 {
		w.status = http.StatusOK
	}
	return w.body.Write(data)
}

func (w *publicAPIWriter) WriteString(data string) (int, error) {
	return w.Write([]byte(data))
}

func (w *publicAPIWriter) Flush() {
	if w.passthrough || w.shouldPassThrough() {
		w.startPassthrough()
		w.ResponseWriter.Flush()
	}
}

func (w *publicAPIWriter) shouldPassThrough() bool {
	contentType := strings.ToLower(w.Header().Get("Content-Type"))
	if contentType == "" {
		return false
	}
	return !strings.Contains(contentType, "json") && !strings.Contains(contentType, "text/plain")
}

func (w *publicAPIWriter) startPassthrough() {
	if w.passthrough {
		return
	}
	w.passthrough = true
	if w.status != 0 {
		w.ResponseWriter.WriteHeader(w.status)
	}
	if w.body.Len() > 0 {
		_, _ = w.ResponseWriter.Write(w.body.Bytes())
		w.body.Reset()
	}
}

// PublicAPISanitizer rewrites relay and public capability responses so clients
// never see vendor details or mixed error envelopes.
func PublicAPISanitizer() gin.HandlerFunc {
	return func(c *gin.Context) {
		if !publicAPIPath(c.Request.URL.Path) {
			c.Next()
			return
		}
		writer := &publicAPIWriter{ResponseWriter: c.Writer}
		c.Writer = writer
		c.Next()
		if writer.passthrough {
			return
		}
		status := writer.status
		if status == 0 {
			status = http.StatusOK
		}
		raw := writer.body.Bytes()
		if len(raw) == 0 {
			if writer.status != 0 {
				writer.ResponseWriter.WriteHeader(writer.status)
			}
			return
		}
		lang := publicapi.RequestLanguage(c.GetHeader("Accept-Language"))
		requestID := c.GetString(common.RequestIdKey)
		if publicapi.LooksLikeError(status, raw) {
			logger.LogError(c.Request.Context(), common.LogText("public api error status=%d body=%s", status, common.LocalLogPreview(string(raw))))
			newStatus, rewritten, ok := publicapi.RewriteErrorJSON(status, raw, lang, requestID)
			if ok {
				status = newStatus
				raw = rewritten
			}
		} else if shouldSanitizeSuccess(c) {
			if sanitized, ok := sanitizePublicSuccess(c, raw); ok {
				raw = sanitized
			}
		}
		writer.ResponseWriter.Header().Set("Content-Type", "application/json; charset=utf-8")
		writer.ResponseWriter.Header().Del("Content-Length")
		writer.ResponseWriter.WriteHeader(status)
		_, _ = writer.ResponseWriter.Write(raw)
	}
}

func publicAPIPath(path string) bool {
	if path == "/api/capabilities" {
		return true
	}
	if path == "/v1/models" || strings.HasPrefix(path, "/v1/models/") {
		return false
	}
	return path == "/v1" || strings.HasPrefix(path, "/v1/")
}

func shouldSanitizeSuccess(c *gin.Context) bool {
	if common.GetContextKeyString(c, constant.ContextKeyCapabilityPublicID) != "" {
		return true
	}
	path := c.Request.URL.Path
	return strings.HasPrefix(path, "/v1/tasks") || strings.HasPrefix(path, "/v1/videos") || path == "/v1/moderations"
}

func sanitizePublicSuccess(c *gin.Context, raw []byte) ([]byte, bool) {
	trimmed := bytes.TrimSpace(raw)
	if len(trimmed) == 0 || (trimmed[0] != '{' && trimmed[0] != '[') {
		return raw, false
	}
	var payload any
	if err := common.Unmarshal(trimmed, &payload); err != nil {
		return raw, false
	}
	publicModel := common.GetContextKeyString(c, constant.ContextKeyCapabilityPublicID)
	cleaned := publicapi.SanitizeSuccess(payload, publicModel)
	encoded, err := common.Marshal(cleaned)
	if err != nil {
		return raw, false
	}
	return encoded, true
}
