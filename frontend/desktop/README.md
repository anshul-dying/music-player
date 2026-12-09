# `@mp/desktop` — GaneGan Desktop App (Tauri v2 + Rust)

Cross-platform desktop client (Windows, Linux, macOS) built with **Tauri v2**, **Rust**, **React + Vite**, and `@mp/dying`.

---

## Prerequisites

- **Node.js >= 22** & **pnpm 10**
- **Rust toolchain** (`rustup` / `cargo`)
- **OS-specific dependencies:**
  - **Linux (Ubuntu / Pop!_OS):**
    ```bash
    sudo apt update && sudo apt install -y \
      libwebkit2gtk-4.1-dev build-essential curl wget file \
      libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
    ```
    The app plays audio through libmpv, so also install `libmpv-dev`.
  - **macOS:**
    - Xcode Command Line Tools: `xcode-select --install`
    - libmpv, for audio playback: `brew install mpv`
    - dylibbundler, only to package the app for other Macs: `brew install dylibbundler`
  - **Windows:**
    - [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (with **Desktop development with C++** workload)
    - [WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (pre-installed on Windows 10/11)
    - libmpv, for audio playback. The Windows build is not set up yet. It needs a Windows build of libmpv: `src-tauri/build.rs` must add the folder that holds `mpv.lib` to the linker search path (it only does this for Homebrew on macOS today), and the bundle must ship `libmpv-2.dll` next to `GaneGan.exe`.

---

## Quick Start

From the **monorepo root**:

```bash
# 1. Install all workspace dependencies
pnpm install

# 2. Launch the Tauri desktop app in dev mode
pnpm dev:desktop
```

To build a production desktop bundle:
```bash
pnpm build:desktop
```

---

## macOS App

Build the macOS app on a Mac. Tauri can't produce a macOS bundle from Windows or Linux.

To build an app you can give to other Macs, run:

```bash
pnpm package:desktop:mac
```

The script in `scripts/package-macos.sh` builds the app and copies libmpv with its Homebrew dependencies into `GaneGan.app/Contents/Frameworks`. It then signs the app ad-hoc and wraps it in a disk image. It writes:

- `src-tauri/target/release/bundle/macos/GaneGan.app`
- `src-tauri/target/release/bundle/dmg/GaneGan_<version>_<arch>.dmg`, where `<version>` is the app version from `tauri.conf.json` and `<arch>` is `aarch64` on Apple Silicon or `x64` on Intel.

The script stops with an error if any bundled file still loads a library from `/opt/homebrew` or `/usr/local`.

`pnpm build:desktop` also builds the app, but it links libmpv from Homebrew. That app runs only on a Mac with `brew install mpv`.

Homebrew installs libmpv for one architecture, so the app runs only on the architecture of the Mac that built it. Build on an Intel Mac to get an Intel app.

The DMG step of `pnpm build:desktop` uses Finder to lay out the disk image window. On the first build, macOS asks to let your terminal control Finder. Allow it in **System Settings > Privacy & Security > Automation**, or set `CI=true` to skip the layout step. `pnpm package:desktop:mac` uses `hdiutil` and doesn't need Finder.

### Signing

`src-tauri/tauri.macos.conf.json` signs the app ad-hoc (`"signingIdentity": "-"`). Tauri merges this file into `tauri.conf.json` only on macOS builds. An ad-hoc signed app runs on the Mac that built it. Other Macs block it as coming from an unidentified developer. To open it there, try to open the app once, then click **Open Anyway** in **System Settings > Privacy & Security**.

For a public release, replace `"-"` with your Developer ID Application identity and set the notarization variables (`APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`) before you build.

### Window behavior

On macOS the app follows Apple Music: the close button and **Cmd+W** hide the window and the app keeps running. Click the Dock icon to show the window again. **Cmd+Q** quits. The code lives in `src-tauri/src/macos.rs`.

---

## Monorepo Packages to Reuse

| Package | What to use it for |
| :--- | :--- |
| `@mp/dying` | All UI components, layout primitives, and theme tokens (`@mp/dying/theme.css`). |
| `@mp/player-core/native` | `PlayerEngine`, InnerTube client, client-walk fallback, queue logic, and the `AudioDriver` / `NetworkAdapter` interfaces. |
| `@mp/api-contract` | Shared Zod schemas and TypeScript types for playlists, likes, history, lyrics, and profile. |
| `@mp/observability` | Shared error classes and logging/telemetry utilities. |

> **Why `@mp/player-core/native` instead of `@mp/player-core`?**
> Audio plays through libmpv in Rust, so the app has no use for the browser `shaka-player` / MSE code in `@mp/player-core`. Leaving it out also avoids WebKitGTK/WebKit MSE inconsistencies on Linux and macOS.

---

## How it works

The app talks to YouTube Music directly. It needs no server, browser extension or `/api/yt` proxy.

1. **Requests.** `src/lib/http.ts` sends InnerTube requests through `tauri-plugin-http`, so they leave from Rust and CORS never applies. YouTube answers 403 to the webview's own `Origin` header, so the adapter sends the YouTube Music origin and a browser `User-Agent` instead. The allowed hosts are listed in `src-tauri/capabilities/default.json`.
2. **Streams.** `@mp/player-core` resolves each song with the `VISIONOS` client only (`src/lib/engine.ts`). mpv needs a stream URL it can download whole. `WEB_REMIX` only offers SABR streams, and `IOS` URLs return 403 after the first MiB without a PO token. `src/lib/streamPick.ts` takes the Opus stream out of the engine's DASH manifest, and `src/lib/userAgents.ts` matches the `User-Agent` to the client named in the URL's `c` parameter.
3. **Audio.** `src-tauri/src/audio/` wraps libmpv with the `libmpv2` crate and exposes the `audio_load`, `audio_play`, `audio_pause`, `audio_seek`, `audio_set_volume`, `audio_set_speed` and `audio_stop` commands. mpv's state comes back to the webview as `audio` events. `src/lib/mpvDriver.ts` turns both into the `AudioDriver` interface the engine expects.
4. **UI.** `src/views/` holds the Home, Explore, Search, Album, Artist and Playlist pages, built from `@mp/dying` components. `src/stores/` holds the player state (zustand, fed by engine events) and a back and forward stack for navigation.

Playing a single song starts a radio: the queue fills with YouTube Music's up-next list for that song.

Some labels block their music videos for every client that gives a whole-file URL. When a song can't start, `src/stores/playbackRecovery.ts` looks for the same title by the same artists under another videoId, usually the audio-only Song upload, and plays that instead. If there is none, the app shows a message and skips to the next song.

Keyboard shortcuts: **Space** plays or pauses, **Cmd+Right** and **Cmd+Left** skip, **Cmd+[** and **Cmd+]** go back and forward, and **Cmd+K** focuses search.

Not built yet: media keys, Now Playing in Control Center, sign-in and the library.

---

## Repo Rules & Checks

Before committing or pushing changes, run from the **monorepo root**:

```bash
pnpm typecheck                      # Typechecks all workspace packages including @mp/desktop
pnpm --filter @mp/desktop test      # Unit tests for stream picking, user agents and routes
pnpm check:lines                    # Enforces the 300-line maximum per source file
```

- **300-line limit:** Every `.ts`, `.tsx`, `.js`, `.jsx`, `.css` file must be `<= 300` lines (enforced by git pre-commit hook and `pnpm check:lines`).
- **UI policy:** All UI elements must use `@mp/dying` components and semantic tokens (see root `AGENTS.md`).
