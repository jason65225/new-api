# Docs layout check (manual)

This script is for a post-release visual check. It is not part of CI.

```bash
cd web
bunx playwright install chromium
BASE_URL=https://noctoapi.com bun run docs:layout
```

`BASE_URL` defaults to `https://noctoapi.com`. The script opens every docs chapter and capability page at 1440px and 390px, in zh-TW and ru. It reports elements whose `scrollWidth` is greater than `clientWidth`, ignoring intentional horizontal scroll containers such as tables and code blocks. Screenshots and `report.json` are written to `docs-layout-report/`.
