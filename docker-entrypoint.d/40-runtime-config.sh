#!/bin/sh
set -eu

CONFIG_PATH="/usr/share/nginx/html/assets/app-config.json"
API_BASE_URL_VALUE="${API_BASE_URL:-}"
ESCAPED_API_BASE_URL="$(printf '%s' "$API_BASE_URL_VALUE" | sed 's/\\/\\\\/g; s/"/\\"/g')"

cat > "$CONFIG_PATH" <<JSON
{
  "apiBaseUrl": "$ESCAPED_API_BASE_URL"
}
JSON
