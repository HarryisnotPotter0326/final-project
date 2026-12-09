on run argv
  set inPath to item 1 of argv
  set pdfPath to item 2 of argv
  -- Word 16.114.4 起，document i／document "名稱" 之屬性無法存取，改用 active document；
  -- 每次寫入前確認作用中文件即為整編檔，避免動到使用者其他文件
  set hfsPath to (POSIX file inPath) as string
  tell application "Microsoft Word"
    set display alerts to none
    open file name inPath
    set ok to false
    repeat 120 times
      try
        if (full name of active document as string) is hfsPath then
          set ok to true
          exit repeat
        end if
      end try
      delay 1
    end repeat
    if not ok then error "target document is not active: " & inPath
    set d to active document
    set n to count of (tables of contents of d)
    set f to count of (tables of figures of d)
    repeat with i from 1 to n
      update (table of contents i of d)
    end repeat
    repeat with i from 1 to f
      update (table of figures i of d)
    end repeat
    update fields (text object of d)
    repeat with i from 1 to n
      update (table of contents i of d)
    end repeat
    repeat with i from 1 to f
      update page numbers (table of figures i of d)
    end repeat
    if (full name of active document as string) is not hfsPath then error "active document changed before save"
    save d
    save as d file name (POSIX file pdfPath) file format format PDF
    if (full name of active document as string) is not hfsPath then error "active document changed before close"
    close d saving no
  end tell
  return "ok tocs=" & n & " figure/table lists=" & f
end run
