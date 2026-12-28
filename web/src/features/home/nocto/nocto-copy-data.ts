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
export type NoctoLocaleId =
  | 'zh-Hans'
  | 'zh-Hant'
  | 'en'
  | 'es'
  | 'fr'
  | 'ru'
  | 'ja'
  | 'vi'
type LocaleId = NoctoLocaleId
type L6 = Record<NoctoLocaleId, string>
type EndpointId = 'video' | 'moderation' | 'llm'
export type V19Id =
  | 'moderation'
  | 'watermark'
  | 'upscale'
  | 'subtitle'
  | 'voice'
  | 'llm'
type V19Text = { name: string; sum: string }

export interface SlideCopy {
  eyebrow: string
  title: string
  accent: string
  desc: string
}

export interface UiCopy {
  navCaps: string
  navDocs: string
  navPricing: string
  login: string
  start: string
  consoleCta: string
  heroPrimary: string
  heroSecondary: string
  auto: string
  paused: string
  advEyebrow: string
  advTitle: string
  advIntro: string
  capsTitle: string
  capsAccent: string
  capsIntro: string
  docsBtn: string
  browseAll: string
  apiEyebrow: string
  apiTitle: string
  apiIntro: string
  copy: string
  copied: string
  stepsEyebrow: string
  stepsTitle: string
  ctaTitle: string
  ctaDesc: string
  ctaBtn: string
  langNote: string
}

export interface V11Copy {
  b2Eyebrow: string
  b2Title: string
  b2Intro: string
  metrics: [string, string][]
  rows: { title: string; body: string }[]
  b3Title: string
  b3Accent: string
  b3Intro: string
  browseAll: string
  b4Eyebrow: string
  b4Title: string
  b4Intro: string
  devHi: { title: string; body: string }[]
  devStrip: string[]
  b5Eyebrow: string
  b5Title: string
  b5Intro: string
  b5Link: string
  steps: { title: string; detail: string }[]
  keyStatus: string
  telemetry: string
  ctaTitle: string
  ctaDesc: string
  ctaPrimary: string
  ctaSecondary: string
  footDesc: string
  footMeta: string
  footCols: { title: string; links: { label: string; href: string }[] }[]
  rights: string
}

export const NOCTO_LOCALES: { id: LocaleId; label: string }[] = [
  { id: 'zh-Hant', label: '繁體中文' },
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' },
  { id: 'fr', label: 'Français' },
  { id: 'ru', label: 'Русский' },
  { id: 'ja', label: '日本語' },
  { id: 'vi', label: 'Tiếng Việt' },
]

