#!/usr/bin/env python3
"""Classify changed files for release CI. Unknown files run both jobs."""
import os
import subprocess
import sys

BACKEND_DIRS = {
    "common", "constant", "controller", "dto", "i18n", "logger", "middleware",
    "model", "oauth", "pkg", "pluginkit", "plugins", "relay", "relaykit",
    "router", "service", "setting", "tokenkit", "types",
}
BACKEND_FILES = {"main.go", "main_test.go", "go.mod", "go.sum"}


def classify(path, status="M"):
    top = path.split("/", 1)[0]
    if top == ".github":
        return True, True
    if (
        path.startswith("service/capability/docsdata/")
        or path.startswith("plugins/")
        or path.startswith("pkg/billingexpr/testdata/")
    ):
        return True, True
    if top == "web" and "/" in path:
        # Backend tests check names of console pages against reserved routes.
        if path.startswith("web/src/routes/_authenticated/") and status != "M":
            return True, True
        return True, False
    if "/" not in path:
        if path in BACKEND_FILES:
            return False, True
        if path.endswith(".md") or path in {"LICENSE", "NOTICE"}:
            return False, False
    if top == "docs":
        return False, False
    if "/" in path and top in BACKEND_DIRS:
        return False, True
    return True, True


def main():
    frontend = backend = False
    args = sys.argv[1:]
    if os.environ.get("GITHUB_EVENT_NAME", "pull_request") != "pull_request":
        frontend = backend = True
        print("Manual run: checking everything", file=sys.stderr)
    else:
        base, head = args if len(args) == 2 else ("HEAD^1", "HEAD")
        raw = subprocess.check_output(
            ["git", "diff", "--name-status", "-z", "--no-renames", base, head]
        )
        parts = raw.split(b"\0")
        if parts and parts[-1] == b"":
            parts.pop()
        if not parts:
            frontend = backend = True
            print("No changed files detected: checking everything", file=sys.stderr)
        for i in range(0, len(parts), 2):
            status = parts[i].decode()
            path = os.fsdecode(parts[i + 1])
            f, b = classify(path, status)
            frontend |= f
            backend |= b
            print(f"{status} {path!r}: frontend={f} backend={b}", file=sys.stderr)
    lines = [
        f"frontend={str(frontend).lower()}",
        f"backend={str(backend).lower()}",
    ]
    print("\n".join(lines))
    output = os.environ.get("GITHUB_OUTPUT")
    if output:
        with open(output, "a", encoding="utf-8") as fh:
            fh.write("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
