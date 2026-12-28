package common

import (
	rootcommon "github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/gin-gonic/gin"
)

// ApplyCapabilityPublicID restores the caller-facing public ID after routing
// and pricing have used the upstream model name.
func ApplyCapabilityPublicID(c *gin.Context, info *RelayInfo) {
	if c == nil || info == nil {
		return
	}
	publicID := rootcommon.GetContextKeyString(c, constant.ContextKeyCapabilityPublicID)
	if publicID == "" {
		return
	}
	if info.BillingModelName == "" {
		info.BillingModelName = info.OriginModelName
	}
	info.OriginModelName = publicID
}