export const UI: Record<LocaleId, UiCopy> = {
  'zh-Hans': {
    navCaps: '产品能力',
    navDocs: 'API 文档',
    navPricing: '定价',
    login: '登录',
    start: '立即接入',
    consoleCta: '进入控制台',
    heroPrimary: '获取 API Key',
    heroSecondary: '查看接口文档',
    auto: '自动轮播',
    paused: '已暂停',
    advEyebrow: 'ENGINEERED FOR PRODUCTION',
    advTitle: '专为音视频 AI 与多模态工作流打造的统一网关',
    advIntro:
      '从接入形态、去水印效果到多模态审核与统一调度，Nocto 把生产环境真正需要的能力放在同一个网关里。',
    capsTitle: '核心能力',
    capsAccent: '精选',
    capsIntro: '看效果，再决定接入哪一项能力。',
    docsBtn: '接口文档',
    browseAll: '浏览全部能力 →',
    apiEyebrow: 'UNIFIED API',
    apiTitle: '统一接入体验',
    apiIntro: '同一套 Base URL、同一枚 Key，同步调用与异步任务共用一套写法。',
    copy: '复制',
    copied: '已复制',
    stepsEyebrow: 'QUICK START',
    stepsTitle: '三步快速上手',
    ctaTitle: '即刻接入 Nocto 灵枭',
    ctaDesc:
      '创建 API Key，把音视频处理、多模态审核与特色对话模型调用接到同一个网关。',
    ctaBtn: '立即接入',
    langNote:
      '支持繁體中文 · English · Español · Français · Русский · 日本語 · Tiếng Việt',
  },
  'zh-Hant': {
    navCaps: '產品能力',
    navDocs: 'API 文件',
    navPricing: '定價',
    login: '登入',
    start: '立即接入',
    consoleCta: '進入控制台',
    heroPrimary: '取得 API Key',
    heroSecondary: '查看接口文件',
    auto: '自動輪播',
    paused: '已暫停',
    advEyebrow: 'ENGINEERED FOR PRODUCTION',
    advTitle: '專為音視頻 AI 與多模態工作流打造的統一閘道',
    advIntro:
      '從接入形態、去浮水印效果到多模態審核與統一調度，Nocto 把生產環境真正需要的能力放在同一個閘道裡。',
    capsTitle: '核心能力',
    capsAccent: '精選',
    capsIntro: '先看效果，再決定接入哪一項能力。',
    docsBtn: '接口文件',
    browseAll: '瀏覽全部能力 →',
    apiEyebrow: 'UNIFIED API',
    apiTitle: '統一接入體驗',
    apiIntro: '同一套 Base URL、同一枚 Key，同步呼叫與非同步任務共用一套寫法。',
    copy: '複製',
    copied: '已複製',
    stepsEyebrow: 'QUICK START',
    stepsTitle: '三步快速上手',
    ctaTitle: '即刻接入 Nocto 靈梟',
    ctaDesc:
      '建立 API Key，把音視頻處理、多模態審核與特色對話模型呼叫接到同一個閘道。',
    ctaBtn: '立即接入',
    langNote:
      '支援繁體中文 · English · Español · Français · Русский · 日本語 · Tiếng Việt',
  },
  en: {
    navCaps: 'Capabilities',
    navDocs: 'API Docs',
    navPricing: 'Pricing',
    login: 'Log in',
    start: 'Get Started',
    consoleCta: 'Enter console',
    heroPrimary: 'Get API Key',
    heroSecondary: 'View API docs',
    auto: 'Auto',
    paused: 'Paused',
    advEyebrow: 'ENGINEERED FOR PRODUCTION',
    advTitle: 'One gateway built for audio, video and multimodal AI workflows',
    advIntro:
      'From access modes and watermark removal to multimodal moderation and unified routing, Nocto puts production needs behind one gateway.',
    capsTitle: 'Featured',
    capsAccent: 'capabilities',
    capsIntro: 'See the result first, then choose what to integrate.',
    docsBtn: 'API docs',
    browseAll: 'Browse all capabilities →',
    apiEyebrow: 'UNIFIED API',
    apiTitle: 'One integration experience',
    apiIntro:
      'One base URL and one key for both synchronous calls and asynchronous tasks.',
    copy: 'Copy',
    copied: 'Copied',
    stepsEyebrow: 'QUICK START',
    stepsTitle: 'Live in three steps',
    ctaTitle: 'Start building on Nocto',
    ctaDesc:
      'Create an API key and connect media processing, multimodal moderation and LLMs through one gateway.',
    ctaBtn: 'Get Started',
    langNote:
      'Available in 繁體中文 · English · Español · Français · Русский · 日本語 · Tiếng Việt',
  },
  fr: {
    navCaps: 'Capacités',
    navDocs: 'Docs API',
    navPricing: 'Tarifs',
    login: 'Connexion',
    start: 'Commencer',
    consoleCta: 'Ouvrir la console',
    heroPrimary: 'Obtenir une clé API',
    heroSecondary: 'Voir la documentation',
    auto: 'Auto',
    paused: 'En pause',
    advEyebrow: 'ENGINEERED FOR PRODUCTION',
    advTitle: 'Une passerelle unique pour l’IA audio, vidéo et multimodale',
    advIntro:
      'Des modes d’accès au retrait de filigrane, de la modération multimodale à l’orchestration unifiée, Nocto réunit ce dont la production a besoin.',
    capsTitle: 'Capacités',
    capsAccent: 'phares',
    capsIntro: 'Voyez le résultat, puis choisissez quoi intégrer.',
    docsBtn: 'Documentation',
    browseAll: 'Voir toutes les capacités →',
    apiEyebrow: 'UNIFIED API',
    apiTitle: 'Une intégration unifiée',
    apiIntro:
      'Une seule URL de base et une seule clé pour les appels synchrones et les tâches asynchrones.',
    copy: 'Copier',
    copied: 'Copié',
    stepsEyebrow: 'QUICK START',
    stepsTitle: 'Trois étapes pour démarrer',
    ctaTitle: 'Connectez-vous à Nocto',
    ctaDesc:
      'Créez une clé API et reliez traitement média, modération multimodale et LLM à une seule passerelle.',
    ctaBtn: 'Commencer',
    langNote:
      'Disponible en 繁體中文 · English · Español · Français · Русский · 日本語 · Tiếng Việt',
  },
  ru: {
    navCaps: 'Возможности',
    navDocs: 'Документация',
    navPricing: 'Тарифы',
    login: 'Войти',
    start: 'Начать',
    consoleCta: 'Открыть консоль',
    heroPrimary: 'Получить API Key',
    heroSecondary: 'Документация API',
    auto: 'Авто',
    paused: 'Пауза',
    advEyebrow: 'ENGINEERED FOR PRODUCTION',
    advTitle: 'Единый шлюз для аудио, видео и мультимодального ИИ',
    advIntro:
      'От способов подключения и удаления водяных знаков до мультимодальной модерации и единой маршрутизации — всё в одном шлюзе Nocto.',
    capsTitle: 'Ключевые',
    capsAccent: 'возможности',
    capsIntro: 'Сначала посмотрите результат, затем выберите, что подключить.',
    docsBtn: 'Документация',
    browseAll: 'Все возможности →',
    apiEyebrow: 'UNIFIED API',
    apiTitle: 'Единый способ подключения',
    apiIntro:
      'Один Base URL и один ключ для синхронных вызовов и асинхронных задач.',
    copy: 'Копировать',
    copied: 'Скопировано',
    stepsEyebrow: 'QUICK START',
    stepsTitle: 'Три шага до запуска',
    ctaTitle: 'Подключите Nocto',
    ctaDesc:
      'Создайте API-ключ и подключите обработку медиа, модерацию и LLM через один шлюз.',
    ctaBtn: 'Начать',
    langNote:
      'Языки: 繁體中文 · English · Español · Français · Русский · 日本語 · Tiếng Việt',
  },
  ja: {
    navCaps: '製品機能',
    navDocs: 'APIドキュメント',
    navPricing: '料金',
    login: 'ログイン',
    start: '今すぐ導入',
    consoleCta: 'コンソールへ',
    heroPrimary: 'APIキーを取得',
    heroSecondary: 'APIドキュメント',
    auto: '自動再生',
    paused: '一時停止中',
    advEyebrow: 'ENGINEERED FOR PRODUCTION',
    advTitle:
      '音声・動画AIとマルチモーダルワークフローのための統合ゲートウェイ',
    advIntro:
      '接続形態、ウォーターマーク除去、マルチモーダル審査、統合ルーティングまで、本番に必要な機能をひとつのゲートウェイに。',
    capsTitle: '主要機能',
    capsAccent: 'セレクション',
    capsIntro: 'まず結果を見て、導入する機能を選べます。',
    docsBtn: 'APIドキュメント',
    browseAll: 'すべての機能を見る →',
    apiEyebrow: 'UNIFIED API',
    apiTitle: '統一された接続体験',
    apiIntro:
      '同じ Base URL と同じキーで、同期呼び出しと非同期タスクを扱えます。',
    copy: 'コピー',
    copied: 'コピー済み',
    stepsEyebrow: 'QUICK START',
    stepsTitle: '3ステップで開始',
    ctaTitle: 'Nocto を今すぐ導入',
    ctaDesc:
      'APIキーを作成し、メディア処理、マルチモーダル審査、LLM をひとつのゲートウェイへ。',
    ctaBtn: '今すぐ導入',
    langNote:
      '対応言語: 繁體中文 · English · Español · Français · Русский · 日本語 · Tiếng Việt',
  },
  vi: {
    navCaps: 'Tính năng',
    navDocs: 'Tài liệu API',
    navPricing: 'Bảng giá',
    login: 'Đăng nhập',
    start: 'Bắt đầu ngay',
    consoleCta: 'Vào bảng điều khiển',
    heroPrimary: 'Lấy API Key',
    heroSecondary: 'Xem tài liệu API',
    auto: 'Tự động',
    paused: 'Đã tạm dừng',
    advEyebrow: 'ENGINEERED FOR PRODUCTION',
    advTitle: 'Cổng thống nhất cho AI âm thanh, video và đa phương thức',
    advIntro:
      'Từ cách kết nối, xóa watermark đến kiểm duyệt đa phương thức và điều phối thống nhất, Nocto gom những gì môi trường production cần vào một cổng.',
    capsTitle: 'Năng lực',
    capsAccent: 'nổi bật',
    capsIntro: 'Xem kết quả trước, rồi chọn năng lực cần tích hợp.',
    docsBtn: 'Tài liệu API',
    browseAll: 'Xem tất cả năng lực →',
    apiEyebrow: 'UNIFIED API',
    apiTitle: 'Trải nghiệm tích hợp thống nhất',
    apiIntro:
      'Một Base URL và một key cho cả lời gọi đồng bộ lẫn tác vụ bất đồng bộ.',
    copy: 'Sao chép',
    copied: 'Đã sao chép',
    stepsEyebrow: 'QUICK START',
    stepsTitle: 'Bắt đầu trong 3 bước',
    ctaTitle: 'Kết nối Nocto ngay',
    ctaDesc:
      'Tạo API Key và đưa xử lý media, kiểm duyệt đa phương thức cùng LLM vào một cổng.',
    ctaBtn: 'Bắt đầu ngay',
    langNote:
      'Hỗ trợ 繁體中文 · English · Español · Français · Русский · 日本語 · Tiếng Việt',
  },
  es: {
    navCaps: 'Capacidades',
    navDocs: 'Docs API',
    navPricing: 'Precios',
    login: 'Entrar',
    start: 'Empezar',
    consoleCta: 'Abrir consola',
    heroPrimary: 'Obtener API Key',
    heroSecondary: 'Ver docs API',
    auto: 'Auto',
    paused: 'Pausa',
    advEyebrow: 'ENGINEERED FOR PRODUCTION',
    advTitle: 'Una pasarela para flujos de IA de audio, video y multimodal',
    advIntro:
      'Desde el acceso y el borrado de marcas de agua hasta la moderación multimodal y el enrutado unificado, Nocto reúne lo que producción necesita.',
    capsTitle: 'Capacidades',
    capsAccent: 'destacadas',
    capsIntro: 'Mira el resultado y elige qué integrar.',
    docsBtn: 'Docs API',
    browseAll: 'Ver todas las capacidades →',
    apiEyebrow: 'UNIFIED API',
    apiTitle: 'Una integración unificada',
    apiIntro:
      'Una Base URL y una clave para llamadas síncronas y tareas asíncronas.',
    copy: 'Copiar',
    copied: 'Copiado',
    stepsEyebrow: 'QUICK START',
    stepsTitle: 'Listo en tres pasos',
    ctaTitle: 'Empieza a construir con Nocto',
    ctaDesc:
      'Crea una API Key y conecta medios, moderación multimodal y modelos conversacionales en una pasarela.',
    ctaBtn: 'Empezar',
    langNote:
      'Disponible en 繁體中文 · English · Español · Français · Русский · 日本語 · Tiếng Việt',
  },
}

