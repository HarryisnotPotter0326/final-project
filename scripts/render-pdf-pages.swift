import Foundation
import PDFKit
import AppKit

let args = CommandLine.arguments
guard args.count == 3 else { fatalError("usage input.pdf output-dir") }
let input = URL(fileURLWithPath: args[1])
let output = URL(fileURLWithPath: args[2], isDirectory: true)
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
guard let pdf = PDFDocument(url: input) else { fatalError("cannot open PDF") }
print("pages=\(pdf.pageCount)")
for index in 0..<pdf.pageCount {
  guard let page = pdf.page(at: index) else { continue }
  let box = page.bounds(for: .mediaBox)
  let scale: CGFloat = 1.6
  let size = NSSize(width: box.width * scale, height: box.height * scale)
  let image = NSImage(size: size)
  image.lockFocus()
  NSColor.white.setFill()
  NSRect(origin: .zero, size: size).fill()
  guard let context = NSGraphicsContext.current?.cgContext else { fatalError("no context") }
  context.saveGState()
  context.scaleBy(x: scale, y: scale)
  page.draw(with: .mediaBox, to: context)
  context.restoreGState()
  image.unlockFocus()
  guard let tiff = image.tiffRepresentation,
        let bitmap = NSBitmapImageRep(data: tiff),
        let png = bitmap.representation(using: .png, properties: [:]) else { continue }
  let name = String(format: "page-%02d.png", index + 1)
  try png.write(to: output.appendingPathComponent(name))
}
