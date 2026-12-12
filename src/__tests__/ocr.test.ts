import { pickCaptureTool } from "../ocr/linux"
import { escapePsSingleQuoted, previewText } from "../ocr/util"

describe("previewText", () => {
  it("collapses whitespace and newlines into one line", () => {
    expect(previewText("hello\n  world\t!")).toBe("hello world !")
  })

  it("truncates long text with an ellipsis", () => {
    const text = "x".repeat(200)
    const preview = previewText(text, 120)
    expect(preview.length).toBe(120)
    expect(preview.endsWith("…")).toBe(true)
  })

  it("keeps short text intact", () => {
    expect(previewText("short", 120)).toBe("short")
  })
})

describe("escapePsSingleQuoted", () => {
  it("doubles single quotes", () => {
    expect(escapePsSingleQuoted("it's")).toBe("it''s")
  })
})

describe("pickCaptureTool", () => {
  const all = () => true
  const none = () => false

  it("prefers gnome-screenshot", () => {
    expect(pickCaptureTool(all)?.command).toBe("gnome-screenshot")
  })

  it("falls back through the list", () => {
    const onlyScrot = (tool: string) => tool === "scrot"
    expect(pickCaptureTool(onlyScrot)?.command).toBe("scrot")
  })

  it("returns undefined when nothing is installed", () => {
    expect(pickCaptureTool(none)).toBeUndefined()
  })
})