export const SLIDES: Record<LocaleId, SlideCopy[]> = {
  'zh-Hans': [
    {
      eyebrow: '灵枭凝视 · 多模态内容安全审核',
      title: '一眼凝视，',
      accent: '看清每一处风险',
      desc: '视频、图像与文本共用一套审核接口。\n结构化返回风险等级与命中维度，便于直接接入业务。',
    },
    {
      eyebrow: '振翅扫净 · 电影级无痕去水印',
      title: '振翅扫净，',
      accent: '电影级无痕去水印',
      desc: '覆盖固定、飘动与半透明水印。\n极速擦除、局部重绘、全画面重绘，按画质与成本选择。',
    },
    {
      eyebrow: '声波耳羽 · 音频与多语种字幕',
      title: '声波入耳，',
      accent: '听清并写成字幕',
      desc: '语音识别生成精准时间轴字幕。\n支持多语种翻译，以及面向长视频的异步处理。',
    },
    {
      eyebrow: '星环网关 · 全栈工具与 LLM 统一接口',
      title: '一座星环，',
      accent: '工具与模型同网接入',
      desc: '一个 Key 聚合垂类 AI 工具与特色对话模型。\n100% 兼容 OpenAI 规范，按量透明计费。',
    },
  ],
  'zh-Hant': [
    {
      eyebrow: '靈梟凝視 · 多模態內容安全審核',
      title: '一眼凝視，',
      accent: '看清每一處風險',
      desc: '視頻、圖像與文本共用一套審核接口。\n結構化返回風險等級與命中維度。',
    },
    {
      eyebrow: '振翅掃淨 · 電影級無痕去浮水印',
      title: '振翅掃淨，',
      accent: '電影級無痕去浮水印',
      desc: '覆蓋固定、飄動與半透明浮水印。\n極速擦除、局部重繪、全畫面重繪可按場景選擇。',
    },
    {
      eyebrow: '聲波耳羽 · 音頻與多語種字幕',
      title: '聲波入耳，',
      accent: '聽清並寫成字幕',
      desc: '語音識別生成精準時間軸字幕。\n支援多語種翻譯與長視頻非同步處理。',
    },
    {
      eyebrow: '星環閘道 · 全棧工具與 LLM 統一接口',
      title: '一座星環，',
      accent: '工具與模型同網接入',
      desc: '一個 Key 聚合垂類 AI 工具與特色對話模型。\n100% 相容 OpenAI 規範。',
    },
  ],
  en: [
    {
      eyebrow: 'Owl gaze · Multimodal moderation',
      title: 'One steady gaze,',
      accent: 'every risk in view',
      desc: 'Video, image and text share one moderation API.\nStructured risk levels and matched dimensions come back ready for your product.',
    },
    {
      eyebrow: 'Spread wings · Cinematic watermark removal',
      title: 'Wings sweep clean,',
      accent: 'watermarks disappear',
      desc: 'Fixed, moving and translucent marks are all in scope.\nFast erase, local redraw and full-frame redraw trade quality against cost.',
    },
    {
      eyebrow: 'Sound tufts · Audio and multilingual subtitles',
      title: 'Sound takes shape,',
      accent: 'speech becomes subtitles',
      desc: 'Speech recognition writes timed subtitles.\nMultilingual translation and long-video async jobs are included.',
    },
    {
      eyebrow: 'Orbital gateway · Tools and LLMs, one API',
      title: 'One orbit,',
      accent: 'tools and models together',
      desc: 'One key reaches vertical AI tools and specialized LLMs.\nOpenAI-compatible, billed transparently by usage.',
    },
  ],
  fr: [
    {
      eyebrow: 'Regard du hibou · Modération multimodale',
      title: 'Un regard,',
      accent: 'chaque risque visible',
      desc: 'Vidéo, image et texte passent par une seule API de modération.\nNiveaux de risque et dimensions détectées reviennent structurés.',
    },
    {
      eyebrow: 'Ailes déployées · Retrait de filigrane',
      title: 'Les ailes balaient,',
      accent: 'le filigrane s’efface',
      desc: 'Filigranes fixes, mobiles et translucides.\nEffacement rapide, retouche locale ou redessin plein cadre.',
    },
    {
      eyebrow: 'Aigrettes sonores · Audio et sous-titres',
      title: 'Le son se dessine,',
      accent: 'la parole devient sous-titre',
      desc: 'La reconnaissance vocale produit des sous-titres horodatés.\nTraduction multilingue et traitement asynchrone des longues vidéos.',
    },
    {
      eyebrow: 'Passerelle orbitale · Outils et LLM',
      title: 'Une orbite,',
      accent: 'outils et modèles réunis',
      desc: 'Une clé pour les outils IA verticaux et les modèles conversationnels spécialisés.\nCompatible OpenAI, facturation à l’usage.',
    },
  ],
  ru: [
    {
      eyebrow: 'Взгляд совы · Мультимодальная модерация',
      title: 'Один взгляд —',
      accent: 'каждый риск на виду',
      desc: 'Видео, изображения и текст проходят через один API модерации.\nУровень риска и сработавшие признаки возвращаются структурированно.',
    },
    {
      eyebrow: 'Раскрытые крылья · Удаление водяных знаков',
      title: 'Крылья сметают,',
      accent: 'знак исчезает без следа',
      desc: 'Статичные, движущиеся и полупрозрачные водяные знаки.\nБыстрое стирание, локальная или полная перерисовка.',
    },
    {
      eyebrow: 'Звуковые кисточки · Аудио и субтитры',
      title: 'Звук обретает форму —',
      accent: 'речь становится субтитрами',
      desc: 'Распознавание речи строит субтитры с таймкодами.\nМногоязычный перевод и асинхронная обработка длинных видео.',
    },
    {
      eyebrow: 'Орбитальный шлюз · Инструменты и LLM',
      title: 'Одна орбита —',
      accent: 'инструменты и модели вместе',
      desc: 'Один ключ для отраслевых ИИ-инструментов и специализированных диалоговых моделей.\nСовместимость с OpenAI и прозрачная оплата по факту.',
    },
  ],
  ja: [
    {
      eyebrow: '霊梟の凝視 · マルチモーダル審査',
      title: 'ひとつの眼差しで、',
      accent: 'リスクを見抜く',
      desc: '動画・画像・テキストをひとつの審査 API で扱います。\nリスク等級と検出項目を構造化して返します。',
    },
    {
      eyebrow: '翼で払い落とす · ウォーターマーク除去',
      title: '翼が払い、',
      accent: '痕跡なく消す',
      desc: '固定・移動・半透明のウォーターマークに対応。\n高速消去、部分再描画、全画面再描画から選べます。',
    },
    {
      eyebrow: '音波の耳羽 · 音声と多言語字幕',
      title: '音が形になり、',
      accent: '字幕になる',
      desc: '音声認識でタイムライン付き字幕を生成。\n多言語翻訳と長尺動画の非同期処理に対応します。',
    },
    {
      eyebrow: '星環ゲートウェイ · ツールと LLM',
      title: 'ひとつの星環で、',
      accent: 'ツールとモデルをつなぐ',
      desc: 'ひとつのキーで特化型 AI ツールと特色ある対話モデルを利用。\nOpenAI 互換、従量課金は透明です。',
    },
  ],
  vi: [
    {
      eyebrow: 'Ánh nhìn linh điểu · Kiểm duyệt đa phương thức',
      title: 'Một ánh nhìn,',
      accent: 'thấy rõ từng rủi ro',
      desc: 'Video, hình ảnh và văn bản dùng chung một API kiểm duyệt.\nMức rủi ro và chiều bị khớp được trả về có cấu trúc.',
    },
    {
      eyebrow: 'Sải cánh quét sạch · Xóa watermark',
      title: 'Sải cánh quét qua,',
      accent: 'watermark biến mất',
      desc: 'Watermark cố định, di chuyển và bán trong suốt.\nXóa nhanh, vẽ lại cục bộ hoặc vẽ lại toàn khung.',
    },
    {
      eyebrow: 'Chùm tai sóng âm · Âm thanh và phụ đề',
      title: 'Âm thanh thành hình,',
      accent: 'lời nói thành phụ đề',
      desc: 'Nhận dạng giọng nói tạo phụ đề theo mốc thời gian.\nDịch đa ngôn ngữ và xử lý bất đồng bộ video dài.',
    },
    {
      eyebrow: 'Cổng vành sao · Công cụ và LLM',
      title: 'Một vành sao,',
      accent: 'công cụ và mô hình chung cổng',
      desc: 'Một key cho công cụ AI chuyên ngành và mô hình hội thoại chuyên biệt.\nTương thích OpenAI, tính phí theo mức dùng.',
    },
  ],
  es: [
    {
      eyebrow: 'Mirada del búho · Moderación multimodal',
      title: 'Una mirada,',
      accent: 'cada riesgo a la vista',
      desc: 'Video, imagen y texto usan una sola API de moderación.\nNiveles de riesgo y dimensiones detectadas vuelven estructurados.',
    },
    {
      eyebrow: 'Alas abiertas · Borrado de marca de agua',
      title: 'Las alas barren,',
      accent: 'la marca desaparece',
      desc: 'Cubre marcas fijas, móviles y translúcidas.\nBorrado rápido, retoque local o redibujo completo.',
    },
    {
      eyebrow: 'Penachos de sonido · Audio y subtítulos',
      title: 'El sonido toma forma,',
      accent: 'la voz se vuelve subtítulo',
      desc: 'El reconocimiento de voz genera subtítulos con tiempos.\nIncluye traducción y trabajos asíncronos de video largo.',
    },
    {
      eyebrow: 'Pasarela orbital · Herramientas y LLM',
      title: 'Una órbita,',
      accent: 'herramientas y modelos juntos',
      desc: 'Una clave llega a herramientas IA verticales y modelos conversacionales especializados.\nCompatible con OpenAI, pago por uso.',
    },
  ],
}

export const EP_T: Record<EndpointId, L6> = {
  video: {
    'zh-Hans': '視頻去水印',
    'zh-Hant': '視頻去水印',
    en: 'Video watermark removal',
    es: 'Marca de agua en video',
    fr: 'Filigrane vidéo',
    ru: 'Водяные знаки видео',
    ja: '動画ウォーターマーク除去',
    vi: 'Xóa watermark video',
  },
  moderation: {
    'zh-Hans': '多模態審核',
    'zh-Hant': '多模態審核',
    en: 'Multimodal moderation',
    es: 'Moderación multimodal',
    fr: 'Modération multimodale',
    ru: 'Мультимодальная модерация',
    ja: 'マルチモーダル審査',
    vi: 'Kiểm duyệt đa phương thức',
  },
  llm: {
    'zh-Hans': '特色对话模型',
    'zh-Hant': '特色對話模型',
    en: 'Chat LLM',
    es: 'LLM de chat',
    fr: 'LLM conversationnel',
    ru: 'Диалоговая LLM',
    ja: '対話型 LLM',
    vi: 'LLM hội thoại',
  },
}

export const CTRL_T: Record<
  LocaleId,
  { prev: string; next: string; pause: string; play: string }
