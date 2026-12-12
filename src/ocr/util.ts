/** Pure helpers shared across OCR backends (unit-testable, no platform calls). */

/** One-line preview of grabbed text for the notification, capped at maxLen. */
export function previewText(text: string, maxLen = 120): string {
  const flat = text.replace(/\s+/g, " ").trim()
  if (flat.length <= maxLen) {
    return flat
  }
  return `${flat.slice(0, maxLen - 1)}…`
}

/** Escape a value for embedding in a single-quoted PowerShell string. */
export function escapePsSingleQuoted(value: string): string {
  return value.replace(/'/g, "''")
}
