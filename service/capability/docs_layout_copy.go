/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
package capability

func localeText(zhTW, zhCN, en, es, fr, ru, ja, vi string) map[string]string {
	return map[string]string{
		"zh-TW": zhTW,
		"zh-CN": zhCN,
		"en":    en,
		"es":    es,
		"fr":    fr,
		"ru":    ru,
		"ja":    ja,
		"vi":    vi,
	}
}

func cleanedCapabilityDescription(publicID string) map[string]string {
	switch publicID {
	case "video-watermark-remove-audit":
		return localeText(
			"只重繪浮水印所在區域，盡量保留其餘畫面。",
			"只重绘浮水印所在区域，尽量保留其余画面。",
			"Redraws only the watermark region and keeps the rest of the frame.",
			"Redibuja solo la región de la marca de agua y conserva el resto del fotograma.",
			"Redessine uniquement la zone du filigrane et conserve le reste du cadre.",
			"Перерисовывает только область водяного знака и сохраняет остальной кадр.",
			"透かし領域だけを再描画し、残りの画面はできるだけ残します。",
			"Chỉ vẽ lại vùng watermark và giữ phần còn lại của khung hình.",
		)
	case "video-watermark-remove-vsr":
		return localeText(
			"以矩形遮罩去除固定位置的浮水印，例如角落標誌，價格較低。",
			"以矩形遮罩去除固定位置的浮水印，例如角落标志，价格较低。",
			"Removes fixed-position watermarks such as corner logos with a rectangle mask, at a lower price.",
			"Elimina marcas de agua fijas, como logotipos de esquina, con una máscara rectangular, a un precio menor.",
			"Retire les filigranes fixes, comme les logos d'angle, avec un masque rectangulaire, à un prix plus bas.",
			"Удаляет водяные знаки в фиксированной позиции, например угловые логотипы, прямоугольной маской по более низкой цене.",
			"矩形マスクで隅のロゴなど固定位置の透かしを除去します。価格は低めです。",
			"Xóa watermark cố định như logo góc bằng mặt nạ chữ nhật, với giá thấp hơn.",
		)
	default:
		return nil
	}
}

func videoURLDescription() map[string]string {
	return localeText(
		"來源影片的公網直鏈，需可直接下載。",
		"来源视频的公网直链，需可直接下载。",
		"Public direct URL of the source video; it must be directly downloadable.",
		"URL pública directa del vídeo de origen; debe poder descargarse directamente.",
		"URL publique directe de la vidéo source ; elle doit être téléchargeable directement.",
		"Публичная прямая ссылка на исходное видео; файл должен скачиваться напрямую.",
		"元動画の公開直リンク。直接ダウンロードできる必要があります。",
		"Liên kết công khai trực tiếp của video nguồn; phải tải xuống trực tiếp được.",
	)
}

func secondsDescription() map[string]string {
	return localeText(
		"預估影片秒數，只用於提交時計算預扣金額；不傳時按 5 秒預扣。最終按實際成片秒數結算。",
		"预估视频秒数，只用于提交时计算预扣金额；不传时按 5 秒预扣。最终按实际成片秒数结算。",
		"Estimated video seconds, used only to calculate the hold at submit. If omitted, 5 seconds are held. Settlement uses the actual output duration.",
		"Segundos estimados del vídeo, solo para calcular la retención al enviar. Si se omite, se retienen 5 segundos. La liquidación usa la duración real.",
		"Secondes vidéo estimées, uniquement pour calculer la retenue à l'envoi. Sans valeur, 5 secondes sont retenues. Le règlement suit la durée réelle.",
		"Оценка длительности в секундах нужна только для удержания при отправке. Без значения удерживаются 5 секунд. Итог считается по фактической длительности.",
		"見積もりの動画秒数。送信時の預かり計算にだけ使います。省略時は 5 秒を預かり、最終は実際の出力秒数で精算します。",
		"Số giây ước tính của video, chỉ dùng để tính khoản giữ khi gửi. Nếu bỏ trống thì giữ 5 giây. Quyết toán theo thời lượng thực.",
	)
}

