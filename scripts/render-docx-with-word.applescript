on run argv
  set inputPath to item 1 of argv
  set outputPath to item 2 of argv
  tell application "Microsoft Word"
    set display alerts to none
    open file name inputPath
    save as active document file name (POSIX file outputPath) file format format PDF
    close active document saving no
    quit
  end tell
end run
