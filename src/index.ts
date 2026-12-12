import type { Context, Plugin, PluginInitParams, PublicAPI, Query, Result } from "@wox-launcher/wox-plugin"
import { reportError } from "./errors"
import { captureRegion, ocrClipboardImage, ocrImageFile, scratchDir, scratchFile } from "./ocr"
import { previewText } from "./ocr/util"

let api: PublicAPI
let pluginDir = ""

const icon = { ImageType: "relative", ImageData: "images/app.svg" } as const

/** Copy text to the clipboard and toast a short preview. */
async function copyAndNotify(ctx: Context, text: string): Promise<void> {
  const trimmed = text.trim()
  if (!trimmed) {
    await api.Notify(ctx, "OCR finished — no text found in the image")
    return
  }
  await api.Copy(ctx, { type: "text", text: trimmed })
  const lines = trimmed.split(/\r?\n/).filter(Boolean).length
  const suffix = lines > 1 ? ` (${lines} lines)` : ""
  await api.Notify(ctx, `Copied ${trimmed.length} chars${suffix}: ${previewText(trimmed)}`)
}

async function grabRegion(ctx: Context): Promise<void> {
  const dest = scratchFile(scratchDir(), "region")
  const captured = await captureRegion(dest)
  if (!captured) {
    await api.Notify(ctx, "Screenshot cancelled")
    return
  }
  const text = await ocrImageFile(dest, pluginDir)
  await copyAndNotify(ctx, text)
}

async function grabClipboard(ctx: Context): Promise<void> {
  const text = await ocrClipboardImage(pluginDir, scratchDir())
  await copyAndNotify(ctx, text)
}

function ocrResult(title: string, subTitle: string, run: (ctx: Context) => Promise<void>): Result {
  return {
    Title: title,
    SubTitle: subTitle,
    Icon: icon,
    Score: 100,
    Actions: [
      {
        Name: "Copy text",
        IsDefault: true,
        // Let Wox hide first so it is not in the way of the region picker.
        PreventHideAfterAction: false,
        Action: async (ctx: Context) => {
          try {
            await run(ctx)
          } catch (err) {
            await reportError(api, ctx, `OCR error: ${err instanceof Error ? err.message : String(err)}`)
          }
        }
      }
    ]
  }
}

export const plugin: Plugin = {
  init: async (ctx: Context, initParams: PluginInitParams) => {
    api = initParams.API
    pluginDir = initParams.PluginDirectory
    await api.Log(ctx, "Info", `OCR Text Grab initialized from ${pluginDir}`)
  },

  query: async (_ctx: Context, query: Query): Promise<Result[]> => {
    const search = (query.Search ?? "").trim().toLowerCase()
    const results = [
      ocrResult("Grab screen region", "Drag a box around text on screen → copy it to the clipboard", grabRegion),
      ocrResult("OCR clipboard image", "Copy text out of the image currently on the clipboard", grabClipboard)
    ]
    if (!search) {
      return results
    }
    const matches = results.filter(r => r.Title.toLowerCase().includes(search))
    return matches.length > 0 ? matches : results
  }
}
