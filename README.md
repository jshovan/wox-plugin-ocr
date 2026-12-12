# wox-plugin-ocr

[Wox v2](https://www.woxlauncher.com/) plugin that copies text out of screenshots.

Type `ocr` in Wox:

| Result                  | What it does                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| **Grab screen region**  | Opens an interactive region picker — drag a box around text → text is copied to the clipboard |
| **OCR clipboard image** | Reads the image already on the clipboard → copies its text to the clipboard                   |

The recognized text is copied to the clipboard and a short preview is shown as a notification. Empty results say so instead of copying nothing.

## Platforms

| OS      | Region capture                             | Clipboard image           | OCR engine                                              |
| ------- | ------------------------------------------ | ------------------------- | ------------------------------------------------------- |
| macOS   | `screencapture -i`                         | pasteboard (Swift helper) | Apple Vision (`VNRecognizeTextRequest`) — most accurate |
| Windows | Snipping Tool overlay (`ms-screenclip:`)   | `Clipboard.GetImage()`    | `Windows.Media.Ocr` (WinRT, via PowerShell)             |
| Linux   | `gnome-screenshot` / `spectacle` / `scrot` | `wl-paste` / `xclip`      | `tesseract` (must be installed)                         |

## Prerequisites

- [Wox v2](https://www.woxlauncher.com/) ≥ 2.0 and Node.js ≥ 20 (Wox uses the system Node host)
- pnpm (`npm install -g pnpm`)
- **macOS:** Xcode Command Line Tools (`xcode-select --install`) — the Vision helper is compiled once on first use into `~/Library/Caches/wox-plugin-ocr/`
- **Linux:** `tesseract`, plus a screenshot tool and a clipboard tool from the table above
- **Windows:** untested — follows the standard WinRT interop pattern; please open an issue if it misbehaves

### macOS Screen Recording permission

The first region capture may trigger a Screen Recording permission prompt. Grant it for Wox (System Settings → Privacy & Security → Screen Recording) or the picker will fail with a permission error.

## Install

### From a release

Download `wox.plugin.wox-plugin-ocr.wox` from Releases and double-click it (or drag it onto Wox) to install.

### From source

```bash
git clone https://github.com/jshovan/wox-plugin-ocr
cd wox-plugin-ocr
make install    # pnpm deps once
make deploy     # build + install to ~/.wox/wox-user/plugins/<id>/ + restart Wox
```

Then type `ocr` in Wox.

## Develop

```bash
make build   # lint + format + ncc bundle → dist/
make test    # jest
make package # produces wox.plugin.wox-plugin-ocr.wox
```

The macOS OCR helper lives at `assets/macos-ocr.swift` and ships inside the plugin directory; the plugin recompiles it whenever the shipped source is newer than the cached binary.

## License

MIT
