#!/bin/sh
# The installed Chrome with its output detached. About 19 s after launch Chrome starts GoogleUpdater, which inherits stdout and
# stderr; Playwright's close() waits for those pipes to end, so it hung until the updater finished (7 s to over 2 min), GPU lock held.
exec '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' "$@" >/dev/null 2>&1
