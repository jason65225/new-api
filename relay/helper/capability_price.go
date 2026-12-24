package helper

import (
	"errors"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/QuantumNous/new-api/service/capability"
	hosttypes "github.com/QuantumNous/new-api/types"
	"github.com/gin-gonic/gin"
)

func capabilityPriceNotConfiguredError(c *gin.Context) error {
	return errors.New(i18n.T(c, i18n.MsgRelayCapabilityPriceNotConfigured))
}

func applyCapabilityPrice(c *gin.Context, info *relaycommon.RelayInfo, promptTokens int) (hosttypes.PriceData, bool, error) {
	if c == nil || info == nil {
		return hosttypes.PriceData{}, false, nil
	}
	publicID := common.GetContextKeyString(c, constant.ContextKeyCapabilityPublicID)
	if publicID == "" {
		return hosttypes.PriceData{}, false, nil
	}
	capabilityRow, err := model.GetEnabledCapabilityByPublicID(publicID)
	if err != nil {
		return hosttypes.PriceData{}, true, err
	}
	if capabilityRow == nil {
		return hosttypes.PriceData{}, false, nil
	}

	groupRatioInfo := HandleGroupRatio(c, info)
	usage := capability.ReadBillingUsage(c)
	usage.PromptTokens = promptTokens
	snapshot := capability.SnapshotFromCapability(capabilityRow, groupRatioInfo.GroupRatio, usage)
	quota, clamp, err := capability.ChargeQuota(snapshot, usage)
	if err != nil {
		if errors.Is(err, capability.ErrPriceNotConfigured) {
			return hosttypes.PriceData{}, true, capabilityPriceNotConfiguredError(c)
		}
		return hosttypes.PriceData{}, true, err
	}
	if clamp != nil {
		info.QuotaClamp = clamp
	}

	usd, usdErr := capability.ChargeUSD(snapshot, usage)
	if usdErr != nil {
		return hosttypes.PriceData{}, true, usdErr
	}
	priceData := hosttypes.PriceData{
		FreeModel:         capabilityRow.IsFree,
		ModelPrice:        usd,
		UsePrice:          capabilityRow.BillingMode == model.CapabilityBillingPerCall,
		Quota:             quota,
		QuotaToPreConsume: quota,
		GroupRatioInfo:    groupRatioInfo,
	}
	info.PriceData = priceData
	info.CapabilityBilling = snapshot
	relaycommon.ApplyCapabilityPublicID(c, info)
	return priceData, true, nil
}
