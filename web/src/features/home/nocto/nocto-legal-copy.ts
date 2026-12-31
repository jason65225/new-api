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
import { noctoLocaleFromLanguage, type NoctoLocaleId } from './nocto-copy'

export type LegalSection = {
  id: string
  title: string
  body: string
}

export type LegalDocCopy = {
  title: string
  summary: string
  sections: LegalSection[]
}

const TERMS: Record<NoctoLocaleId, LegalDocCopy> = {
  'zh-Hant': {
    title: '服務條款',
    summary:
      'Nocto 提供面向企業與開發者的 AI API 閘道服務。使用本服務即表示你同意依公開文件呼叫能力，並對金鑰、請求內容與結算負責。',
    sections: [
      {
        id: 'service',
        title: '服務範圍',
        body: 'Nocto 提供統一 API、能力目錄、文件與按量計費。我們可調整能力、價格與配額，並在文件或控制台公布變更。',
      },
      {
        id: 'account',
        title: '帳戶與金鑰',
        body: '你必須妥善保管 API 金鑰。經由你的金鑰發出的請求視為你的行為。發現外洩時應立即停用金鑰並通知我們。',
      },
      {
        id: 'usage',
        title: '可接受使用',
        body: '不得利用本服務從事違法、侵害他人權利、繞過安全控制或干擾平台穩定的行為。我們可暫停違規帳戶。 禁止上傳或處理涉及未成年人的內容及 NSFW（色情露骨）內容；違反者，我們可暫停或終止其帳戶。',
      },
      {
        id: 'billing',
        title: '計費與結算',
        body: '費用依公開單價與實際成功用量結算。失敗任務不收費。未配置價格的能力在定價完成前不可作為已確認報價。',
      },
      {
        id: 'liability',
        title: '責任限制',
        body: '在法律允許範圍內，Nocto 對間接損失、資料遺失或業務中斷不承擔責任。服務按現況提供。',
      },
    ],
  },
  'zh-Hans': {
    title: '服务条款',
    summary:
      'Nocto 提供面向企业与开发者的 AI API 网关服务。使用本服务即表示你同意按公开文档调用能力，并对密钥、请求内容与结算负责。',
    sections: [
      {
        id: 'service',
        title: '服务范围',
        body: 'Nocto 提供统一 API、能力目录、文档与按量计费。我们可调整能力、价格与配额，并在文档或控制台公布变更。',
      },
      {
        id: 'account',
        title: '账户与密钥',
        body: '你必须妥善保管 API 密钥。经由你的密钥发出的请求视为你的行为。发现泄露时应立即停用密钥并通知我们。',
      },
      {
        id: 'usage',
        title: '可接受使用',
        body: '不得利用本服务从事违法、侵害他人权利、绕过安全控制或干扰平台稳定的行为。我们可暂停违规账户。 禁止上传或处理涉及未成年人的内容及 NSFW（色情露骨）内容；违反者，我们可暂停或终止其账户。',
      },
      {
        id: 'billing',
        title: '计费与结算',
        body: '费用按公开单价与实际成功用量结算。失败任务不收费。未配置价格的能力在定价完成前不可作为已确认报价。',
      },
      {
        id: 'liability',
        title: '责任限制',
        body: '在法律允许范围内，Nocto 对间接损失、数据丢失或业务中断不承担责任。服务按现状提供。',
      },
    ],
  },
  en: {
    title: 'Terms of Service',
    summary:
      'Nocto provides an AI API gateway for businesses and developers. By using the service you agree to call capabilities as documented and to remain responsible for keys, request content, and settlement.',
    sections: [
      {
        id: 'service',
        title: 'Service scope',
        body: 'Nocto provides a unified API, capability catalog, documentation, and usage-based billing. We may change capabilities, prices, and quotas and will publish those changes in the docs or console.',
      },
      {
        id: 'account',
        title: 'Accounts and keys',
        body: 'You must keep API keys confidential. Requests made with your key are treated as your actions. Disable a leaked key immediately and notify us.',
      },
      {
        id: 'usage',
        title: 'Acceptable use',
        body: 'You may not use the service for unlawful activity, to infringe others’ rights, to bypass security controls, or to disrupt platform stability. We may suspend violating accounts. Uploading or processing content involving minors, or NSFW (sexually explicit) content, is prohibited. Accounts that violate this rule may be suspended or terminated.',
      },
      {
        id: 'billing',
        title: 'Billing and settlement',
        body: 'Charges follow published unit prices and successful usage. Failed tasks are not billed. Capabilities without a configured price are not a confirmed quote until pricing is published.',
      },
      {
        id: 'liability',
        title: 'Limitation of liability',
        body: 'To the extent permitted by law, Nocto is not liable for indirect loss, data loss, or business interruption. The service is provided as is.',
      },
    ],
  },
  fr: {
    title: 'Conditions d’utilisation',
    summary:
      'Nocto fournit une passerelle API d’IA pour les entreprises et les développeurs. En utilisant le service, vous acceptez d’appeler les capacités selon la documentation et de rester responsable des clés, du contenu des requêtes et du règlement.',
    sections: [
      {
        id: 'service',
        title: 'Périmètre du service',
        body: 'Nocto fournit une API unifiée, un catalogue de capacités, une documentation et une facturation à l’usage. Nous pouvons modifier les capacités, les prix et les quotas, puis publier ces changements.',
      },
      {
        id: 'account',
        title: 'Comptes et clés',
        body: 'Vous devez garder les clés API confidentielles. Les requêtes faites avec votre clé sont considérées comme vos actions. Désactivez immédiatement une clé compromise.',
      },
      {
        id: 'usage',
        title: 'Usage acceptable',
        body: 'Vous ne pouvez pas utiliser le service pour une activité illégale, porter atteinte aux droits d’autrui, contourner les contrôles de sécurité ou perturber la plateforme. Il est interdit de téléverser ou de traiter des contenus impliquant des mineurs ou des contenus NSFW (sexuellement explicites). Les comptes en infraction peuvent être suspendus ou résiliés.',
      },
      {
        id: 'billing',
        title: 'Facturation',
        body: 'Les frais suivent les prix unitaires publiés et l’usage réussi. Les tâches en échec ne sont pas facturées.',
      },
      {
        id: 'liability',
        title: 'Limitation de responsabilité',
        body: 'Dans la mesure permise par la loi, Nocto n’est pas responsable des pertes indirectes, de la perte de données ou de l’interruption d’activité.',
      },
    ],
  },
  ru: {
    title: 'Условия использования',
    summary:
      'Nocto предоставляет AI API-шлюз для компаний и разработчиков. Используя сервис, вы соглашаетесь вызывать возможности по документации и отвечаете за ключи, содержимое запросов и расчёты.',
    sections: [
      {
        id: 'service',
        title: 'Объём сервиса',
        body: 'Nocto предоставляет единый API, каталог возможностей, документацию и оплату по факту использования. Мы можем изменять возможности, цены и квоты и публикуем эти изменения.',
      },
      {
        id: 'account',
        title: 'Аккаунты и ключи',
        body: 'Вы обязаны хранить API-ключи в тайне. Запросы с вашим ключом считаются вашими действиями. При утечке сразу отключите ключ.',
      },
      {
        id: 'usage',
        title: 'Допустимое использование',
        body: 'Запрещено использовать сервис для незаконной деятельности, нарушения прав третьих лиц, обхода защиты или нарушения стабильности платформы. Запрещено загружать или обрабатывать материалы с участием несовершеннолетних, а также NSFW-контент (откровенного сексуального характера). При нарушении аккаунт может быть приостановлен или закрыт.',
      },
      {
        id: 'billing',
        title: 'Тарификация',
        body: 'Списания следуют опубликованным ценам и успешному использованию. Неуспешные задачи не тарифицируются.',
      },
      {
        id: 'liability',
        title: 'Ограничение ответственности',
        body: 'В пределах, допустимых законом, Nocto не отвечает за косвенные убытки, потерю данных или простой бизнеса.',
      },
    ],
  },
  ja: {
    title: '利用規約',
    summary:
      'Nocto は企業と開発者向けの AI API ゲートウェイです。本サービスを利用することで、公開ドキュメントに従って機能を呼び出し、キー、リクエスト内容、精算について責任を負うことに同意したものとします。',
    sections: [
      {
        id: 'service',
        title: 'サービス範囲',
        body: 'Nocto は統合 API、機能カタログ、ドキュメント、従量課金を提供します。機能、価格、クォータは変更される場合があり、ドキュメントまたはコンソールで告知します。',
      },
      {
        id: 'account',
        title: 'アカウントとキー',
        body: 'API キーは厳重に管理してください。あなたのキーによるリクエストはあなたの行為とみなします。漏えい時は直ちにキーを無効化してください。',
      },
      {
        id: 'usage',
        title: '許容される利用',
        body: '違法行為、他者の権利侵害、セキュリティ制御の回避、プラットフォームの妨害に本サービスを使ってはなりません。 未成年者に関わるコンテンツおよび NSFW（性的に露骨な）コンテンツのアップロードまたは処理は禁止します。違反した場合、アカウントを停止または終了することがあります。',
      },
      {
        id: 'billing',
        title: '課金と精算',
        body: '料金は公開単価と成功した利用量に基づきます。失敗したタスクは課金されません。',
      },
      {
        id: 'liability',
        title: '責任の制限',
        body: '法令で認められる範囲で、Nocto は間接損害、データ損失、事業中断について責任を負いません。',
      },
    ],
  },
  vi: {
    title: 'Điều khoản dịch vụ',
    summary:
      'Nocto cung cấp cổng API AI cho doanh nghiệp và nhà phát triển. Khi dùng dịch vụ, bạn đồng ý gọi năng lực theo tài liệu và chịu trách nhiệm về key, nội dung yêu cầu và quyết toán.',
    sections: [
      {
        id: 'service',
        title: 'Phạm vi dịch vụ',
        body: 'Nocto cung cấp API thống nhất, danh mục năng lực, tài liệu và tính phí theo mức dùng. Chúng tôi có thể thay đổi năng lực, giá và hạn mức rồi công bố thay đổi đó.',
      },
      {
        id: 'account',
        title: 'Tài khoản và key',
        body: 'Bạn phải giữ bí mật API key. Yêu cầu gửi bằng key của bạn được xem là hành động của bạn. Khi lộ key, hãy vô hiệu hóa ngay.',
      },
      {
        id: 'usage',
        title: 'Sử dụng được chấp nhận',
        body: 'Không được dùng dịch vụ cho hành vi trái pháp luật, xâm phạm quyền người khác, vượt kiểm soát bảo mật hoặc làm gián đoạn nền tảng. Cấm tải lên hoặc xử lý nội dung liên quan đến trẻ vị thành niên và nội dung NSFW (khiêu dâm lộ liễu). Tài khoản vi phạm có thể bị tạm ngưng hoặc chấm dứt.',
      },
      {
        id: 'billing',
        title: 'Tính phí và quyết toán',
        body: 'Phí theo đơn giá công bố và mức dùng thành công. Tác vụ thất bại không bị tính phí.',
      },
      {
        id: 'liability',
        title: 'Giới hạn trách nhiệm',
        body: 'Trong phạm vi pháp luật cho phép, Nocto không chịu trách nhiệm về tổn thất gián tiếp, mất dữ liệu hoặc gián đoạn kinh doanh.',
      },
    ],
  },
  es: {
    title: 'Términos del servicio',
    summary:
      'Nocto ofrece una pasarela de API de IA para empresas y desarrolladores. Al usar el servicio aceptas llamar a las capacidades según la documentación y responder por las claves, el contenido de las peticiones y la liquidación.',
    sections: [
      {
        id: 'service',
        title: 'Alcance del servicio',
        body: 'Nocto ofrece una API unificada, un catálogo de capacidades, documentación y facturación por uso. Podemos cambiar capacidades, precios y cuotas, y publicaremos esos cambios.',
      },
      {
        id: 'account',
        title: 'Cuentas y claves',
        body: 'Debes mantener las claves API en secreto. Las peticiones hechas con tu clave se consideran acciones tuyas. Si se filtra una clave, desactívala de inmediato.',
      },
      {
        id: 'usage',
        title: 'Uso aceptable',
        body: 'No puedes usar el servicio para actividades ilegales, vulnerar derechos de terceros, eludir controles de seguridad o alterar la estabilidad de la plataforma. Está prohibido subir o procesar contenido que involucre a menores y contenido NSFW (sexualmente explícito). Las cuentas que lo incumplan pueden ser suspendidas o canceladas.',
      },
      {
        id: 'billing',
        title: 'Facturación y liquidación',
        body: 'Los cargos siguen los precios unitarios publicados y el uso correcto. Las tareas fallidas no se cobran.',
      },
      {
        id: 'liability',
        title: 'Limitación de responsabilidad',
        body: 'En la medida permitida por la ley, Nocto no responde por pérdidas indirectas, pérdida de datos o interrupción del negocio.',
      },
    ],
  },
}

