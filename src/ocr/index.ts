import * as fs from "fs"
import * as os from "os"
import * as path from "path"
import * as darwin from "./darwin"
import * as linux from "./linux"
import * as win32 from "./win32"

/** Capture an interactive screen region to a temp PNG. False = user cancelled. */
export async function captureRegion(dest: string): Promise<boolean> {
  if (process.platform === "darwin") {
    return darwin.captureRegion(dest)
  }
  if (process.platform === "win32") {
    return win32.captureRegion(dest)
  }
  return linux.captureRegion(dest)
}

export async function ocrImageFile(imagePath: string, pluginDir: string): Promise<string> {
  if (process.platform === "darwin") {
    return darwin.ocrImageFile(imagePath, pluginDir)
  }
  if (process.platform === "win32") {
    return win32.ocrImageFile(imagePath)
  }
  return linux.ocrImageFile(imagePath)
}

export async function ocrClipboardImage(pluginDir: string, scratchDir: string): Promise<string> {
  if (process.platform === "darwin") {
    return darwin.ocrClipboardImage(pluginDir)
  }
  const dest = scratchFile(scratchDir, "clipboard")
  if (process.platform === "win32") {
    return win32.ocrClipboardImage(dest)
  }
  return linux.ocrClipboardImage(dest)
}

let scratchSeq = 0

/** Fresh scratch PNG path under the given dir (created on demand). */
export function scratchFile(dir: string, prefix = "capture"): string {
  fs.mkdirSync(dir, { recursive: true })
  scratchSeq += 1
  return path.join(dir, `${prefix}-${Date.now()}-${scratchSeq}.png`)
}

/** Default scratch dir inside the OS temp folder. */
export function scratchDir(): string {
  return path.join(os.tmpdir(), "wox-plugin-ocr")
}