> = {
  'zh-Hans': {
    prev: '上一張',
    next: '下一張',
    pause: '暫停自動輪播',
    play: '開始自動輪播',
  },
  'zh-Hant': {
    prev: '上一張',
    next: '下一張',
    pause: '暫停自動輪播',
    play: '開始自動輪播',
  },
  en: {
    prev: 'Previous slide',
    next: 'Next slide',
    pause: 'Pause autoplay',
    play: 'Start autoplay',
  },
  fr: {
    prev: 'Diapositive précédente',
    next: 'Diapositive suivante',
    pause: 'Mettre en pause',
    play: 'Lancer le défilement',
  },
  ru: {
    prev: 'Предыдущий слайд',
    next: 'Следующий слайд',
    pause: 'Приостановить автопрокрутку',
    play: 'Запустить автопрокрутку',
  },
  ja: {
    prev: '前のスライド',
    next: '次のスライド',
    pause: '自動再生を一時停止',
    play: '自動再生を開始',
  },
  vi: {
    prev: 'Trang trước',
    next: 'Trang sau',
    pause: 'Tạm dừng tự động',
    play: 'Bắt đầu tự động',
  },
  es: {
    prev: 'Anterior',
    next: 'Siguiente',
    pause: 'Pausar autoplay',
    play: 'Iniciar autoplay',
  },
}

