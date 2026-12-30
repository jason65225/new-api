package controller

import (
	"strings"

	"github.com/QuantumNous/new-api/model"
)

func sanitizePublicPricing(pricing []model.Pricing) []model.Pricing {
	mapping := capabilityPublicIDByUpstream()
	out := make([]model.Pricing, 0, len(pricing))
	seen := map[string]struct{}{}
	for _, item := range pricing {
		name := strings.TrimSpace(item.ModelName)
		if publicID, ok := mapping[name]; ok {
			item.ModelName = publicID
		} else if isInternalUpstreamID(name) {
			continue
		}
		if isInternalUpstreamID(item.ModelName) {
			continue
		}
		if _, exists := seen[item.ModelName]; exists {
			continue
		}
		seen[item.ModelName] = struct{}{}
		out = append(out, item)
	}
	return out
}

func capabilityPublicIDByUpstream() map[string]string {
	mapping := map[string]string{}
	items, err := model.ListEnabledCapabilities()
	if err != nil {
		return mapping
	}
	for _, item := range items {
		upstream := strings.TrimSpace(item.UpstreamModel)
		publicID := strings.TrimSpace(item.PublicID)
		if upstream == "" || publicID == "" {
			continue
		}
		mapping[upstream] = publicID
	}
	return mapping
}

func isInternalUpstreamID(name string) bool {
	lower := strings.ToLower(strings.TrimSpace(name))
	if lower == "" {
		return false
	}
	return strings.Contains(lower, "xj/") ||
		strings.Contains(lower, "xingjian") ||
		strings.Contains(lower, "miaojiang")
}
