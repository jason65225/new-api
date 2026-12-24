package common

import (
	"os"
	"path/filepath"
	"strings"
)

// DataDir is the persistent directory used for uploaded files and other
// on-disk state that must survive process restarts and container rebuilds.
func DataDir() string {
	if dir := strings.TrimSpace(os.Getenv("DATA_DIR")); dir != "" {
		return dir
	}
	if sqlite := strings.TrimSpace(os.Getenv("SQLITE_PATH")); sqlite != "" {
		path := sqlite
		if cut, _, ok := strings.Cut(path, "?"); ok {
			path = cut
		}
		if filepath.IsAbs(path) {
			return filepath.Dir(path)
		}
	}
	if info, err := os.Stat("/data"); err == nil && info.IsDir() {
		return "/data"
	}
	return "."
}

func MediaDir() string {
	return filepath.Join(DataDir(), "media")
}