func statusDescription() map[string]string {
	return localeText(
		"任務狀態：`queued`（排隊中）、`in_progress`（處理中）、`completed`（已完成）、`failed`（失敗）。",
		"任务状态：`queued`（排队中）、`in_progress`（处理中）、`completed`（已完成）、`failed`（失败）。",
		"Task status: `queued` (queued), `in_progress` (in progress), `completed` (completed), `failed` (failed).",
		"Estado de la tarea: `queued` (en cola), `in_progress` (en curso), `completed` (completada), `failed` (fallida).",
		"Statut de la tâche : `queued` (en file), `in_progress` (en cours), `completed` (terminée), `failed` (échouée).",
		"Статус задачи: `queued` (в очереди), `in_progress` (выполняется), `completed` (завершена), `failed` (ошибка).",
		"タスク状態：`queued`（待機）、`in_progress`（処理中）、`completed`（完了）、`failed`（失敗）。",
		"Trạng thái tác vụ: `queued` (đang chờ), `in_progress` (đang xử lý), `completed` (hoàn tất), `failed` (thất bại).",
	)
}

func urlDescription() map[string]string {
	return localeText(
		"完成後為相對路徑 `/v1/videos/{id}/content`。下載需帶金鑰。",
		"完成后为相对路径 `/v1/videos/{id}/content`。下载需带密钥。",
		"After completion, the relative path `/v1/videos/{id}/content`. Download requires the API key.",
		"Tras completar, la ruta relativa `/v1/videos/{id}/content`. La descarga requiere la clave.",
		"Après succès, le chemin relatif `/v1/videos/{id}/content`. Le téléchargement exige la clé.",
		"После завершения — относительный путь `/v1/videos/{id}/content`. Для скачивания нужен ключ.",
		"完了後は相対パス `/v1/videos/{id}/content`。ダウンロードにはキーが必要です。",
		"Sau khi xong là đường dẫn tương đối `/v1/videos/{id}/content`. Tải xuống cần khóa.",
	)
}

func promptDescription(publicID string) map[string]string {
	switch publicID {
	case "video-watermark-remove", "video-watermark-remove-vsr":
		return localeText(
			"其他處理選項，包含下列欄位。",
			"其他处理选项，包含下列字段。",
			"Other processing options, listed below.",
			"Otras opciones de proceso, enumeradas a continuación.",
			"Autres options de traitement, listées ci-dessous.",
			"Другие параметры обработки перечислены ниже.",
			"その他の処理オプション。以下の項目です。",
			"Các tùy chọn xử lý khác, liệt kê bên dưới.",
		)
	case "video-watermark-remove-audit":
		return localeText(
			"其他處理選項，包含下列欄位。指定要重繪的浮水印區域時，將區域座標放在 `prompt` 物件中。",
			"其他处理选项，包含下列字段。指定要重绘的浮水印区域时，将区域坐标放在 `prompt` 对象中。",
			"Other processing options, listed below. To mark the watermark region to redraw, put the region coordinates in the `prompt` object.",
			"Otras opciones de proceso, enumeradas a continuación. Para marcar la región a redibujar, ponga las coordenadas en el objeto `prompt`.",
			"Autres options de traitement, listées ci-dessous. Pour indiquer la zone à redessiner, placez les coordonnées dans l'objet `prompt`.",
			"Другие параметры обработки перечислены ниже. Чтобы указать область перерисовки, поместите координаты в объект `prompt`.",
			"その他の処理オプション。再描画する透かし領域を指定する場合は、座標を `prompt` オブジェクトに入れてください。",
			"Các tùy chọn xử lý khác, liệt kê bên dưới. Để đánh dấu vùng watermark cần vẽ lại, hãy đặt tọa độ vùng trong đối tượng `prompt`.",
		)
	case "video-upscale", "video-subtitle-render":
		return localeText(
			"其他處理選項，包含下列欄位。",
			"其他处理选项，包含下列字段。",
			"Other processing options, listed below.",
			"Otras opciones de proceso, enumeradas a continuación.",
			"Autres options de traitement, listées ci-dessous.",
			"Другие параметры обработки перечислены ниже.",
			"その他の処理オプション。以下の項目です。",
			"Các tùy chọn xử lý khác, liệt kê bên dưới.",
		)
	default:
		return nil
	}
}

