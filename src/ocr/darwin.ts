import { execFile } from "child_process"
import * as fs from "fs"
import * as os from "os"
import * as path from "path"
import { promisify } from "util"

const execFileAsync = promisify(execFile)

const HELPER_SOURCE = "macos-ocr.swift"
const HELPER_BINARY = "ocr-helper"

function helperCacheDir(): string {
  return path.join(os.homedir(), "Library", "Caches", "wox-plugin-ocr")
}

/** Path of the Swift source shipped inside the installed plugin directory. */
function helperSourcePath(pluginDir: string): string {
  return path.join(pluginDir, "assets", HELPER_SOURCE)
}

/**
 * Compile the Vision OCR helper once into the user cache.
 * Recompiles when the shipped .swift is newer than the cached binary.
 */
async function ensureHelper(pluginDir: string): Promise<string> {
  const source = helperSourcePath(pluginDir)
  if (!fs.existsSync(source)) {
    throw new Error(`OCR helper source missing: ${source}`)
  }
  const binary = path.join(helperCacheDir(), HELPER_BINARY)
  try {
    const sourceMtime = fs.statSync(source).mtimeMs
    const binaryMtime = fs.statSync(binary).mtimeMs
    if (binaryMtime >= sourceMtime) {
      return binary
    }
  } catch {
    // binary missing — fall through to compile
  }
  fs.mkdirSync(helperCacheDir(), { recursive: true })
  try {
    await execFileAsync("swiftc", ["-O", "-o", binary, source], { timeout: 180_000 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (message.includes("ENOENT") || message.includes("not found")) {
      throw new Error("swiftc not found — install the Xcode Command Line Tools (xcode-select --install)")
    }
    throw new Error(`failed to build OCR helper: ${message}`)
  }
  return binary
}

/** Interactive region capture → PNG at dest. Returns false when the user cancels. */
export async function captureRegion(dest: string): Promise<boolean> {
  try {
    await execFileAsync("screencapture", ["-i", "-x", dest], { timeout: 120_000 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (message.includes("Screen Recording")) {
      throw new Error("No Screen Recording permission — enable it for Wox in System Settings → Privacy & Security → Screen Recording")
    }
    throw new Error(`screenshot failed: ${message}`)
  }
  return fs.existsSync(dest) && fs.statSync(dest).size > 0
}

export async function ocrImageFile(imagePath: string, pluginDir: string): Promise<string> {
  const helper = await ensureHelper(pluginDir)
  const { stdout } = await execFileAsync(helper, ["file", imagePath])
  return stdout.trimEnd()
}

/** OCR the image currently on the macOS pasteboard. Throws when there is no image. */
export async function ocrClipboardImage(pluginDir: string): Promise<string> {
  const helper = await ensureHelper(pluginDir)
  try {
    const { stdout } = await execFileAsync(helper, ["clipboard"])
    return stdout.trimEnd()
  } catch (err) {
    const code = typeof err === "object" && err && "code" in err ? (err as { code?: number }).code : undefined
    if (code === 2) {
      throw new Error("no image on the clipboard — copy or capture a screenshot first")
    }
    throw err
  }
}
