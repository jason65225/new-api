package capability

import "testing"

func TestSourceResolutionTierTakesHigher(t *testing.T) {
	cfg := sourceResolutionConfig{
		Enabled:   true,
		Tiers:     append([]sourceTierRule(nil), defaultSourceTiers...),
		AreaTiers: append([]sourceAreaTierRule(nil), defaultSourceAreaTiers...),
	}
	cases := []struct {
		w, h int
		want string
		ok   bool
	}{
		{854, 480, "480p", true},
		{1280, 720, "720p", true},
		{1920, 1080, "1080p", true},
		{2560, 1440, "1440p", true},
		{2560, 1080, "1440p", true}, // short side 1080p, area 2,764,800 -> 1440p
		{1920, 800, "1080p", true},  // short side 1080p, area 1,536,000 -> 1080p
		{1080, 1920, "1080p", true}, // portrait 1080p
		{1280, 960, "1080p", true},  // short side 1080p, area 1,228,800 -> 1080p
		{720, 1280, "720p", true},
		{3840, 2160, "", false}, // short side and area both too large
		{4096, 1080, "", false}, // short side 1080 but area above 1440p
		{1441, 1441, "", false},
	}
	for _, tc := range cases {
		got, ok := SourceResolutionTier(cfg, tc.w, tc.h)
		if ok != tc.ok || got != tc.want {
			t.Errorf("%dx%d: got %q ok=%v, want %q ok=%v", tc.w, tc.h, got, ok, tc.want, tc.ok)
		}
	}
}