func promptChildren(publicID string) []map[string]any {
	switch publicID {
	case "video-watermark-remove":
		return []map[string]any{
			childParam(publicID, "auto_segment", "boolean", false, localeText(
				"設為 `true` 時，長影片會自動切片處理，最長支援 3600 秒。",
				"设为 `true` 时，长视频会自动切片处理，最长支持 3600 秒。",
				"Set to `true` to split long videos automatically, up to 3600 seconds.",
				"Si es `true`, los vídeos largos se parten automáticamente, hasta 3600 segundos.",
				"À `true`, les longues vidéos sont découpées automatiquement, jusqu'à 3600 secondes.",
				"При `true` длинные ролики режутся автоматически, максимум 3600 секунд.",
				"`true` にすると長い動画を自動分割します。上限は 3600 秒です。",
				"Đặt `true` để tự cắt video dài, tối đa 3600 giây.",
			)),
			childParam(publicID, "segment_second", "number", false, localeText(
				"自動切片時每段的秒數，只在 `auto_segment=true` 時生效。",
				"自动切片时每段的秒数，只在 `auto_segment=true` 时生效。",
				"Seconds per slice when auto-splitting; only used when `auto_segment=true`.",
				"Segundos por tramo al partir automáticamente; solo aplica con `auto_segment=true`.",
				"Secondes par segment lors du découpage automatique ; uniquement si `auto_segment=true`.",
				"Длина фрагмента в секундах при автонарезке; только при `auto_segment=true`.",
				"自動分割時の各区間の秒数。`auto_segment=true` のときだけ使います。",
				"Số giây mỗi đoạn khi tự cắt; chỉ dùng khi `auto_segment=true`.",
			)),
			childParam(publicID, "use_mask", "boolean", false, localeText(
				"是否使用遮罩輔助去除浮水印。",
				"是否使用遮罩辅助去除浮水印。",
				"Whether to use a mask to help remove the watermark.",
				"Si se usa una máscara para ayudar a quitar la marca de agua.",
				"Indique s'il faut utiliser un masque pour aider à retirer le filigrane.",
				"Использовать ли маску для удаления водяного знака.",
				"透かし除去を補助するマスクを使うかどうか。",
				"Có dùng mặt nạ để hỗ trợ xóa watermark hay không.",
			)),
			childParam(publicID, "enable_frame_interpolation", "boolean", false, localeText(
				"設為 `true` 時啟用 2 倍補幀，輸出更流暢的畫面。",
				"设为 `true` 时启用 2 倍补帧，输出更流畅的画面。",
				"Set to `true` to enable 2x frame interpolation for smoother output.",
				"Si es `true`, activa la interpolación 2x para una salida más fluida.",
				"À `true`, active l'interpolation 2x pour une sortie plus fluide.",
				"При `true` включает 2-кратную интерполяцию кадров для более плавного результата.",
				"`true` にすると 2 倍補間を有効にし、より滑らかな映像になります。",
				"Đặt `true` để bật nội suy khung 2x cho đầu ra mượt hơn.",
			)),
			clientRequestIDChild(publicID),
		}
	case "video-watermark-remove-audit":
		return []map[string]any{clientRequestIDChild(publicID)}
	case "video-watermark-remove-vsr":
		region := func(field, zhTW, zhCN, en, es, fr, ru, ja, vi string) map[string]any {
			return childParam(publicID, field, "number", false, localeText(zhTW, zhCN, en, es, fr, ru, ja, vi))
		}
		return []map[string]any{
			region("region_x",
				"矩形區域左上角 x，以畫面寬的比例表示，範圍 0–1。",
				"矩形区域左上角 x，以画面宽的比例表示，范围 0–1。",
				"Left x of the rectangle, as a fraction of frame width, from 0 to 1.",
				"X de la esquina superior izquierda, como fracción del ancho, de 0 a 1.",
				"X du coin supérieur gauche, en fraction de la largeur, de 0 à 1.",
				"X левого верхнего угла прямоугольника как доля ширины кадра, от 0 до 1.",
				"矩形左上の x。画面幅に対する比率で、範囲は 0〜1。",
				"Tọa độ x góc trên trái của hình chữ nhật, theo tỉ lệ chiều rộng khung, từ 0 đến 1.",
			),
			region("region_y",
				"矩形區域左上角 y，以畫面高的比例表示，範圍 0–1。",
				"矩形区域左上角 y，以画面高的比例表示，范围 0–1。",
				"Left y of the rectangle, as a fraction of frame height, from 0 to 1.",
				"Y de la esquina superior izquierda, como fracción de la altura, de 0 a 1.",
				"Y du coin supérieur gauche, en fraction de la hauteur, de 0 à 1.",
				"Y левого верхнего угла прямоугольника как доля высоты кадра, от 0 до 1.",
				"矩形左上の y。画面高さに対する比率で、範囲は 0〜1。",
				"Tọa độ y góc trên trái của hình chữ nhật, theo tỉ lệ chiều cao khung, từ 0 đến 1.",
			),
			region("region_width",
				"矩形區域寬度，以畫面寬的比例表示，範圍 0–1。",
				"矩形区域宽度，以画面宽的比例表示，范围 0–1。",
				"Width of the rectangle, as a fraction of frame width, from 0 to 1.",
				"Ancho del rectángulo, como fracción del ancho, de 0 a 1.",
				"Largeur du rectangle, en fraction de la largeur, de 0 à 1.",
				"Ширина прямоугольника как доля ширины кадра, от 0 до 1.",
				"矩形の幅。画面幅に対する比率で、範囲は 0〜1。",
				"Chiều rộng hình chữ nhật, theo tỉ lệ chiều rộng khung, từ 0 đến 1.",
			),
			region("region_height",
				"矩形區域高度，以畫面高的比例表示，範圍 0–1。",
				"矩形区域高度，以画面高的比例表示，范围 0–1。",
				"Height of the rectangle, as a fraction of frame height, from 0 to 1.",
				"Alto del rectángulo, como fracción de la altura, de 0 a 1.",
				"Hauteur du rectangle, en fraction de la hauteur, de 0 à 1.",
				"Высота прямоугольника как доля высоты кадра, от 0 до 1.",
				"矩形の高さ。画面高さに対する比率で、範囲は 0〜1。",
				"Chiều cao hình chữ nhật, theo tỉ lệ chiều cao khung, từ 0 đến 1.",
			),
			childParam(publicID, "detection", "string", false, localeText(
				"區域類型，矩形區域填 `rectangle`。",
				"区域类型，矩形区域填 `rectangle`。",
				"Region type; use `rectangle` for a rectangular region.",
				"Tipo de región; use `rectangle` para una región rectangular.",
				"Type de zone ; utilisez `rectangle` pour une zone rectangulaire.",
				"Тип области; для прямоугольника укажите `rectangle`.",
				"領域タイプ。矩形の場合は `rectangle`。",
				"Loại vùng; dùng `rectangle` cho vùng chữ nhật.",
			)),
			childParam(publicID, "method", "string", false, localeText(
				"修補方式，範例使用 `LaMa`。",
				"修补方式，示例使用 `LaMa`。",
				"Inpaint method; the example uses `LaMa`.",
				"Método de relleno; el ejemplo usa `LaMa`.",
				"Méthode de retouche ; l'exemple utilise `LaMa`.",
				"Способ восстановления; в примере используется `LaMa`.",
				"補修方法。例では `LaMa` を使います。",
				"Cách vá; ví dụ dùng `LaMa`.",
			)),
			clientRequestIDChild(publicID),
		}
	case "video-upscale":
		return []map[string]any{
			childParam(publicID, "video_format", "string", false, localeText(
				"輸出影片格式，例如 `video/h264-mp4` 或 `video/h265-mp4`。",
				"输出视频格式，例如 `video/h264-mp4` 或 `video/h265-mp4`。",
				"Output video format, for example `video/h264-mp4` or `video/h265-mp4`.",
				"Formato de vídeo de salida, por ejemplo `video/h264-mp4` o `video/h265-mp4`.",
				"Format vidéo de sortie, par exemple `video/h264-mp4` ou `video/h265-mp4`.",
				"Формат выходного видео, например `video/h264-mp4` или `video/h265-mp4`.",
				"出力動画の形式。例：`video/h264-mp4` または `video/h265-mp4`。",
				"Định dạng video đầu ra, ví dụ `video/h264-mp4` hoặc `video/h265-mp4`.",
			)),
			clientRequestIDChild(publicID),
		}
	case "video-subtitle-render":
		return []map[string]any{
			childParam(publicID, "cues", "array", true, localeText(
				"字幕條目陣列，每條含 `start_ms`、`end_ms`、`text`，時間單位毫秒，1–3000 條。",
				"字幕条目数组，每条含 `start_ms`、`end_ms`、`text`，时间单位毫秒，1–3000 条。",
				"Array of subtitle cues. Each cue has `start_ms`, `end_ms`, and `text`. Times are milliseconds. 1–3000 cues.",
				"Arreglo de subtítulos. Cada uno tiene `start_ms`, `end_ms` y `text`. Tiempos en milisegundos. 1–3000.",
				"Tableau de sous-titres. Chaque entrée a `start_ms`, `end_ms` et `text`. Temps en millisecondes. 1–3000.",
				"Массив реплик. У каждой есть `start_ms`, `end_ms` и `text`. Время в миллисекундах. 1–3000.",
				"字幕キューの配列。各項目は `start_ms`、`end_ms`、`text`。単位はミリ秒。1〜3000 件。",
				"Mảng phụ đề. Mỗi mục có `start_ms`, `end_ms`, `text`. Thời gian tính bằng mili giây. 1–3000 mục.",
			)),
			childParam(publicID, "style", "object", false, localeText(
				"字幕樣式，例如 `font_size`: `medium`、`font`: `sans`。",
				"字幕样式，例如 `font_size`: `medium`、`font`: `sans`。",
				"Subtitle style, for example `font_size`: `medium`, `font`: `sans`.",
				"Estilo de subtítulos, por ejemplo `font_size`: `medium`, `font`: `sans`.",
				"Style des sous-titres, par exemple `font_size` : `medium`, `font` : `sans`.",
				"Стиль субтитров, например `font_size`: `medium`, `font`: `sans`.",
				"字幕スタイル。例：`font_size`: `medium`、`font`: `sans`。",
				"Kiểu phụ đề, ví dụ `font_size`: `medium`, `font`: `sans`.",
			)),
			childParam(publicID, "cover", "object", false, localeText(
				"遮蓋原字幕的設定，例如 `mode`: `none`。",
				"遮盖原字幕的设置，例如 `mode`: `none`。",
				"Settings that cover the original subtitles, for example `mode`: `none`.",
				"Ajustes para cubrir los subtítulos originales, por ejemplo `mode`: `none`.",
				"Réglages pour masquer les sous-titres d'origine, par exemple `mode` : `none`.",
				"Настройки перекрытия исходных субтитров, например `mode`: `none`.",
				"元の字幕を覆う設定。例：`mode`: `none`。",
				"Cài đặt che phụ đề gốc, ví dụ `mode`: `none`.",
			)),
			clientRequestIDChild(publicID),
		}
	default:
		return nil
	}
}

