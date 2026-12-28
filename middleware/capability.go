package middleware

import (
	"mime"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	taskdto "github.com/QuantumNous/new-api/dto"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/service/capability"
	"github.com/gin-gonic/gin"
)

// ResolveCapability maps a white-label public ID in the request model field to
// the upstream model used by existing channel, plugin, and adaptor routing.
func ResolveCapability() gin.HandlerFunc {
	return func(c *gin.Context) {
		if err := resolveCapabilityRequest(c); err != nil {
			common.SysError(common.LogText("capability resolve failed: %s", err.Error()))
		}
		c.Next()
	}
}

func resolveCapabilityRequest(c *gin.Context) error {
	if c == nil || c.Request == nil {
		return nil
	}
	modelName, err := readCapabilityRequestModel(c)
	if err != nil || modelName == "" {
		return err
	}
	resolved, ok := capability.Resolve(modelName)
	if !ok {
		return nil
	}
	common.SetContextKey(c, constant.ContextKeyCapabilityPublicID, resolved.PublicID)
	common.SetContextKey(c, constant.ContextKeyCapabilityUpstreamModel, resolved.UpstreamModel)
	if resolved.ChannelID > 0 {
		service.GetChannelConstraints(c).AddPin(taskdto.ChannelPin{
			ChannelId: resolved.ChannelID,
			Source:    taskdto.PinSourceCapability,
			Rank:      taskdto.PinRankCapability,
			RetryMode: taskdto.PinRetrySameChannel,
		})
	}
	return rewriteCapabilityRequestModel(c, resolved.UpstreamModel)
}

func readCapabilityRequestModel(c *gin.Context) (string, error) {
	mediaType, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err == nil && (mediaType == "application/json" || strings.HasSuffix(mediaType, "+json")) {
		req, jsonErr := getModelFromJSONBody(c)
		if jsonErr != nil {
			return "", jsonErr
		}
		if req != nil {
			return req.Model, nil
		}
	}
	if c.Request.Method == "GET" {
		return "", nil
	}
	req, formErr := getModelFromRequest(c)
	if formErr != nil {
		return "", nil
	}
	if req == nil {
		return "", nil
	}
	return req.Model, nil
}

func rewriteCapabilityRequestModel(c *gin.Context, upstream string) error {
	mediaType, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil {
		return nil
	}
	if mediaType == "application/json" || strings.HasSuffix(mediaType, "+json") {
		return rewriteTaskPluginJSONModel(c, upstream)
	}
	return nil
}
