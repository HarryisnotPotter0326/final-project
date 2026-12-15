#!/usr/bin/env bash
set -euo pipefail

rg -n '@(Get|Post|Put|Patch|Delete)Mapping|@RequirePermission|@DeptRequire' \
  FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app \
  -g '*Controller.java'
