# `@mp/mobile` — GaneGan Android / React Native App

React Native (Expo) mobile client for **GaneGan**, sharing core streaming logic and API contracts with the rest of the monorepo.

---

## Quick Start

From the **monorepo root** (not inside `frontend/mobile`):

```bash
# 1. Install all workspace dependencies
pnpm install

# 2. Start the backend API (if testing auth, playlists, likes, history, or lyrics)
pnpm dev:api

# 3. Build & run the Android dev client
pnpm android:mobile
```

> **Important:** Use a native Dev Client build (`pnpm android:mobile` / `npx expo run:android`), **not** Expo Go. `react-native-track-player` includes native Android (Media3/ExoPlayer) code that Expo Go does not bundle.

If you are running the API locally:
- **Android Emulator:** `http://10.0.2.2:4000`
- **Physical Device:** `http://<your-lan-ip>:4000`

Deep-link scheme is configured as `ganegan://` in `app.json` and allowed in `backend/api/src/auth.ts`.

---

## Monorepo Packages to Reuse

| Package | What to use it for |
| :--- | :--- |
| `@mp/player-core/native` | `PlayerEngine`, `NativeHttpAdapter`, InnerTube client, client-walk fallback, queue logic, and the `AudioDriver` interface. |
| `@mp/api-contract` | Shared Zod schemas and TypeScript types for playlists, likes, history, lyrics, and profile. |
| `@mp/observability` | Shared error classes and logging/telemetry utilities. |
| `packages/dying/src/tokens/tokens.json` | Color, spacing, and typography tokens to keep the visual style consistent with the web app. |

> **Do not import from `@mp/player-core` root** — use **`@mp/player-core/native`**. The root entry exports `shaka-player` and DOM-based audio drivers, which will fail to bundle in Metro.
>
> **Do not depend on `@mp/dying`** directly — its components target HTML/Tailwind CSS.

---

## Architecture & What to Implement

1. **Network (`NativeHttpAdapter`)**
   - Already implemented in `packages/player-core/src/adapters/network.ts` and exported from `@mp/player-core/native`.
   - React Native `fetch` has no browser CORS restrictions, so **no browser extension or `/api/yt` proxy is needed** on Android.

2. **Audio (`AudioDriver` via `react-native-track-player`)**
   - Implement the `AudioDriver` interface (`packages/player-core/src/drivers/types.ts`) using `react-native-track-player` (ExoPlayer/Media3) for background playback, lock-screen controls, and headphone/Bluetooth media buttons.

3. **Recommended Folder Structure**
   ```text
   frontend/mobile/
   ├── app/              # Expo Router screens (or src/screens)
   ├── src/
   │   ├── player/       # TrackPlayerAudioDriver + playback service
   │   ├── api/          # Fetch client for @mp/api using @mp/api-contract
   │   ├── stores/       # Zustand stores (player, queue, auth, library)
   │   ├── theme/        # Theme tokens mapped from packages/dying/src/tokens/tokens.json
   │   └── components/   # Native UI components
   ├── metro.config.js
   └── app.json
   ```

---

## Repo Rules & Checks

Before committing or pushing changes, run from the **monorepo root**:

```bash
pnpm typecheck     # Typechecks all workspace packages including @mp/mobile
pnpm check:lines   # Enforces the 300-line maximum per source file
```

- **300-line limit:** Every `.ts`, `.tsx`, `.js`, `.jsx` file in the repo must be `<= 300` lines (enforced by git pre-commit hook and `pnpm check:lines`). Split large files into smaller modules early.