export const V11: Record<LocaleId, V11Copy> = {
  'zh-Hans': undefined as unknown as V11Copy,
  'zh-Hant': {
    b2Eyebrow: '為什麼選 NOCTO',
    b2Title: '為生產環境打造的工程底座',
    b2Intro:
      'Nocto 把接入、調度與計費收斂到同一個閘道，\n讓團隊把精力放在產品本身，而不是重複的對接與維運。',
    metrics: [
      ['100%', 'OpenAI 協議'],
      ['REST / CLI / Skill', '多通道接入'],
      ['按量計費', '透明計費'],
    ],
    rows: [
      {
        title: '100% OpenAI 協議相容與非同步長任務託管',
        body: '沿用既有 OpenAI SDK 與呼叫方式；長影片、長音訊等耗時任務交由閘道非同步托管，完成後回傳結果。',
      },
      {
        title: '多通道原生接入（REST / CLI / Agent Skill / MCP）',
        body: '同一枚 Key 同時服務程式、命令列、AI Agent Skill 與 MCP 工具，接入方式由團隊自行選擇。',
      },
      {
        title: '透明按量計費與多上游高可用調度',
        body: '按秒、按次或按 Token 即時計費，餘額與明細可查；多上游自動路由，單一節點異常不影響呼叫。',
      },
    ],
    b3Title: '核心能力',
    b3Accent: '精選',
    b3Intro: '六項旗艦能力，先看效果，再決定接入哪一項。',
    browseAll: '瀏覽全部能力 →',
    b4Eyebrow: 'UNIFIED API',
    b4Title: '統一接入體驗',
    b4Intro: '同一套 Base URL、同一枚 Key，同步呼叫與非同步任務共用一套寫法。',
    devStrip: [
      '單一密鑰調用全部能力',
      '統一異步任務狀態機',
      '面向人類與 AI Agent 的雙通道',
    ],
    devHi: [
      {
        title: '非同步輪詢不超時',
        body: '長任務提交後立即返回任務 ID，用戶端輪詢狀態即可，不受請求逾時限制。',
      },
      {
        title: '白標統一響應結構',
        body: '所有能力共用一致的回應欄位與錯誤碼，方便封裝成自有品牌的服務。',
      },
      {
        title: 'Postman 與 OpenAPI 規範',
        body: '提供可直接匯入的請求範例與 OpenAPI 描述，幾分鐘內完成聯調。',
      },
    ],
    b5Eyebrow: 'QUICK START',
    b5Title: '三步快速上手',
    b5Intro:
      '從建立金鑰到第一次成功呼叫，通常只需要幾分鐘。每一步都能在控制台即時查看狀態與用量，出問題時也能快速定位。',
    b5Link: '閱讀接入指南 →',
    steps: [
      {
        title: '建立 API Key',
        detail: '註冊後在控制台建立金鑰，按業務配置可用能力與額度。',
      },
      {
        title: '替換 Base URL',
        detail: '把 Base URL 換成 Nocto，OpenAI 相容呼叫只需改地址和金鑰。',
      },
      {
        title: '開始呼叫與即時觀測',
        detail:
          '同步接口直接返回結果，長任務走非同步；延遲、狀態與費用即時可見。',
      },
    ],
    keyStatus: '啟用中',
    telemetry: '按秒 / 按次即時結算',
    ctaTitle: '即刻接入 Nocto 靈梟',
    ctaDesc:
      '一枚 Key 同時接入音視頻 AI 工具與特色對話模型，按量透明計費，沒有綁定。開發者可自助建立金鑰，立即開始整合。',
    ctaPrimary: '立即接入',
    ctaSecondary: '查看接口文件',
    footDesc:
      '為開發者與 AI Agent 打造的垂直多模態 API 閘道——一枚金鑰，按量直連音視頻工具與特色對話模型。',
    footMeta: 'OpenAI 相容 · REST / CLI / Agent Skill · 按量透明計費',
    footCols: [
      {
        title: '產品能力',
        links: [
          { label: '全部能力', href: '/capabilities' },
          { label: '影片處理', href: '/capabilities?category=video' },
          { label: '圖像生成', href: '/capabilities?category=image' },
          { label: '音訊處理', href: '/capabilities?category=audio' },
          { label: '大語言模型', href: '/capabilities?category=llm' },
        ],
      },
      {
        title: 'API 文件',
        links: [
          { label: 'API 文件', href: '/docs' },
          { label: '快速開始', href: '/docs#quickstart' },
          { label: 'CLI 工具', href: '/docs#cli' },
          { label: 'MCP 服務', href: '/docs#mcp' },
          { label: '定價', href: '/pricing' },
        ],
      },
      {
        title: '關於與條款',
        links: [
          { label: '服務條款', href: '/terms' },
          { label: '隱私政策', href: '/privacy' },
          { label: '聯絡我們', href: '/contact' },
        ],
      },
    ],
    rights: '© 2026 Nocto 靈梟 · 保留所有權利',
  },
  en: {
    b2Eyebrow: 'WHY NOCTO',
    b2Title: 'An engineering foundation built for production',
    b2Intro:
      'Nocto brings access, routing and billing into one gateway, so your team can focus on the product instead of repeated integrations and operations.',
    metrics: [
      ['100%', 'OpenAI protocol'],
      ['REST / CLI / Skill', 'Multi-channel'],
      ['Pay as you go', 'Transparent billing'],
    ],
    rows: [
      {
        title: '100% OpenAI-compatible, with async long-task hosting',
        body: 'Keep your existing OpenAI SDK and call patterns. Long video and audio jobs are hosted asynchronously by the gateway and returned when done.',
      },
      {
        title: 'Native multi-channel access (REST / CLI / Agent Skill / MCP)',
        body: 'One key serves code, the command line, AI Agent Skills and MCP tools, so each team picks the access mode that fits.',
      },
      {
        title:
          'Transparent usage billing and highly available multi-upstream routing',
        body: 'Billed per second, call or token, with balance and usage visible. Traffic routes across upstreams automatically if one node fails.',
      },
    ],
    b3Title: 'Featured',
    b3Accent: 'capabilities',
    b3Intro:
      'Six flagship capabilities. See the result first, then choose what to integrate.',
    browseAll: 'Browse all capabilities →',
    b4Eyebrow: 'UNIFIED API',
    b4Title: 'One integration experience',
    b4Intro:
      'One base URL and one key for both synchronous calls and asynchronous tasks.',
    devStrip: [
      'One key for every capability',
      'Unified async task state machine',
      'Dual access for humans and AI agents',
    ],
    devHi: [
      {
        title: 'Async polling without timeouts',
        body: 'Long tasks return a task ID immediately; clients poll for status without hitting request timeouts.',
      },
      {
        title: 'White-label unified responses',
        body: 'Every capability shares the same response fields and error codes, easy to wrap as your own branded service.',
      },
      {
        title: 'Postman and OpenAPI specs',
        body: 'Import-ready request samples and an OpenAPI description get you integrated within minutes.',
      },
    ],
    b5Eyebrow: 'QUICK START',
    b5Title: 'Live in three steps',
    b5Intro:
      'From creating a key to your first successful call usually takes only a few minutes. Every step shows status and usage live in the console, so issues are quick to locate.',
    b5Link: 'Read the integration guide →',
    steps: [
      {
        title: 'Create an API key',
        detail:
          'Sign up and create a key in the console, then configure capabilities and quota per business.',
      },
      {
        title: 'Swap the Base URL',
        detail:
          'Point the Base URL to Nocto. OpenAI-compatible calls only need a new address and key.',
      },
      {
        title: 'Call and observe in real time',
        detail:
          'Synchronous APIs return directly; long jobs run async. Latency, status and cost are visible live.',
      },
    ],
    keyStatus: 'Active',
    telemetry: 'Settled live per second / call',
    ctaTitle: 'Start building on Nocto',
    ctaDesc:
      'One key connects audio and video AI tools with specialized LLMs, with transparent pay-as-you-go billing and no lock-in. Developers can create a key and start integrating right away.',
    ctaPrimary: 'Get Started',
    ctaSecondary: 'View API docs',
    footDesc:
      'A unified API gateway for specialized multimodal AI tools and custom conversational models—one key, pay as you go.',
    footMeta:
      'OpenAI compatible · REST / CLI / Agent Skill · Transparent pay-as-you-go',
    footCols: [
      {
        title: 'Capabilities',
        links: [
          { label: 'All capabilities', href: '/capabilities' },
          { label: 'Video', href: '/capabilities?category=video' },
          { label: 'Image', href: '/capabilities?category=image' },
          { label: 'Audio', href: '/capabilities?category=audio' },
          { label: 'LLM', href: '/capabilities?category=llm' },
        ],
      },
      {
        title: 'API Docs',
        links: [
          { label: 'API Docs', href: '/docs' },
          { label: 'Quick start', href: '/docs#quickstart' },
          { label: 'CLI tool', href: '/docs#cli' },
          { label: 'MCP service', href: '/docs#mcp' },
          { label: 'Pricing', href: '/pricing' },
        ],
      },
      {
        title: 'Company & legal',
        links: [
          { label: 'Terms of service', href: '/terms' },
          { label: 'Privacy policy', href: '/privacy' },
          { label: 'Contact us', href: '/contact' },
        ],
      },
    ],
    rights: '© 2026 Nocto · All rights reserved',
  },
  fr: {
    b2Eyebrow: 'POURQUOI NOCTO',
    b2Title: 'Un socle d’ingénierie conçu pour la production',
    b2Intro:
      'Nocto réunit accès, routage et facturation dans une seule passerelle, pour que votre équipe se concentre sur le produit plutôt que sur des intégrations répétées.',
    metrics: [
      ['100 %', 'Protocole OpenAI'],
      ['REST / CLI / Skill', 'Multicanal'],
      ['À l’usage', 'Facturation transparente'],
    ],
    rows: [
      {
        title:
          '100 % compatible OpenAI, avec gestion asynchrone des tâches longues',
        body: 'Conservez votre SDK OpenAI et vos appels habituels. Les longues vidéos et fichiers audio sont traités en asynchrone par la passerelle.',
      },
      {
        title: 'Accès multicanal natif (REST / CLI / Agent Skill / MCP)',
        body: 'Une seule clé sert le code, la ligne de commande, les AI Agent Skills et les outils MCP.',
      },
      {
        title:
          'Facturation transparente à l’usage et routage multi-fournisseurs haute disponibilité',
        body: 'Facturation à la seconde, à l’appel ou au token, solde et consommation visibles. Routage automatique entre fournisseurs en cas de panne.',
      },
    ],
    b3Title: 'Capacités',
    b3Accent: 'phares',
    b3Intro:
      'Six capacités phares. Voyez le résultat, puis choisissez quoi intégrer.',
    browseAll: 'Voir toutes les capacités →',
    b4Eyebrow: 'UNIFIED API',
    b4Title: 'Une intégration unifiée',
    b4Intro:
      'Une seule URL de base et une seule clé pour les appels synchrones et les tâches asynchrones.',
    devStrip: [
      'Une seule clé pour toutes les capacités',
      'Machine à états unifiée pour les tâches asynchrones',
      'Double accès pour humains et agents IA',
    ],
    devHi: [
      {
        title: 'Interrogation asynchrone sans délai dépassé',
        body: 'Les tâches longues renvoient immédiatement un ID ; le client interroge le statut sans limite de délai.',
      },
      {
        title: 'Réponses unifiées en marque blanche',
        body: 'Toutes les capacités partagent les mêmes champs de réponse et codes d’erreur, faciles à habiller sous votre marque.',
      },
      {
        title: 'Spécifications Postman et OpenAPI',
        body: 'Des exemples importables et une description OpenAPI pour une intégration en quelques minutes.',
      },
    ],
    b5Eyebrow: 'QUICK START',
    b5Title: 'Trois étapes pour démarrer',
    b5Intro:
      'De la création d’une clé au premier appel réussi, quelques minutes suffisent généralement. Chaque étape affiche statut et consommation en direct dans la console.',
    b5Link: 'Lire le guide d’intégration →',
    steps: [
      {
        title: 'Créer une clé API',
        detail:
          'Inscrivez-vous et créez une clé dans la console, puis configurez capacités et quotas.',
      },
      {
        title: 'Changer la Base URL',
        detail:
          'Pointez la Base URL vers Nocto. Les appels compatibles OpenAI ne demandent que l’adresse et la clé.',
      },
      {
        title: 'Appeler et observer en direct',
        detail:
          'Les API synchrones répondent directement ; les tâches longues passent en asynchrone. Latence, statut et coût visibles en direct.',
      },
    ],
    keyStatus: 'Active',
    telemetry: 'Facturé en direct à la seconde / à l’appel',
    ctaTitle: 'Connectez-vous à Nocto',
    ctaDesc:
      'Une seule clé relie les outils IA audio et vidéo aux modèles conversationnels spécialisés, avec une facturation transparente à l’usage et sans engagement. Les développeurs créent leur clé et intègrent immédiatement.',
    ctaPrimary: 'Commencer',
    ctaSecondary: 'Voir la documentation',
    footDesc:
      'Passerelle API unifiée pour outils IA multimodaux spécialisés et modèles conversationnels sur mesure — une clé, paiement à l’usage.',
    footMeta:
      'Compatible OpenAI · REST / CLI / Agent Skill · Paiement à l’usage transparent',
    footCols: [
      {
        title: 'Capacités',
        links: [
          { label: 'Toutes les capacités', href: '/capabilities' },
          { label: 'Vidéo', href: '/capabilities?category=video' },
          { label: 'Image', href: '/capabilities?category=image' },
          { label: 'Audio', href: '/capabilities?category=audio' },
          { label: 'LLM', href: '/capabilities?category=llm' },
        ],
      },
      {
        title: 'Docs API',
        links: [
          { label: 'Docs API', href: '/docs' },
          { label: 'Démarrage rapide', href: '/docs#quickstart' },
          { label: 'Outil CLI', href: '/docs#cli' },
          { label: 'Service MCP', href: '/docs#mcp' },
          { label: 'Tarifs', href: '/pricing' },
        ],
      },
      {
        title: 'À propos et conditions',
        links: [
          { label: 'Conditions d’utilisation', href: '/terms' },
          { label: 'Politique de confidentialité', href: '/privacy' },
          { label: 'Nous contacter', href: '/contact' },
        ],
      },
    ],
    rights: '© 2026 Nocto · Tous droits réservés',
  },
  ru: {
    b2Eyebrow: 'ПОЧЕМУ NOCTO',
    b2Title: 'Инженерная основа для production',
    b2Intro:
      'Nocto объединяет подключение, маршрутизацию и биллинг в одном шлюзе, чтобы команда занималась продуктом, а не повторными интеграциями.',
    metrics: [
      ['100%', 'Протокол OpenAI'],
      ['REST / CLI / Skill', 'Мультиканальность'],
      ['По факту', 'Прозрачный биллинг'],
    ],
    rows: [
      {
        title:
          '100% совместимость с OpenAI и асинхронная обработка долгих задач',
        body: 'Используйте привычный OpenAI SDK. Долгие видео и аудио шлюз обрабатывает асинхронно и возвращает результат по готовности.',
      },
      {
        title:
          'Нативное мультиканальное подключение (REST / CLI / Agent Skill / MCP)',
        body: 'Один ключ обслуживает код, командную строку, AI Agent Skill и инструменты MCP.',
      },
      {
        title: 'Прозрачная оплата по факту и отказоустойчивая маршрутизация',
        body: 'Оплата за секунду, вызов или токен, баланс и расходы видны. При сбое узла трафик автоматически идёт через другие провайдеры.',
      },
    ],
    b3Title: 'Ключевые',
    b3Accent: 'возможности',
    b3Intro:
      'Шесть флагманских возможностей. Сначала посмотрите результат, затем выберите, что подключить.',
    browseAll: 'Все возможности →',
    b4Eyebrow: 'UNIFIED API',
    b4Title: 'Единый способ подключения',
    b4Intro:
      'Один Base URL и один ключ для синхронных вызовов и асинхронных задач.',
    devStrip: [
      'Один ключ для всех возможностей',
      'Единая машина состояний асинхронных задач',
      'Два канала: для людей и AI-агентов',
    ],
    devHi: [
      {
        title: 'Асинхронный опрос без тайм-аутов',
        body: 'Долгие задачи сразу возвращают ID; клиент опрашивает статус без ограничения по времени запроса.',
      },
      {
        title: 'Единые ответы для white-label',
        body: 'Все возможности используют одинаковые поля ответа и коды ошибок — легко оформить под свой бренд.',
      },
      {
        title: 'Спецификации Postman и OpenAPI',
        body: 'Готовые к импорту примеры запросов и описание OpenAPI — интеграция за несколько минут.',
      },
    ],
    b5Eyebrow: 'QUICK START',
    b5Title: 'Три шага до запуска',
    b5Intro:
      'От создания ключа до первого успешного вызова обычно проходит всего несколько минут. На каждом шаге статус и расход видны в консоли в реальном времени.',
    b5Link: 'Читать руководство по подключению →',
    steps: [
      {
        title: 'Создайте API-ключ',
        detail:
          'Зарегистрируйтесь и создайте ключ в консоли, настройте функции и лимиты.',
      },
      {
        title: 'Замените Base URL',
        detail:
          'Укажите Base URL Nocto. Для OpenAI-совместимых вызовов достаточно сменить адрес и ключ.',
      },
      {
        title: 'Вызывайте и наблюдайте',
        detail:
          'Синхронные API отвечают сразу, долгие задачи идут асинхронно. Задержка, статус и стоимость видны в реальном времени.',
      },
    ],
    keyStatus: 'Активен',
    telemetry: 'Расчёт в реальном времени за секунду / вызов',
    ctaTitle: 'Подключите Nocto',
    ctaDesc:
      'Один ключ соединяет аудио- и видео-ИИ-инструменты со специализированными диалоговыми моделями: прозрачная оплата по факту и без привязки. Разработчики создают ключ и сразу начинают интеграцию.',
    ctaPrimary: 'Начать',
    ctaSecondary: 'Документация API',
    footDesc:
      'Единый API-шлюз для специализированных мультимодальных ИИ-инструментов и кастомных диалоговых моделей — один ключ, оплата по факту.',
    footMeta:
      'Совместим с OpenAI · REST / CLI / Agent Skill · Прозрачная оплата по факту',
    footCols: [
      {
        title: 'Возможности',
        links: [
          { label: 'Все возможности', href: '/capabilities' },
          { label: 'Видео', href: '/capabilities?category=video' },
          { label: 'Изображения', href: '/capabilities?category=image' },
          { label: 'Аудио', href: '/capabilities?category=audio' },
          { label: 'LLM', href: '/capabilities?category=llm' },
        ],
      },
      {
        title: 'Документация',
        links: [
          { label: 'Документация', href: '/docs' },
          { label: 'Быстрый старт', href: '/docs#quickstart' },
          { label: 'CLI', href: '/docs#cli' },
          { label: 'MCP', href: '/docs#mcp' },
          { label: 'Тарифы', href: '/pricing' },
        ],
      },
      {
        title: 'О компании и условия',
        links: [
          { label: 'Условия использования', href: '/terms' },
          { label: 'Политика конфиденциальности', href: '/privacy' },
          { label: 'Связаться с нами', href: '/contact' },
        ],
      },
    ],
    rights: '© 2026 Nocto · Все права защищены',
  },
  ja: {
    b2Eyebrow: 'NOCTO が選ばれる理由',
    b2Title: '本番運用のために設計されたエンジニアリング基盤',
    b2Intro:
      'Nocto は接続・ルーティング・課金をひとつのゲートウェイに集約し、チームが繰り返しの連携や運用ではなくプロダクトに集中できるようにします。',
    metrics: [
      ['100%', 'OpenAI プロトコル'],
      ['REST / CLI / Skill', 'マルチチャネル'],
      ['従量課金', '透明な課金'],
    ],
    rows: [
      {
        title: 'OpenAI プロトコル 100% 互換と長時間タスクの非同期処理',
        body: '既存の OpenAI SDK と呼び出し方をそのまま利用可能。長尺の動画・音声はゲートウェイが非同期で処理し、完了後に結果を返します。',
      },
      {
        title:
          'マルチチャネルのネイティブ接続（REST / CLI / Agent Skill / MCP）',
        body: 'ひとつのキーでコード、コマンドライン、AI Agent Skill、MCP ツールに対応します。',
      },
      {
        title: '透明な従量課金と高可用な複数上流ルーティング',
        body: '秒・回・Token 単位で即時課金し、残高と明細を確認できます。ノード障害時も上流を自動で切り替えます。',
      },
    ],
    b3Title: '主要機能',
    b3Accent: 'セレクション',
    b3Intro:
      '6つのフラッグシップ機能。まず結果を見て、導入する機能を選べます。',
    browseAll: 'すべての機能を見る →',
    b4Eyebrow: 'UNIFIED API',
    b4Title: '統一された接続体験',
    b4Intro:
      '同じ Base URL と同じキーで、同期呼び出しと非同期タスクを扱えます。',
    devStrip: [
      '1つのキーですべての機能を呼び出し',
      '統一された非同期タスクのステートマシン',
      '人と AI エージェントのデュアルチャネル',
    ],
    devHi: [
      {
        title: 'タイムアウトしない非同期ポーリング',
        body: '長時間タスクはすぐにタスク ID を返し、クライアントは状態をポーリングするだけ。リクエストのタイムアウトに左右されません。',
      },
      {
        title: 'ホワイトラベル対応の統一レスポンス',
        body: 'すべての機能でレスポンス項目とエラーコードが統一され、自社ブランドのサービスとして組み込みやすくなっています。',
      },
      {
        title: 'Postman と OpenAPI 仕様',
        body: 'そのままインポートできるリクエスト例と OpenAPI 記述で、数分で連携を完了できます。',
      },
    ],
    b5Eyebrow: 'QUICK START',
    b5Title: '3ステップで開始',
    b5Intro:
      'キーの作成から最初の成功呼び出しまで、通常は数分で完了します。各ステップの状態と使用量はコンソールでリアルタイムに確認できます。',
    b5Link: '接続ガイドを読む →',
    steps: [
      {
        title: 'API キーを作成',
        detail:
          '登録後、コンソールでキーを作成し、業務ごとに機能と上限を設定します。',
      },
      {
        title: 'Base URL を置換',
        detail:
          'Base URL を Nocto に変更。OpenAI 互換の呼び出しはアドレスとキーの変更だけで使えます。',
      },
      {
        title: '呼び出してリアルタイムに観測',
        detail:
          '同期 API は結果を直接返し、長時間タスクは非同期で処理。遅延・状態・料金をリアルタイムで確認できます。',
      },
    ],
    keyStatus: '有効',
    telemetry: '秒 / 回単位でリアルタイム精算',
    ctaTitle: 'Nocto を今すぐ導入',
    ctaDesc:
      'ひとつのキーで音声・動画 AI ツールと特色ある対話モデルを利用でき、透明な従量課金でロックインもありません。開発者は自分でキーを作成し、すぐに統合を始められます。',
    ctaPrimary: '今すぐ導入',
    ctaSecondary: 'APIドキュメントを見る',
    footDesc:
      '開発者と AI Agent 向けの垂直マルチモーダル API ゲートウェイ。ひとつのキーで、音声・動画ツールと特色ある対話モデルに従量接続。',
    footMeta: 'OpenAI 互換 · REST / CLI / Agent Skill · 透明な従量課金',
    footCols: [
      {
        title: '製品機能',
        links: [
          { label: 'すべての機能', href: '/capabilities' },
          { label: '動画', href: '/capabilities?category=video' },
          { label: '画像', href: '/capabilities?category=image' },
          { label: '音声', href: '/capabilities?category=audio' },
          { label: 'LLM', href: '/capabilities?category=llm' },
        ],
      },
      {
        title: 'APIドキュメント',
        links: [
          { label: 'APIドキュメント', href: '/docs' },
          { label: 'クイックスタート', href: '/docs#quickstart' },
          { label: 'CLI ツール', href: '/docs#cli' },
          { label: 'MCP サービス', href: '/docs#mcp' },
          { label: '料金', href: '/pricing' },
        ],
      },
      {
        title: '会社情報と規約',
        links: [
          { label: '利用規約', href: '/terms' },
          { label: 'プライバシーポリシー', href: '/privacy' },
          { label: 'お問い合わせ', href: '/contact' },
        ],
      },
    ],
    rights: '© 2026 Nocto 霊梟 · All rights reserved',
  },
  vi: {
    b2Eyebrow: 'VÌ SAO CHỌN NOCTO',
    b2Title: 'Nền tảng kỹ thuật xây cho môi trường production',
    b2Intro:
      'Nocto gom kết nối, định tuyến và tính phí vào một cổng, để đội ngũ tập trung vào sản phẩm thay vì tích hợp và vận hành lặp lại.',
    metrics: [
      ['100%', 'Giao thức OpenAI'],
      ['REST / CLI / Skill', 'Đa kênh'],
      ['Theo mức dùng', 'Tính phí minh bạch'],
    ],
    rows: [
      {
        title:
          'Tương thích 100% giao thức OpenAI và xử lý bất đồng bộ tác vụ dài',
        body: 'Giữ nguyên OpenAI SDK và cách gọi hiện có. Video, âm thanh dài được cổng xử lý bất đồng bộ và trả kết quả khi hoàn tất.',
      },
      {
        title: 'Kết nối đa kênh gốc (REST / CLI / Agent Skill / MCP)',
        body: 'Một key phục vụ mã nguồn, dòng lệnh, AI Agent Skill và công cụ MCP.',
      },
      {
        title:
          'Tính phí minh bạch theo mức dùng và định tuyến đa nguồn sẵn sàng cao',
        body: 'Tính phí theo giây, lượt hoặc Token, xem được số dư và chi tiết. Khi một nút lỗi, lưu lượng tự chuyển sang nguồn khác.',
      },
    ],
    b3Title: 'Năng lực',
    b3Accent: 'nổi bật',
    b3Intro:
      'Sáu năng lực chủ lực. Xem kết quả trước, rồi chọn năng lực cần tích hợp.',
    browseAll: 'Xem tất cả năng lực →',
    b4Eyebrow: 'UNIFIED API',
    b4Title: 'Trải nghiệm tích hợp thống nhất',
    b4Intro:
      'Một Base URL và một key cho cả lời gọi đồng bộ lẫn tác vụ bất đồng bộ.',
    devStrip: [
      'Một key gọi mọi tính năng',
      'Máy trạng thái tác vụ bất đồng bộ thống nhất',
      'Hai kênh cho con người và AI Agent',
    ],
    devHi: [
      {
        title: 'Thăm dò bất đồng bộ không bị quá thời gian',
        body: 'Tác vụ dài trả về ID ngay; máy khách chỉ cần thăm dò trạng thái mà không bị giới hạn thời gian yêu cầu.',
      },
      {
        title: 'Cấu trúc phản hồi thống nhất cho white-label',
        body: 'Mọi năng lực dùng chung trường phản hồi và mã lỗi, dễ đóng gói thành dịch vụ mang thương hiệu riêng.',
      },
      {
        title: 'Đặc tả Postman và OpenAPI',
        body: 'Mẫu yêu cầu nhập trực tiếp được và mô tả OpenAPI giúp tích hợp trong vài phút.',
      },
    ],
    b5Eyebrow: 'QUICK START',
    b5Title: 'Bắt đầu trong 3 bước',
    b5Intro:
      'Từ tạo key đến lời gọi thành công đầu tiên thường chỉ mất vài phút. Mỗi bước đều hiển thị trạng thái và mức dùng theo thời gian thực trong bảng điều khiển.',
    b5Link: 'Đọc hướng dẫn tích hợp →',
    steps: [
      {
        title: 'Tạo API Key',
        detail:
          'Đăng ký và tạo key trong bảng điều khiển, cấu hình năng lực và hạn mức theo nghiệp vụ.',
      },
      {
        title: 'Thay Base URL',
        detail:
          'Trỏ Base URL sang Nocto. Lời gọi tương thích OpenAI chỉ cần đổi địa chỉ và key.',
      },
      {
        title: 'Gọi và theo dõi thời gian thực',
        detail:
          'API đồng bộ trả kết quả trực tiếp, tác vụ dài chạy bất đồng bộ. Độ trễ, trạng thái và chi phí hiển thị trực tiếp.',
      },
    ],
    keyStatus: 'Đang hoạt động',
    telemetry: 'Quyết toán trực tiếp theo giây / lượt',
    ctaTitle: 'Kết nối Nocto ngay',
    ctaDesc:
      'Một key kết nối công cụ AI âm thanh, video với mô hình hội thoại chuyên biệt, tính phí minh bạch theo mức dùng và không ràng buộc. Nhà phát triển tự tạo key và tích hợp ngay.',
    ctaPrimary: 'Bắt đầu ngay',
    ctaSecondary: 'Xem tài liệu API',
    footDesc:
      'Cổng API đa phương thức chuyên biệt cho nhà phát triển và AI Agent — một key, trả theo mức dùng, kết nối công cụ âm thanh/video và mô hình hội thoại đặc thù.',
    footMeta:
      'Tương thích OpenAI · REST / CLI / Agent Skill · Tính phí minh bạch theo mức dùng',
    footCols: [
      {
        title: 'Tính năng',
        links: [
          { label: 'Tất cả tính năng', href: '/capabilities' },
          { label: 'Video', href: '/capabilities?category=video' },
          { label: 'Hình ảnh', href: '/capabilities?category=image' },
          { label: 'Âm thanh', href: '/capabilities?category=audio' },
          { label: 'LLM', href: '/capabilities?category=llm' },
        ],
      },
      {
        title: 'Tài liệu API',
        links: [
          { label: 'Tài liệu API', href: '/docs' },
          { label: 'Bắt đầu nhanh', href: '/docs#quickstart' },
          { label: 'Công cụ CLI', href: '/docs#cli' },
          { label: 'Dịch vụ MCP', href: '/docs#mcp' },
          { label: 'Bảng giá', href: '/pricing' },
        ],
      },
      {
        title: 'Giới thiệu và điều khoản',
        links: [
          { label: 'Điều khoản dịch vụ', href: '/terms' },
          { label: 'Chính sách bảo mật', href: '/privacy' },
          { label: 'Liên hệ', href: '/contact' },
        ],
      },
    ],
    rights: '© 2026 Nocto · Bảo lưu mọi quyền',
  },
  es: {
    b2Eyebrow: 'POR QUÉ NOCTO',
    b2Title: 'Una base de ingeniería pensada para producción',
    b2Intro:
      'Nocto reúne acceso, enrutado y facturación en una pasarela, para que el equipo se centre en el producto.',
    metrics: [
      ['100%', 'Protocolo OpenAI'],
      ['REST / CLI / Skill', 'Multicanal'],
      ['Pago por uso', 'Facturación clara'],
    ],
    rows: [
      {
        title: '100% compatible con OpenAI y tareas largas asíncronas',
        body: 'Conserva tu SDK de OpenAI. Los trabajos largos de video y audio los aloja la pasarela y los devuelve al terminar.',
      },
      {
        title: 'Acceso nativo multicanal (REST / CLI / Agent Skill / MCP)',
        body: 'Una clave sirve al código, la terminal, AI Agent Skills y herramientas MCP.',
      },
      {
        title:
          'Facturación transparente y enrutado multi-origen de alta disponibilidad',
        body: 'Cobro por segundo, llamada o token, con saldo y uso visibles. Si un nodo falla, el tráfico cambia de origen.',
      },
    ],
    b3Title: 'Capacidades',
    b3Accent: 'destacadas',
    b3Intro:
      'Seis capacidades destacadas. Mira el resultado y elige qué integrar.',
    browseAll: 'Ver todas las capacidades →',
    b4Eyebrow: 'UNIFIED API',
    b4Title: 'Una integración unificada',
    b4Intro:
      'Una Base URL y una clave para llamadas síncronas y tareas asíncronas.',
    devStrip: [
      'Una clave para cada capacidad',
      'Máquina de estados unificada para tareas asíncronas',
      'Acceso dual para personas y agentes de IA',
    ],
    devHi: [
      {
        title: 'Sondeo asíncrono sin tiempos de espera',
        body: 'Las tareas largas devuelven un ID al instante; el cliente consulta el estado sin agotar el tiempo de la petición.',
      },
      {
        title: 'Respuestas unificadas para marca blanca',
        body: 'Todas las capacidades comparten campos y códigos de error, fáciles de envolver con tu marca.',
      },
      {
        title: 'Especificaciones Postman y OpenAPI',
        body: 'Ejemplos listos para importar y una descripción OpenAPI para integrar en minutos.',
      },
    ],
    b5Eyebrow: 'QUICK START',
    b5Title: 'Listo en tres pasos',
    b5Intro:
      'De crear una clave a la primera llamada correcta suelen bastar unos minutos. Cada paso muestra estado y uso en la consola.',
    b5Link: 'Leer la guía de integración →',
    steps: [
      {
        title: 'Crear una API Key',
        detail:
          'Regístrate y crea una clave en la consola; configura capacidades y cuota.',
      },
      {
        title: 'Cambiar la Base URL',
        detail:
          'Apunta la Base URL a Nocto. Las llamadas compatibles con OpenAI solo cambian dirección y clave.',
      },
      {
        title: 'Llamar y observar en vivo',
        detail:
          'Las API síncronas responden al momento; los trabajos largos van en asíncrono. Latencia, estado y coste se ven en vivo.',
      },
    ],
    keyStatus: 'Activa',
    telemetry: 'Liquidado en vivo por segundo / llamada',
    ctaTitle: 'Empieza a construir con Nocto',
    ctaDesc:
      'Una clave conecta herramientas de audio y video con modelos conversacionales especializados, con pago por uso y sin permanencia. Los desarrolladores crean su clave e integran al momento.',
    ctaPrimary: 'Empezar',
    ctaSecondary: 'Ver docs API',
    footDesc:
      'Puerta de enlace API unificada para herramientas IA multimodales y modelos conversacionales especializados: una clave, pago por uso.',
    footMeta:
      'Compatible con OpenAI · REST / CLI / Agent Skill · Pago por uso transparente',
    footCols: [
      {
        title: 'Capacidades',
        links: [
          { label: 'Todas las capacidades', href: '/capabilities' },
          { label: 'Video', href: '/capabilities?category=video' },
          { label: 'Imagen', href: '/capabilities?category=image' },
          { label: 'Audio', href: '/capabilities?category=audio' },
          { label: 'LLM', href: '/capabilities?category=llm' },
        ],
      },
      {
        title: 'Docs API',
        links: [
          { label: 'Docs API', href: '/docs' },
          { label: 'Inicio rápido', href: '/docs#quickstart' },
          { label: 'Herramienta CLI', href: '/docs#cli' },
          { label: 'Servicio MCP', href: '/docs#mcp' },
          { label: 'Precios', href: '/pricing' },
        ],
      },
      {
        title: 'Empresa y legales',
        links: [
          { label: 'Términos del servicio', href: '/terms' },
          { label: 'Política de privacidad', href: '/privacy' },
          { label: 'Contacto', href: '/contact' },
        ],
      },
    ],
    rights: '© 2026 Nocto · Todos los derechos reservados',
  },
}
V11['zh-Hans'] = {
  ...V11['zh-Hant'],
  ctaDesc:
    '一枚 Key 同时接入音视频 AI 工具与特色对话模型，按量透明计费，没有绑定。开发者可自助建立密钥，立即开始整合。',
  footDesc:
    '为开发者与 AI Agent 打造的垂直多模态 API 网关——一枚密钥，按量直连音视频工具与特色对话模型。',
}

