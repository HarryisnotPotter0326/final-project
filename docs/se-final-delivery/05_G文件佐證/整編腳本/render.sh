#!/bin/bash
# usage: render.sh [pattern]
cd "/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery/03_PlantUML/src"
PAT="${1:-*.puml}"
java -Djava.awt.headless=true -DPLANTUML_LIMIT_SIZE=16384 -jar /private/tmp/claude-501/-Users-mai0326-Angular-Project-------FinalProject/e742ad40-9c25-4e24-bc74-39fb8eecc5ba/scratchpad/work/plantuml.jar -charset UTF-8 -tpng -o ../png $PAT 2>&1
java -Djava.awt.headless=true -DPLANTUML_LIMIT_SIZE=16384 -jar /private/tmp/claude-501/-Users-mai0326-Angular-Project-------FinalProject/e742ad40-9c25-4e24-bc74-39fb8eecc5ba/scratchpad/work/plantuml.jar -charset UTF-8 -tsvg -o ../svg $PAT 2>&1
rm -f ../png/*.cmapx