const PRIVACY: Record<NoctoLocaleId, LegalDocCopy> = {
  'zh-Hant': {
    title: '隱私政策',
    summary:
      'Nocto 承諾：API 請求內容不會用於訓練模型。客戶資料按帳戶隔離，僅用於完成你發起的呼叫、計費與安全運維。',
    sections: [
      {
        id: 'collect',
        title: '我們收集的資料',
        body: '我們收集帳戶資料、API 金鑰中繼資料、請求日誌、用量與結算紀錄，以及你主動提交的支援資訊。',
      },
      {
        id: 'use',
        title: '資料用途',
        body: '資料用於驗證請求、路由到上游能力、計算用量、防止濫用，以及提供客戶支援。',
      },
      {
        id: 'training',
        title: '零訓練承諾',
        body: '透過 Nocto API 傳送的提示、媒體與輸出不會被用於訓練 Nocto 或第三方模型。',
      },
      {
        id: 'isolation',
        title: '資料隔離',
        body: '不同客戶的請求、日誌與金鑰相互隔離。我們不會把一個客戶的內容提供給另一個客戶。',
      },
      {
        id: 'retain',
        title: '保存與刪除',
        body: '日誌與帳單紀錄按營運與法規需要保存。你可以聯絡我們申請查閱或刪除帳戶資料，法律要求保留的紀錄除外。',
      },
    ],
  },
  'zh-Hans': {
    title: '隐私政策',
    summary:
      'Nocto 承诺：API 请求内容不会用于训练模型。客户数据按账户隔离，仅用于完成你发起的调用、计费与安全运维。',
    sections: [
      {
        id: 'collect',
        title: '我们收集的数据',
        body: '我们收集账户资料、API 密钥元数据、请求日志、用量与结算记录，以及你主动提交的支持信息。',
      },
      {
        id: 'use',
        title: '数据用途',
        body: '数据用于验证请求、路由到上游能力、计算用量、防止滥用，以及提供客户支持。',
      },
      {
        id: 'training',
        title: '零训练承诺',
        body: '通过 Nocto API 发送的提示、媒体与输出不会被用于训练 Nocto 或第三方模型。',
      },
      {
        id: 'isolation',
        title: '数据隔离',
        body: '不同客户的请求、日志与密钥相互隔离。我们不会把一个客户的内容提供给另一个客户。',
      },
      {
        id: 'retain',
        title: '保存与删除',
        body: '日志与账单记录按运营与法规需要保存。你可以联系我们申请查阅或删除账户资料，法律要求保留的记录除外。',
      },
    ],
  },
  en: {
    title: 'Privacy Policy',
    summary:
      'Nocto commits that API request content is not used to train models. Customer data is isolated by account and used only to complete the calls you send, bill usage, and operate the service securely.',
    sections: [
      {
        id: 'collect',
        title: 'Data we collect',
        body: 'We collect account details, API key metadata, request logs, usage and settlement records, and support information you choose to send.',
      },
      {
        id: 'use',
        title: 'How we use data',
        body: 'We use data to authenticate requests, route them to upstream capabilities, meter usage, prevent abuse, and provide support.',
      },
      {
        id: 'training',
        title: 'No training commitment',
        body: 'Prompts, media, and outputs sent through the Nocto API are not used to train Nocto or third-party models.',
      },
      {
        id: 'isolation',
        title: 'Data isolation',
        body: 'Requests, logs, and keys are isolated between customers. We do not share one customer’s content with another customer.',
      },
      {
        id: 'retain',
        title: 'Retention and deletion',
        body: 'Logs and billing records are kept as needed for operations and law. You may ask us to access or delete account data, except records we must retain.',
      },
    ],
  },
  fr: {
    title: 'Politique de confidentialité',
    summary:
      'Nocto s’engage à ne pas utiliser le contenu des requêtes API pour entraîner des modèles. Les données clients sont isolées par compte et servent uniquement à traiter vos appels, facturer l’usage et exploiter le service.',
    sections: [
      {
        id: 'collect',
        title: 'Données collectées',
        body: 'Nous collectons les informations de compte, les métadonnées de clés API, les journaux de requêtes, l’usage et les enregistrements de facturation.',
      },
      {
        id: 'use',
        title: 'Utilisation des données',
        body: 'Les données servent à authentifier les requêtes, les router, mesurer l’usage, prévenir les abus et fournir le support.',
      },
      {
        id: 'training',
        title: 'Aucun entraînement',
        body: 'Les invites, médias et sorties envoyés via l’API Nocto ne sont pas utilisés pour entraîner des modèles.',
      },
      {
        id: 'isolation',
        title: 'Isolation des données',
        body: 'Les requêtes, journaux et clés sont isolés entre clients.',
      },
      {
        id: 'retain',
        title: 'Conservation',
        body: 'Les journaux et factures sont conservés selon les besoins d’exploitation et la loi. Vous pouvez demander l’accès ou la suppression, sauf obligation légale.',
      },
    ],
  },
  ru: {
    title: 'Политика конфиденциальности',
    summary:
      'Nocto обязуется не использовать содержимое API-запросов для обучения моделей. Данные клиентов изолированы по аккаунтам и нужны только для выполнения ваших вызовов, тарификации и безопасной работы сервиса.',
    sections: [
      {
        id: 'collect',
        title: 'Какие данные мы собираем',
        body: 'Мы собираем данные аккаунта, метаданные API-ключей, журналы запросов, записи использования и расчётов.',
      },
      {
        id: 'use',
        title: 'Как мы используем данные',
        body: 'Данные нужны для проверки запросов, маршрутизации, учёта использования, предотвращения злоупотреблений и поддержки.',
      },
      {
        id: 'training',
        title: 'Без обучения моделей',
        body: 'Промпты, медиа и ответы, переданные через API Nocto, не используются для обучения моделей.',
      },
      {
        id: 'isolation',
        title: 'Изоляция данных',
        body: 'Запросы, журналы и ключи изолированы между клиентами.',
      },
      {
        id: 'retain',
        title: 'Хранение и удаление',
        body: 'Журналы и счета хранятся столько, сколько нужно для работы и закона. Вы можете запросить доступ или удаление, кроме записей, которые мы обязаны хранить.',
      },
    ],
  },
  ja: {
    title: 'プライバシーポリシー',
    summary:
      'Nocto は、API リクエスト内容をモデル学習に使わないことを約束します。顧客データはアカウント単位で分離し、呼び出しの実行、課金、安全な運用にのみ使用します。',
    sections: [
      {
        id: 'collect',
        title: '収集するデータ',
        body: 'アカウント情報、API キーのメタデータ、リクエストログ、利用量と精算記録を収集します。',
      },
      {
        id: 'use',
        title: 'データの利用',
        body: 'データはリクエスト認証、ルーティング、利用量計測、不正利用防止、サポートに使います。',
      },
      {
        id: 'training',
        title: '学習に使わないこと',
        body: 'Nocto API 経由のプロンプト、メディア、出力はモデル学習に使いません。',
      },
      {
        id: 'isolation',
        title: 'データ分離',
        body: 'リクエスト、ログ、キーは顧客ごとに分離します。',
      },
      {
        id: 'retain',
        title: '保存と削除',
        body: 'ログと請求記録は運用と法令に必要な期間保存します。法令で保持が必要な記録を除き、開示や削除を請求できます。',
      },
    ],
  },
  vi: {
    title: 'Chính sách bảo mật',
    summary:
      'Nocto cam kết không dùng nội dung yêu cầu API để huấn luyện mô hình. Dữ liệu khách hàng được tách theo tài khoản và chỉ dùng để hoàn tất lời gọi bạn gửi, tính phí và vận hành an toàn.',
    sections: [
      {
        id: 'collect',
        title: 'Dữ liệu chúng tôi thu thập',
        body: 'Chúng tôi thu thập thông tin tài khoản, siêu dữ liệu API key, nhật ký yêu cầu, mức dùng và bản ghi quyết toán.',
      },
      {
        id: 'use',
        title: 'Cách dùng dữ liệu',
        body: 'Dữ liệu dùng để xác thực yêu cầu, định tuyến, đo mức dùng, ngăn lạm dụng và hỗ trợ khách hàng.',
      },
      {
        id: 'training',
        title: 'Không huấn luyện',
        body: 'Prompt, media và đầu ra gửi qua API Nocto không được dùng để huấn luyện mô hình.',
      },
      {
        id: 'isolation',
        title: 'Tách dữ liệu',
        body: 'Yêu cầu, nhật ký và key được tách giữa các khách hàng.',
      },
      {
        id: 'retain',
        title: 'Lưu trữ và xóa',
        body: 'Nhật ký và hóa đơn được lưu theo nhu cầu vận hành và pháp luật. Bạn có thể yêu cầu xem hoặc xóa, trừ bản ghi phải giữ theo luật.',
      },
    ],
  },
  es: {
    title: 'Política de privacidad',
    summary:
      'Nocto se compromete a no usar el contenido de las peticiones API para entrenar modelos. Los datos de clientes se aíslan por cuenta y solo se usan para completar tus llamadas, facturar el uso y operar el servicio con seguridad.',
    sections: [
      {
        id: 'collect',
        title: 'Datos que recopilamos',
        body: 'Recopilamos datos de cuenta, metadatos de claves API, registros de peticiones, uso y liquidación, e información de soporte que elijas enviar.',
      },
      {
        id: 'use',
        title: 'Cómo usamos los datos',
        body: 'Usamos los datos para autenticar peticiones, enrutarlas, medir el uso, prevenir abusos y prestar soporte.',
      },
      {
        id: 'training',
        title: 'Sin entrenamiento',
        body: 'Los prompts, medios y salidas enviados por la API de Nocto no se usan para entrenar modelos de Nocto ni de terceros.',
      },
      {
        id: 'isolation',
        title: 'Aislamiento de datos',
        body: 'Las peticiones, registros y claves se aíslan entre clientes. No compartimos el contenido de un cliente con otro.',
      },
      {
        id: 'retain',
        title: 'Conservación y borrado',
        body: 'Los registros y la facturación se conservan según operación y ley. Puedes pedir acceso o borrado, salvo los registros que debamos retener.',
      },
    ],
  },
}

export function legalDocCopy(
  kind: 'terms' | 'privacy',
  language?: string | null
): LegalDocCopy {
  const locale = noctoLocaleFromLanguage(language)
  return kind === 'terms' ? TERMS[locale] : PRIVACY[locale]
}
