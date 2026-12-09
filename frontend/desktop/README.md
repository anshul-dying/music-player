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
    *(Add `libmpv-dev` when integrating `libmpv` for native audio playback.)*
  - **macOS:**
    - Xcode Command Line Tools: `xcode-select --install`
    - *(If using `libmpv` later: `brew install mpv`)*
  - **Windows:**
    - [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (with **Desktop development with C++** workload)
    - [WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (pre-installed on Windows 10/11)

---

## Quick Start

From the **monorepo root**:

```bash
# 1. Install all workspace dependencies
pnpm install

# 2. (Optional) Start the backend API if testing auth/library/lyrics
pnpm dev:api

# 3. Launch the Tauri desktop app in dev mode
pnpm dev:desktop
```

To build a production desktop bundle:
```bash
pnpm build:desktop
```

---

## macOS App

Build the macOS app on a Mac. Tauri can't produce a macOS bundle from Windows or Linux.

```bash
pnpm build:desktop
```

The build writes two bundles to `frontend/desktop/src-tauri/target/release/bundle/`:

- `macos/GaneGan.app`
- `dmg/GaneGan_<version>_<arch>.dmg`, where `<version>` is the app version from `tauri.conf.json` and `<arch>` is `aarch64` on Apple Silicon or `x64` on Intel.

To build one app that runs on both Apple Silicon and Intel Macs, add the Intel Rust target once, then run the universal build. It writes to `src-tauri/target/universal-apple-darwin/release/bundle/`.

```bash
rustup target add x86_64-apple-darwin
pnpm build:desktop:mac-universal
```

The DMG step uses Finder to lay out the disk image window. On the first build, macOS asks to let your terminal control Finder. Allow it in **System Settings > Privacy & Security > Automation**. In CI or a shell without a screen, set `CI=true` to skip the layout step.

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
> Using `@mp/player-core/native` avoids bundling browser `shaka-player` / MSE code when audio is handled natively in Rust (e.g., via `libmpv`), which avoids WebKitGTK/WebKit MSE inconsistencies on Linux and macOS.

---

## Architecture & What to Implement

1. **Audio Playback in Rust (`src-tauri/`)**
   - Avoid playing streams inside the OS WebView `<audio>` / MSE.
   - Stream audio URLs natively in Rust (e.g., using `libmpv` for Opus/AAC decoding, gapless playback, and loudness normalization) and expose playback commands (`audio_load`, `audio_play`, `audio_pause`, `audio_seek`, etc.) via Tauri `invoke`.
   - Wrap those Tauri commands in an `AudioDriver` implementation (`packages/player-core/src/drivers/types.ts`) on the TypeScript side.

2. **CORS-Free InnerTube Requests**
   - Either use a Rust HTTP command (`reqwest`) exposed via Tauri `invoke` or implement a `NetworkAdapter` (`packages/player-core/src/adapters/network.ts`) backed by Rust. No browser extension or `/api/yt` proxy is needed.

3. **OS Integrations**
   - System tray, global media keys / MPRIS (Linux), and Better Auth origins (`tauri://localhost`, `http://tauri.localhost` — already configured in `backend/api/src/auth.ts`).

---

## Repo Rules & Checks

Before committing or pushing changes, run from the **monorepo root**:

```bash
pnpm typecheck     # Typechecks all workspace packages including @mp/desktop
pnpm check:lines   # Enforces the 300-line maximum per source file
```

- **300-line limit:** Every `.ts`, `.tsx`, `.js`, `.jsx`, `.css` file must be `<= 300` lines (enforced by git pre-commit hook and `pnpm check:lines`).
- **UI policy:** All UI elements must use `@mp/dying` components and semantic tokens (see root `AGENTS.md`).
