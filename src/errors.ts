import type { Context, PublicAPI } from "@wox-launcher/wox-plugin"

/** Log the error and toast it so the user sees what failed. */
export async function reportError(api: PublicAPI, ctx: Context, message: string): Promise<void> {
  const text = message.trim() || "Something went wrong."
  try {
    await api.Log(ctx, "Error", text)
  } catch {
    // ignore
  }
  try {
    await api.Notify(ctx, text)
  } catch {
    // ignore
  }
}
