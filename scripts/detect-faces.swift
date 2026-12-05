// detect-faces — finds the largest face in each of a folder of frames.
//
// What: reads every .jpg in a folder (in name order), asks the Mac's own
//       Vision framework for the faces in it, and prints one line per frame:
//       the file name, then the center of the largest face and its height,
//       each as a share of the frame (0 to 1, measured from the top left),
//       or "none" when no face was found.
// Why:  to follow a person with a crop window, something has to say where
//       they are in each frame. Vision ships with macOS, so nothing has to
//       be installed, and small frames are enough: the answer wanted is a
//       position, not a likeness.
//
// Usage: swift detect-faces.swift <folder of frames>
import Foundation
import Vision
import AppKit

let folder = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "."
let files = ((try? FileManager.default.contentsOfDirectory(atPath: folder)) ?? []).filter { $0.hasSuffix(".jpg") }.sorted()
for name in files {
  guard let image = NSImage(contentsOfFile: folder + "/" + name),
        let cg = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print("\(name) none"); continue }
  let request = VNDetectFaceRectanglesRequest()
  try? VNImageRequestHandler(cgImage: cg, options: [:]).perform([request])
  // Vision measures from the bottom left; the rest of this pipeline measures from the top left.
  if let face = (request.results ?? []).max(by: { $0.boundingBox.height < $1.boundingBox.height }) {
    let b = face.boundingBox
    print(String(format: "%@ %.4f %.4f %.4f", name, b.midX, 1 - b.midY, b.height))
  } else {
    print("\(name) none")
  }
}
