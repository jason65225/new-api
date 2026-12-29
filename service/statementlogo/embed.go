package statementlogo

import _ "embed"

// High-resolution transparent PNGs rasterized from web/src/assets/nocto-icons.svg
// at 8x the statement header size. Ink #0B0D0F, accents #FF6B1A.

//go:embed mark.png
var Mark []byte

//go:embed wordmark.png
var Wordmark []byte

//go:embed horizontal.png
var Horizontal []byte
