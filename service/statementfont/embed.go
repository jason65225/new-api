package statementfont

import _ "embed"

// Regular is a subset of Noto Sans TC (OFL) covering Latin, CJK punctuation,
// kana, and CJK Unified Ideographs used by statement PDFs.
//
//go:embed NotoSansTC-Regular.otf
var Regular []byte
