# Windows counterpart of word_update.applescript (2026-12-07, used for documents E and F).
# Opens one .docx in a separate, invisible Word instance, updates all TOCs and fields,
# saves it, exports a PDF, and prints the page count. Other open Word documents are not touched.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File word_update_win.ps1 <in.docx> <out.pdf>
param([Parameter(Mandatory = $true)][string]$DocxPath, [Parameter(Mandatory = $true)][string]$PdfPath)
$ErrorActionPreference = 'Stop'
$DocxPath = (Resolve-Path -LiteralPath $DocxPath).Path
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
try {
  $doc = $word.Documents.Open($DocxPath, $false, $false, $false)
  try {
    foreach ($toc in $doc.TablesOfContents) { $toc.Update() }
    [void]$doc.Fields.Update()
    foreach ($toc in $doc.TablesOfContents) { $toc.Update() }
    $doc.Save()
    $doc.ExportAsFixedFormat($PdfPath, 17)
    $pages = $doc.ComputeStatistics(2)
    Write-Output ("ok tocs={0} pages={1}" -f $doc.TablesOfContents.Count, $pages)
  } finally {
    $doc.Close(0)
  }
} finally {
  if ($word.Documents.Count -eq 0) { $word.Quit() }
  [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($word)
}
