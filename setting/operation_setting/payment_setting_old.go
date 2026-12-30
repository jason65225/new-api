/**
此文件为旧版支付设置文件，如需增加新的参数、变量等，请在 payment_setting.go 中添加
This file is the old version of the payment settings file. If you need to add new parameters, variables, etc., please add them in payment_setting.go
*/

package operation_setting

import (
	"slices"
	"strings"

	"github.com/QuantumNous/new-api/common"
)

var PayAddress = ""
var CustomCallbackAddress = ""
var EpayId = ""
var EpayKey = ""
var Price = 7.3
var MinTopUp = 1
var USDExchangeRate = 7.3

var EpayUsdPayMethods = []string{}

var PayMethods = []map[string]string{
	{
		"name": "Alipay",
		"icon": "SiAlipay",
		"type": "alipay",
	},
	{
		"name": "WeChat Pay",
		"icon": "SiWechat",
		"type": "wxpay",
	},
	{
		"name":      "自定义1",
		"icon":      "LuCreditCard",
		"type":      "custom1",
		"min_topup": "50",
	},
}

func UpdatePayMethodsByJsonString(jsonString string) error {
	PayMethods = make([]map[string]string, 0)
	return common.Unmarshal([]byte(jsonString), &PayMethods)
}

func PayMethods2JsonString() string {
	jsonBytes, err := common.Marshal(PayMethods)
	if err != nil {
		return "[]"
	}
	return string(jsonBytes)
}

func ContainsPayMethod(method string) bool {
	for _, payMethod := range PayMethods {
		if payMethod["type"] == method {
			return true
		}
	}
	return false
}

func UpdateEpayUsdPayMethodsByJsonString(jsonString string) error {
	if strings.TrimSpace(jsonString) == "" {
		EpayUsdPayMethods = []string{}
		return nil
	}
	methods := make([]string, 0)
	if err := common.Unmarshal([]byte(jsonString), &methods); err != nil {
		return err
	}
	cleaned := make([]string, 0, len(methods))
	seen := make(map[string]struct{}, len(methods))
	for _, method := range methods {
		method = strings.TrimSpace(method)
		if method == "" {
			continue
		}
		if _, ok := seen[method]; ok {
			continue
		}
		seen[method] = struct{}{}
		cleaned = append(cleaned, method)
	}
	EpayUsdPayMethods = cleaned
	return nil
}

func EpayUsdPayMethods2JsonString() string {
	jsonBytes, err := common.Marshal(EpayUsdPayMethods)
	if err != nil {
		return "[]"
	}
	return string(jsonBytes)
}

func ContainsEpayUsdPayMethod(method string) bool {
	return slices.Contains(EpayUsdPayMethods, method)
}
