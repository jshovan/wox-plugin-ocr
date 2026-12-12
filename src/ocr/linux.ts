import { execFile, execFileSync } from "child_process"
import * as fs from "fs"
import { promisify } from "util"

const execFileAsync = promisify(execFile)

function which(tool: string): boolean {
  try {
    execFileSync("which", [tool], { stdio: "ignore" })
    return true
  } catch {
    return false
  }
}

export interface CaptureTool {
  command: string
  args: (dest: string) => string[]
}

/** First available interactive region-capture tool, in preference order. */
export function pickCaptureTool(has: (tool: string) => boolean): CaptureTool | undefined {
  const candidates: CaptureTool[] = [
    { command: "gnome-screenshot", args: dest => ["-a", "-f", dest] },
    { command: "spectacle", args: dest => ["-rbno", dest] },
    { command: "scrot", args: dest => ["-s", dest] },
    { command: "import", args: dest => [dest] } // ImageMagick — user drags a region
  ]
  return candidates.find(c => has(c.command))
}

export async function captureRegion(dest: string): Promise<boolean> {
  const tool = pickCaptureTool(which)
  if (!tool) {
    throw new Error("no screenshot tool found — install gnome-screenshot, spectacle, or scrot")
  }
  try {
    await execFileAsync(tool.command, tool.args(dest), { timeout: 120_000 })
  } catch {
    return false // user cancelled / tool exited non-zero
  }
  return fs.existsSync(dest) && fs.statSync(dest).size > 0
}

/** Extract the clipboard image to a PNG file. Returns false when no image is present. */
async function saveClipboardImage(dest: string): Promise<boolean> {
  for (const attempt of [
    { cmd: "wl-paste", args: ["-t", "image/png"] },
    { cmd: "xclip", args: ["-selection", "clipboard", "-t", "image/png", "-o"] }
  ]) {
    if (!which(attempt.cmd)) {
      continue
    }
    try {
      const { stdout } = await execFileAsync(attempt.cmd, attempt.args, { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 })
      if (stdout.length > 0) {
        fs.writeFileSync(dest, stdout)
        return true
      }
    } catch {
      // no image on this clipboard source — try next tool
    }
  }
  return false
}

export async function ocrImageFile(imagePath: string): Promise<string> {
  if (!which("tesseract")) {
    throw new Error("tesseract not found — install it first (e.g. apt install tesseract-ocr)")
  }
  const { stdout } = await execFileAsync("tesseract", [imagePath, "stdout"], { timeout: 120_000 })
  return stdout.trimEnd()
}

export async function ocrClipboardImage(dest: string): Promise<string> {
  if (!(await saveClipboardImage(dest))) {
    throw new Error("no image on the clipboard — copy or capture a screenshot first")
  }
  return ocrImageFile(dest)
}
