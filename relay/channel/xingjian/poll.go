package xingjian

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/relay/channel"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/gin-gonic/gin"
)

var (
	pollTimeout  = 15 * time.Minute
	pollInterval = 2 * time.Second
	pingInterval = 15 * time.Second
)

func init() {
	if seconds := common.GetEnvOrDefault("XJ_POLL_TIMEOUT_SECONDS", 900); seconds > 0 {
		pollTimeout = time.Duration(seconds) * time.Second
	}
	if millis := common.GetEnvOrDefault("XJ_POLL_INTERVAL_MS", 2000); millis > 0 {
		pollInterval = time.Duration(millis) * time.Millisecond
	}
}

type taskEnvelope struct {
	ID          string         `json:"id"`
	Object      string         `json:"object"`
	Status      string         `json:"status"`
	Model       string         `json:"model"`
	CreatedAt   int64          `json:"created_at"`
	CompletedAt int64          `json:"completed_at"`
	Error       *taskError     `json:"error"`
	Result      map[string]any `json:"result"`
}

type taskError struct {
	Code       string `json:"code"`
	Message    string `json:"message"`
	StatusCode int    `json:"status_code"`
}

func submitTask(c *gin.Context, info *relaycommon.RelayInfo, body []byte) (*taskEnvelope, []byte, int, error) {
	resp, err := doJSON(c, info, http.MethodPost, taskURL(info, ""), body)
	if err != nil {
		return nil, nil, 0, err
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, nil, resp.StatusCode, err
	}
	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusAccepted {
		return nil, raw, resp.StatusCode, fmt.Errorf("%s", SanitizeErrorMessage(extractErrorMessage(raw, resp.StatusCode)))
	}
	var envelope taskEnvelope
	if err := unmarshalJSON(raw, &envelope); err != nil {
		return nil, raw, resp.StatusCode, fmt.Errorf("invalid task response")
	}
	if strings.TrimSpace(envelope.ID) == "" {
		return nil, raw, resp.StatusCode, fmt.Errorf("task id is empty")
	}
	return &envelope, raw, resp.StatusCode, nil
}

func pollTask(ctx context.Context, c *gin.Context, info *relaycommon.RelayInfo, taskID string, onWait func() error) (*taskEnvelope, error) {
	deadline := time.Now().Add(pollTimeout)
	ticker := time.NewTicker(pollInterval)
	defer ticker.Stop()

	for {
		envelope, err := fetchTask(c, info, taskID)
		if err != nil {
			return nil, err
		}
		switch strings.ToLower(envelope.Status) {
		case "completed", "succeeded", "success":
			return envelope, nil
		case "failed", "error", "cancelled", "canceled":
			message := "The upstream task failed"
			if envelope.Error != nil {
				message = SanitizeErrorMessage(envelope.Error.Message)
			}
			return envelope, fmt.Errorf("%s", message)
		}
		if time.Now().After(deadline) {
			return envelope, fmt.Errorf("task timed out")
		}
		if onWait != nil {
			if err := onWait(); err != nil {
				return envelope, err
			}
		}
		select {
		case <-ctx.Done():
			return envelope, ctx.Err()
		case <-ticker.C:
		}
	}
}

func fetchTask(c *gin.Context, info *relaycommon.RelayInfo, taskID string) (*taskEnvelope, error) {
	resp, err := doJSON(c, info, http.MethodGet, taskURL(info, taskID), nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%s", SanitizeErrorMessage(extractErrorMessage(raw, resp.StatusCode)))
	}
	var envelope taskEnvelope
	if err := unmarshalJSON(raw, &envelope); err != nil {
		return nil, fmt.Errorf("invalid task status response")
	}
	return &envelope, nil
}

func doJSON(c *gin.Context, info *relaycommon.RelayInfo, method, url string, body []byte) (*http.Response, error) {
	var reader io.Reader
	if body != nil {
		reader = bytes.NewReader(body)
	}
	req, err := http.NewRequestWithContext(c.Request.Context(), method, url, reader)
	if err != nil {
		return nil, err
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	req.Header.Set("Authorization", "Bearer "+info.ApiKey)
	req.Header.Set("Accept", "application/json")
	return channel.DoRequest(c, req, info)
}

func taskURL(info *relaycommon.RelayInfo, taskID string) string {
	base := strings.TrimRight(info.ChannelBaseUrl, "/")
	if base == "" {
		base = "https://nova.miaojiang.ai"
	}
	if taskID == "" {
		return base + pathTasks
	}
	return base + pathTasks + "/" + taskID
}

func extractErrorMessage(raw []byte, status int) string {
	var payload map[string]any
	if err := unmarshalJSON(raw, &payload); err == nil {
		if errObj, ok := payload["error"].(map[string]any); ok {
			if message, ok := errObj["message"].(string); ok && message != "" {
				return message
			}
		}
		if message, ok := payload["message"].(string); ok && message != "" {
			return message
		}
	}
	return fmt.Sprintf("upstream request failed with status %d", status)
}

func syntheticJSONResponse(status int, body []byte) *http.Response {
	return &http.Response{
		StatusCode: status,
		Header:     http.Header{"Content-Type": []string{"application/json"}},
		Body:       io.NopCloser(bytes.NewReader(body)),
	}
}
