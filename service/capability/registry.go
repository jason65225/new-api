package capability

import (
	"fmt"
	"sort"
	"sync"
)

const (
	ProtocolOpenAIStandard    = "openai_standard"
	ProtocolXingjianSyncTool  = "xingjian_sync_tool"
	ProtocolXingjianAsyncTask = "xingjian_async_task"
)

// Template is the catalog default for one protocol adapter.
type Template struct {
	Key              string `json:"key"`
	Name             string `json:"name"`
	EndpointPath     string `json:"endpoint_path"`
	HTTPMethod       string `json:"http_method"`
	IsAsync          bool   `json:"is_async"`
	DefaultDocSchema string `json:"default_doc_schema"`
}

// Adapter describes one reusable protocol template. Adding a protocol means
// adding an adapter file and registering it from that file's init.
type Adapter interface {
	Key() string
	Template() Template
}

var (
	registryMu sync.RWMutex
	registry   = map[string]Adapter{}
)

func Register(adapter Adapter) {
	if adapter == nil || adapter.Key() == "" {
		panic("capability: adapter key is required")
	}
	registryMu.Lock()
	defer registryMu.Unlock()
	if _, exists := registry[adapter.Key()]; exists {
		panic(fmt.Sprintf("capability: adapter %s already registered", adapter.Key()))
	}
	registry[adapter.Key()] = adapter
}

func Get(key string) (Adapter, bool) {
	registryMu.RLock()
	defer registryMu.RUnlock()
	adapter, ok := registry[key]
	return adapter, ok
}

func List() []Template {
	registryMu.RLock()
	defer registryMu.RUnlock()
	templates := make([]Template, 0, len(registry))
	for _, adapter := range registry {
		templates = append(templates, adapter.Template())
	}
	sort.Slice(templates, func(i, j int) bool {
		return templates[i].Key < templates[j].Key
	})
	return templates
}

func Known(key string) bool {
	_, ok := Get(key)
	return ok
}