func clientRequestIDChild(publicID string) map[string]any {
	return childParam(publicID, "client_request_id", "string", false, localeText(
		"你自訂的請求編號，方便對帳。它不會防止重複提交：用相同值再次提交，仍會建立新任務並扣費。",
		"你自定义的请求编号，方便对账。它不会防止重复提交：用相同值再次提交，仍会建立新任务并扣费。",
		"Your own request reference, useful for reconciliation. It does not prevent duplicates: submitting again with the same value still creates a new billed task.",
		"Su propia referencia de petición, útil para conciliar. No evita duplicados: reenviar el mismo valor crea otra tarea cobrada.",
		"Votre propre référence de requête, utile au rapprochement. Elle n'empêche pas les doublons : renvoyer la même valeur crée une nouvelle tâche facturée.",
		"Ваш собственный номер запроса для сверки. Он не предотвращает повтор: та же величина снова создаёт новую платную задачу.",
		"照合用の任意のリクエスト番号。重複送信は防ぎません。同じ値で再送すると新しいタスクが作られ課金されます。",
		"Mã yêu cầu tự đặt để đối soát. Nó không chống gửi trùng: gửi lại cùng giá trị vẫn tạo tác vụ mới và bị tính phí.",
	))
}

func childParam(publicID, name, typ string, required bool, desc map[string]string) map[string]any {
	return map[string]any{
		"id":               publicID + "-prompt-" + name,
		"name":             name,
		"type":             typ,
		"in":               "body",
		"required":         required,
		"description_i18n": desc,
	}
}
