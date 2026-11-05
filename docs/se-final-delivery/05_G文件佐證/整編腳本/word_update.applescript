on run argv
  set inPath to item 1 of argv
  set pdfPath to item 2 of argv
  set docName to do shell script "basename " & quoted form of inPath
  tell application "Microsoft Word"
    set display alerts to none
    set isOpen to false
    repeat with i from 1 to (count of documents)
      if name of document i is docName then set isOpen to true
    end repeat
    if not isOpen then open file name inPath
    set d to document docName
    set n to count of (tables of contents of d)
    repeat with i from 1 to n
      update (table of contents i of d)
    end repeat
    update fields (text object of d)
    repeat with i from 1 to n
      update (table of contents i of d)
    end repeat
    save d
    save as d file name (POSIX file pdfPath) file format format PDF
    close d saving no
  end tell
  return "ok tocs=" & n
end run
