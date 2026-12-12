import AppKit
import Foundation
import Vision

// macos-ocr — print recognized text to stdout.
//   macos-ocr file <path>   OCR an image file
//   macos-ocr clipboard     OCR the image currently on the pasteboard

func fail(_ message: String, _ code: Int32 = 1) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(code)
}

func cgImage(from nsImage: NSImage) -> CGImage? {
    var rect = CGRect(origin: .zero, size: nsImage.size)
    return nsImage.cgImage(forProposedRect: &rect, context: nil, hints: nil)
}

func recognize(_ image: CGImage) throws -> String {
    let request = VNRecognizeTextRequest()
    if #available(macOS 13.0, *) {
        request.recognitionLevel = .accurate
        request.automaticallyDetectsLanguage = true
    } else {
        request.recognitionLevel = .accurate
    }
    request.usesLanguageCorrection = true
    let handler = VNImageRequestHandler(cgImage: image, options: [:])
    try handler.perform([request])
    let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    return lines.joined(separator: "\n")
}

let args = CommandLine.arguments
guard args.count >= 2 else {
    fail("usage: macos-ocr file <path> | clipboard")
}

var cgImage: CGImage?

switch args[1] {
case "file":
    guard args.count >= 3 else { fail("usage: macos-ocr file <path>") }
    let url = URL(fileURLWithPath: args[2])
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
    else {
        fail("cannot read image: \(args[2])")
    }
    cgImage = image
case "clipboard":
    let pasteboard = NSPasteboard.general
    guard let image = NSImage(pasteboard: pasteboard) else {
        fail("no image on clipboard", 2)
    }
    cgImage = cgImage(from: image)
    if cgImage == nil {
        // Fall back to raw PNG/TIFF pasteboard data.
        for type in [NSPasteboard.PasteboardType.png, .tiff] {
            if let data = pasteboard.data(forType: type),
               let rep = NSBitmapImageRep(data: data),
               let cg = rep.cgImage
            {
                cgImage = cg
                break
            }
        }
    }
    guard cgImage != nil else { fail("no image on clipboard", 2) }
default:
    fail("usage: macos-ocr file <path> | clipboard")
}

do {
    let text = try recognize(cgImage!)
    FileHandle.standardOutput.write(Data(text.utf8))
    if !text.isEmpty, !text.hasSuffix("\n") {
        FileHandle.standardOutput.write(Data("\n".utf8))
    }
} catch {
    fail("ocr failed: \(error.localizedDescription)")
}
