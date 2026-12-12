import { execFile } from "child_process"
import * as fs from "fs"
import { promisify } from "util"
import { escapePsSingleQuoted } from "./util"

const execFileAsync = promisify(execFile)

const POWERSHELL = "powershell.exe"

function ps(script: string, timeout = 60_000) {
  return execFileAsync(POWERSHELL, ["-NoProfile", "-NonInteractive", "-STA", "-Command", script], { windowsHide: true, timeout })
}

const SAVE_CLIPBOARD_PS = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$img = [System.Windows.Forms.Clipboard]::GetImage()
if ($null -eq $img) { exit 2 }
$img.Save('__DEST__', [System.Drawing.Imaging.ImageFormat]::Png)
`

/** Write the clipboard image to a PNG file. Returns false when the clipboard has no image. */
async function saveClipboardImage(dest: string): Promise<boolean> {
  try {
    await ps(SAVE_CLIPBOARD_PS.replace("__DEST__", escapePsSingleQuoted(dest)))
    return fs.existsSync(dest) && fs.statSync(dest).size > 0
  } catch (err) {
    const code = typeof err === "object" && err && "code" in err ? (err as { code?: number }).code : undefined
    if (code === 2) {
      return false
    }
    throw err
  }
}

const WAIT_CLIPBOARD_MS = 60_000

/**
 * Snipping Tool overlay writes the snip straight to the clipboard.
 * Launch it and poll the clipboard until an image appears (or timeout → cancel).
 */
export async function captureRegion(dest: string): Promise<boolean> {
  await ps("Start-Process 'ms-screenclip:'")
  const deadline = Date.now() + WAIT_CLIPBOARD_MS
  while (Date.now() < deadline) {
    if (await saveClipboardImage(dest)) {
      return true
    }
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  return false
}

const OCR_PS = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime] | Out-Null
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'
})[0]
function Await-Op($op, $type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  $task.Wait()
  $task.Result
}
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if ($null -eq $engine) { Write-Error 'no OCR engine for the user profile language'; exit 3 }
$file = Await-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync('__SRC__')) ([Windows.Storage.StorageFile])
$stream = Await-Op ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await-Op ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$result = Await-Op ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
$stream.Dispose()
Write-Output $result.Text
`

export async function ocrImageFile(imagePath: string): Promise<string> {
  const { stdout } = await ps(OCR_PS.replace("__SRC__", escapePsSingleQuoted(imagePath)), 120_000)
  return stdout.trimEnd()
}

export async function ocrClipboardImage(dest: string): Promise<string> {
  if (!(await saveClipboardImage(dest))) {
    throw new Error("no image on the clipboard — copy or capture a screenshot first")
  }
  return ocrImageFile(dest)
}
