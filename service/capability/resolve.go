package capability

import (
	"strings"

	"github.com/QuantumNous/new-api/model"
)

// Resolution is the catalog mapping from a caller-facing public ID to the
// upstream model used for channel selection and dispatch.
type Resolution struct {
	PublicID      string
	UpstreamModel string
	ChannelID     int
	Capability    *model.Capability
}

func Resolve(modelName string) (Resolution, bool) {
	modelName = strings.TrimSpace(modelName)
	if modelName == "" {
		return Resolution{}, false
	}
	capability, err := model.GetEnabledCapabilityByPublicID(modelName)
	if err != nil || capability == nil {
		return Resolution{}, false
	}
	return Resolution{
		PublicID:      capability.PublicID,
		UpstreamModel: capability.UpstreamModel,
		ChannelID:     capability.ChannelID,
		Capability:    capability,
	}, true
}

func LocaleText(raw string, locale string) string {
	return model.CapabilityLocaleText(raw, locale)
}
