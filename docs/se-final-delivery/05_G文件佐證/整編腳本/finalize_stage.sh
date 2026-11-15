#!/bin/bash
# 用法：finalize_stage.sh 名稱（不含 .raw.docx），例如 A-軟體專案管理規劃文件
# 只寫入 Word 暫存資料夾（se_build）；確認後再另行複製到交付資料夾
set -u
W=/private/tmp/claude-501/-Users-mai0326-Angular-Project-------FinalProject/e742ad40-9c25-4e24-bc74-39fb8eecc5ba/scratchpad/work
OUT=$W/build/out
WD="$HOME/Library/Containers/com.microsoft.Word/Data/Documents/se_build"
N="$1"
python3 -I $W/build/postprocess.py "$OUT/$N.raw.docx" "$WD/$N.docx" || exit 1
rm -f "${WD:?}/$N.pdf"
( osascript $W/word_update.applescript "$WD/$N.docx" "$WD/$N.pdf" > "$WD/$N.log" 2>&1; echo "exit=$?" >> "$WD/$N.log" ) &
PID=$!
for i in $(seq 1 400); do sleep 1; kill -0 $PID 2>/dev/null || break; done
if kill -0 $PID 2>/dev/null; then kill $PID; echo "TIMEOUT $N"; exit 2; fi
cat "$WD/$N.log"