export const V19_T: Record<
  LocaleId,
  { cta: string; cards: Record<V19Id, V19Text>; sub: string[] }
> = {
  'zh-Hans': null as unknown as {
    cta: string
    cards: Record<V19Id, V19Text>
    sub: string[]
  },
  'zh-Hant': {
    cta: '探索該類能力 →',
    cards: {
      moderation: { name: '多模態內容審核', sum: '視頻 · 圖像 · 文本' },
      watermark: {
        name: '視頻 / 圖片去浮水印',
        sum: '全畫面重繪 · 極速遮罩 · 圖片去印',
      },
      upscale: {
        name: '視頻 / 圖片超清放大',
        sum: '480p → 4K · 畫質修復 · 細節增強',
      },
      subtitle: {
        name: '智能字幕與翻譯',
        sum: 'ASR 提取 · 多語翻譯 · 成片壓制',
      },
      voice: { name: '即時語音', sum: '語音合成 TTS · 語音識別 ASR' },
      llm: { name: '特色對話模型', sum: '特色對話路由 · OpenAI 相容 · 高可用' },
    },
    sub: ['今晚的風很輕。', '我們在橋上等你。', '訊號已經接通。'],
  },
  en: {
    cta: 'Explore →',
    cards: {
      moderation: {
        name: 'Multimodal Content Moderation',
        sum: 'Video · Image · Text',
      },
      watermark: {
        name: 'Video & Image Watermark Removal',
        sum: 'Full-frame · Fast Mask · Image',
      },
      upscale: {
        name: 'Video & Image Super-Resolution',
        sum: '480p → 4K · Restoration · Detail',
      },
      subtitle: {
        name: 'Smart Subtitles & Translation',
        sum: 'ASR · Translation · Burn-in',
      },
      voice: { name: 'Real-time Voice', sum: 'TTS · ASR · Low Latency' },
      llm: {
        name: 'LLM Unified Routing',
        sum: 'Multi-model · OpenAI-compatible · HA',
      },
    },
    sub: [
      'The night wind is soft.',
      "We'll wait for you on the bridge.",
      'The signal is connected.',
    ],
  },
  fr: {
    cta: 'Explorer →',
    cards: {
      moderation: {
        name: 'Modération de contenu multimodale',
        sum: 'Vidéo · Image · Texte',
      },
      watermark: {
        name: 'Suppression de filigrane vidéo / image',
        sum: 'Plein cadre · Masque rapide · Image',
      },
      upscale: {
        name: 'Super-résolution vidéo / image',
        sum: '480p → 4K · Restauration · Détail',
      },
      subtitle: {
        name: 'Sous-titres intelligents et traduction',
        sum: 'ASR · Traduction · Incrustation',
      },
      voice: { name: 'Voix en temps réel', sum: 'TTS · ASR · Faible latence' },
      llm: {
        name: 'Routage LLM unifié',
        sum: 'Multi-modèles · Compatible OpenAI · HA',
      },
    },
    sub: [
      'Le vent du soir est doux.',
      "On t'attend sur le pont.",
      'Le signal est établi.',
    ],
  },
  ru: {
    cta: 'Подробнее →',
    cards: {
      moderation: {
        name: 'Мультимодальная модерация контента',
        sum: 'Видео · Изображение · Текст',
      },
      watermark: {
        name: 'Удаление водяных знаков с видео / фото',
        sum: 'Весь кадр · Быстрая маска · Фото',
      },
      upscale: {
        name: 'Суперразрешение видео / фото',
        sum: '480p → 4K · Восстановление · Детали',
      },
      subtitle: {
        name: 'Умные субтитры и перевод',
        sum: 'ASR · Перевод · Вшивание',
      },
      voice: {
        name: 'Голос в реальном времени',
        sum: 'TTS · ASR · Низкая задержка',
      },
      llm: {
        name: 'Единая маршрутизация LLM',
        sum: 'Мультимодель · Совместимо с OpenAI · HA',
      },
    },
    sub: [
      'Вечерний ветер тих.',
      'Мы ждём тебя на мосту.',
      'Сигнал установлен.',
    ],
  },
  ja: {
    cta: '詳しく見る →',
    cards: {
      moderation: {
        name: 'マルチモーダルコンテンツ審査',
        sum: '動画 · 画像 · テキスト',
      },
      watermark: {
        name: '動画 / 画像ウォーターマーク除去',
        sum: '全画面再描画 · 高速マスク · 画像除去',
      },
      upscale: {
        name: '動画 / 画像の超解像',
        sum: '480p → 4K · 画質修復 · ディテール強調',
      },
      subtitle: {
        name: 'スマート字幕と翻訳',
        sum: 'ASR 抽出 · 多言語翻訳 · 焼き込み',
      },
      voice: { name: 'リアルタイム音声', sum: '音声合成 TTS · 音声認識 ASR' },
      llm: {
        name: 'LLM 統合ルーティング',
        sum: 'マルチモデル · OpenAI 互換 · 高可用性',
      },
    },
    sub: ['夜風がやさしい。', '橋の上で待っている。', '信号がつながりました。'],
  },
  vi: {
    cta: 'Khám phá →',
    cards: {
      moderation: {
        name: 'Kiểm duyệt nội dung đa phương thức',
        sum: 'Video · Hình ảnh · Văn bản',
      },
      watermark: {
        name: 'Xóa watermark video / ảnh',
        sum: 'Toàn khung · Mặt nạ nhanh · Hình ảnh',
      },
      upscale: {
        name: 'Siêu phân giải video / ảnh',
        sum: '480p → 4K · Phục hồi · Chi tiết',
      },
      subtitle: {
        name: 'Phụ đề thông minh và dịch thuật',
        sum: 'ASR · Dịch đa ngữ · Gắn phụ đề',
      },
      voice: {
        name: 'Giọng nói thời gian thực',
        sum: 'TTS · ASR · Độ trễ thấp',
      },
      llm: {
        name: 'Định tuyến LLM thống nhất',
        sum: 'Đa mô hình · Tương thích OpenAI · HA',
      },
    },
    sub: [
      'Gió đêm thật nhẹ.',
      'Chúng tôi đợi bạn trên cầu.',
      'Tín hiệu đã kết nối.',
    ],
  },
  es: {
    cta: 'Explorar →',
    cards: {
      moderation: {
        name: 'Moderación de contenido multimodal',
        sum: 'Video · Imagen · Texto',
      },
      watermark: {
        name: 'Borrado de marca de agua en video e imagen',
        sum: 'Fotograma · Máscara rápida · Imagen',
      },
      upscale: {
        name: 'Superresolución de video e imagen',
        sum: '480p → 4K · Restauración · Detalle',
      },
      subtitle: {
        name: 'Subtítulos inteligentes y traducción',
        sum: 'ASR · Traducción · Incrustado',
      },
      voice: { name: 'Voz en tiempo real', sum: 'TTS · ASR · Baja latencia' },
      llm: {
        name: 'Enrutado LLM unificado',
        sum: 'Multimodelo · Compatible con OpenAI · HA',
      },
    },
    sub: [
      'El viento de la noche es suave.',
      'Te esperamos en el puente.',
      'La señal está conectada.',
    ],
  },
}
V19_T['zh-Hans'] = V19_T['zh-Hant']
