package xingjian

import "github.com/QuantumNous/new-api/common"

func marshalJSON(v any) ([]byte, error) {
	return common.Marshal(v)
}

func unmarshalJSON(data []byte, v any) error {
	return common.Unmarshal(data, v)
}
