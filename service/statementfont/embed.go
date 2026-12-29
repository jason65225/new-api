package statementfont

import _ "embed"

// Regular is a subset of Noto Sans TC (OFL) covering Latin, CJK punctuation,
// kana, and CJK Unified Ideographs used by statement PDFs.
//
//go:embed NotoSansTC-Regular.ttf
var Regular []byte

// Mono is a Latin/number subset of JetBrains Mono (OFL) for statement figures and ids.
//
//go:embed JetBrainsMono-Regular.ttf
var Mono []byte
