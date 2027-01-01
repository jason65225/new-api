package publicapi

import (
	"fmt"
	"strconv"
	"strings"
)

type catalog map[string]string

var messages = map[string]catalog{
	LangEN: {
		"invalid_api_key":          "Invalid API key",
		"insufficient_balance":     "Insufficient balance",
		"key_limit_exceeded":       "This request requires a %s hold but this key has %s remaining",
		"key_limit_exceeded_plain": "This key does not have enough remaining limit for this request",
		"capability_not_found":     "Capability not found",
		"capability_not_allowed":   "This API key is not allowed to use this capability",
		"task_not_found":           "Task not found",
		"invalid_request_error":     "Invalid request",
		"upstream_request_rejected": "Request rejected. Please check the video URL or parameters.",
		"missing_parameter":        "Missing required parameter: %s",
		"service_unavailable":      "The service is temporarily unavailable",
		"image_fetch_failed":       "The image could not be fetched",
		"moderation_failed":        "Moderation failed",
		"rate_limit_exceeded":      "Rate limit exceeded",
		"moderation_passed":        "Content passed moderation",
		"moderation_flagged":       "Content was flagged",
	},
	LangZhTW: {
		"invalid_api_key":          "API 金鑰無效",
		"insufficient_balance":     "餘額不足",
		"key_limit_exceeded":       "此請求需要預扣 %s，但此金鑰僅剩 %s",
		"key_limit_exceeded_plain": "此金鑰的剩餘額度不足，無法完成本次請求",
		"capability_not_found":     "找不到此能力",
		"capability_not_allowed":   "此 API 金鑰無權使用此能力",
		"task_not_found":           "找不到此任務",
		"invalid_request_error":     "請求無效",
		"upstream_request_rejected": "請求被拒絕，請檢查影片連結或參數。",
		"missing_parameter":        "缺少必要參數：%s",
		"service_unavailable":      "服務暫時無法使用",
		"image_fetch_failed":       "無法取得圖片",
		"moderation_failed":        "審核失敗",
		"rate_limit_exceeded":      "已超過速率限制",
		"moderation_passed":        "內容已通過審核",
		"moderation_flagged":       "內容已被標記",
	},
	LangJA: {
		"invalid_api_key":          "APIキーが無効です",
		"insufficient_balance":     "残高が不足しています",
		"key_limit_exceeded":       "このリクエストには %s の確保が必要ですが、このキーの残りは %s です",
		"key_limit_exceeded_plain": "このキーの残り上限が不足しているため、リクエストを完了できません",
		"capability_not_found":     "機能が見つかりません",
		"capability_not_allowed":   "このAPIキーではこの機能を利用できません",
		"task_not_found":           "タスクが見つかりません",
		"invalid_request_error":     "リクエストが無効です",
		"upstream_request_rejected": "リクエストが拒否されました。動画URLまたはパラメータをご確認ください。",
		"missing_parameter":        "必須パラメータがありません: %s",
		"service_unavailable":      "サービスは一時的に利用できません",
		"image_fetch_failed":       "画像を取得できませんでした",
		"moderation_failed":        "モデレーションに失敗しました",
		"rate_limit_exceeded":      "レート制限を超えました",
		"moderation_passed":        "コンテンツはモデレーションを通過しました",
		"moderation_flagged":       "コンテンツがフラグ付けされました",
	},
	LangFR: {
		"invalid_api_key":          "Clé API invalide",
		"insufficient_balance":     "Solde insuffisant",
		"key_limit_exceeded":       "Cette requête nécessite une retenue de %s, mais cette clé n'a plus que %s",
		"key_limit_exceeded_plain": "La limite restante de cette clé est insuffisante pour cette requête",
		"capability_not_found":     "Capacité introuvable",
		"capability_not_allowed":   "Cette clé API n'est pas autorisée à utiliser cette capacité",
		"task_not_found":           "Tâche introuvable",
		"invalid_request_error":     "Requête invalide",
		"upstream_request_rejected": "Requête refusée. Veuillez vérifier l'URL de la vidéo ou les paramètres.",
		"missing_parameter":        "Paramètre obligatoire manquant : %s",
		"service_unavailable":      "Le service est temporairement indisponible",
		"image_fetch_failed":       "L'image n'a pas pu être récupérée",
		"moderation_failed":        "La modération a échoué",
		"rate_limit_exceeded":      "Limite de débit dépassée",
		"moderation_passed":        "Le contenu a passé la modération",
		"moderation_flagged":       "Le contenu a été signalé",
	},
	LangRU: {
		"invalid_api_key":          "Недействительный API-ключ",
		"insufficient_balance":     "Недостаточно средств",
		"key_limit_exceeded":       "Для этого запроса нужно удержать %s, но на ключе осталось %s",
		"key_limit_exceeded_plain": "Оставшегося лимита ключа недостаточно для этого запроса",
		"capability_not_found":     "Возможность не найдена",
		"capability_not_allowed":   "Этот API-ключ не может использовать эту возможность",
		"task_not_found":           "Задача не найдена",
		"invalid_request_error":     "Некорректный запрос",
		"upstream_request_rejected": "Запрос отклонён. Проверьте URL видео или параметры.",
		"missing_parameter":        "Отсутствует обязательный параметр: %s",
		"service_unavailable":      "Сервис временно недоступен",
		"image_fetch_failed":       "Не удалось получить изображение",
		"moderation_failed":        "Модерация не удалась",
		"rate_limit_exceeded":      "Превышен лимит запросов",
		"moderation_passed":        "Содержимое прошло модерацию",
		"moderation_flagged":       "Содержимое отмечено",
	},
	LangVI: {
		"invalid_api_key":          "API key không hợp lệ",
		"insufficient_balance":     "Số dư không đủ",
		"key_limit_exceeded":       "Yêu cầu này cần giữ %s nhưng key này chỉ còn %s",
		"key_limit_exceeded_plain": "Hạn mức còn lại của key này không đủ cho yêu cầu",
		"capability_not_found":     "Không tìm thấy capability",
		"capability_not_allowed":   "API key này không được dùng capability này",
		"task_not_found":           "Không tìm thấy tác vụ",
		"invalid_request_error":     "Yêu cầu không hợp lệ",
		"upstream_request_rejected": "Yêu cầu bị từ chối. Vui lòng kiểm tra URL video hoặc tham số.",
		"missing_parameter":        "Thiếu tham số bắt buộc: %s",
		"service_unavailable":      "Dịch vụ tạm thời không khả dụng",
		"image_fetch_failed":       "Không thể tải ảnh",
		"moderation_failed":        "Kiểm duyệt thất bại",
		"rate_limit_exceeded":      "Đã vượt giới hạn tốc độ",
		"moderation_passed":        "Nội dung đã qua kiểm duyệt",
		"moderation_flagged":       "Nội dung bị gắn cờ",
	},
	LangES: {
		"invalid_api_key":          "Clave de API no válida",
		"insufficient_balance":     "Saldo insuficiente",
		"key_limit_exceeded":       "Esta solicitud requiere una retención de %s, pero esta clave solo tiene %s restantes",
		"key_limit_exceeded_plain": "El límite restante de esta clave no alcanza para esta solicitud",
		"capability_not_found":     "Capacidad no encontrada",
		"capability_not_allowed":   "Esta clave de API no puede usar esta capacidad",
		"task_not_found":           "Tarea no encontrada",
		"invalid_request_error":     "Solicitud no válida",
		"upstream_request_rejected": "Solicitud rechazada. Compruebe la URL del vídeo o los parámetros.",
		"missing_parameter":        "Falta el parámetro obligatorio: %s",
		"service_unavailable":      "El servicio no está disponible temporalmente",
		"image_fetch_failed":       "No se pudo obtener la imagen",
		"moderation_failed":        "La moderación falló",
		"rate_limit_exceeded":      "Se superó el límite de solicitudes",
		"moderation_passed":        "El contenido pasó la moderación",
		"moderation_flagged":       "El contenido fue marcado",
	},
}

func Message(lang, key string, args ...any) string {
	text := lookup(lang, key)
	if len(args) == 0 || !strings.Contains(text, "%") {
		return text
	}
	return fmt.Sprintf(text, args...)
}

func lookup(lang, key string) string {
	if catalog, ok := messages[lang]; ok {
		if text := catalog[key]; text != "" {
			return text
		}
	}
	if text := messages[LangEN][key]; text != "" {
		return text
	}
	return messages[LangEN]["invalid_request_error"]
}

// FormatUSD formats a dollar amount with a leading $ and up to 4 decimals.
func FormatUSD(amount float64) string {
	text := strconv.FormatFloat(amount, 'f', 4, 64)
	text = strings.TrimRight(text, "0")
	text = strings.TrimRight(text, ".")
	if text == "" || text == "-" {
		text = "0"
	}
	return "$" + text
}

func QuotaUSD(quota int, quotaPerUnit float64) float64 {
	if quotaPerUnit <= 0 {
		return 0
	}
	return float64(quota) / quotaPerUnit
}
