#!/bin/sh
set -eu

CONFIG_PATH="/usr/share/nginx/html/assets/app-config.json"
LC_ALL=C awk '
  function json_string(value,    result, i, char) {
    result = "\""
    for (i = 1; i <= length(value); i++) {
      char = substr(value, i, 1)
      if (char in escape) {
        char = escape[char]
      }
      result = result char
    }
    return result "\""
  }

  BEGIN {
    for (i = 1; i < 32; i++) {
      escape[sprintf("%c", i)] = sprintf("\\u%04x", i)
    }
    escape["\""] = "\\\""
    escape["\\"] = "\\\\"

    printf "{\n  \"apiBaseUrl\": %s", json_string(ENVIRON["API_BASE_URL"])
    if (ENVIRON["PRIMEUI_LICENSE"] != "") {
      printf ",\n  \"primeUiLicense\": %s", json_string(ENVIRON["PRIMEUI_LICENSE"])
    }
    printf "\n}\n"
  }
' > "$CONFIG_PATH"
