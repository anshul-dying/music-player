<div align="center">

<br/>
<br/>

<img src="logo/icon.svg" alt="GaneGan app icon" width="140" />

# GaneGan

### Ad-Free Web-First YouTube Music Client

<br/>

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge&labelColor=0d1117)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6.svg?style=for-the-badge&labelColor=0d1117)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-black.svg?style=for-the-badge&labelColor=0d1117)](https://nextjs.org/)
[![Fastify](https://img.shields.io/badge/Fastify-5-black.svg?style=for-the-badge&labelColor=0d1117)](https://fastify.dev/)
[![Package Manager](https://img.shields.io/badge/pnpm-10-f69220.svg?style=for-the-badge&labelColor=0d1117)](https://pnpm.io/)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/anshuldying)

<br/>

[**Features**](#features) · [**Architecture**](#architecture) · [**Quick Start**](#quick-start) · [**Browser Extension**](#browser-extension) · [**Deployment & Docs**](#deployment--docs) · [**Contributing**](#contributing) · [**Disclaimer**](#disclaimer) · [**License**](#license)

</div>

> [!IMPORTANT]
> GaneGan is an independent, clean-room music streaming client. It is not affiliated with, endorsed by, or connected to YouTube or Google LLC in any way. Media streams are delivered directly to the client browser without intermediary server storage or proxying.

---

<div align="center">

<h1><a id="features"></a>Features</h1>

<table>
  <tr>
    <td width="50%" valign="top">

#### Playback & Streaming Engine
- **Direct Client-to-CDN Streaming** — Audio byte ranges stream straight from `googlevideo.com` directly to the client browser via Shaka MSE, ensuring zero audio egress or server bottlenecks.
- **Ad-Free Playback & Autoplay Radio** — Play, search, and browse YouTube Music without ads, with infinite Up Next radio, automix filter chips, and consecutive-duplicate prevention.
- **Client Fallback Walk** — Robust InnerTube client resolution cycling through VISIONOS, WEB_REMIX, WEB, and MWEB endpoints with rolling URL recovery.
- **DASH Audio Delivery & Edge Offload** — Direct Opus (itag 251) and AAC (itag 140) playback with in-memory MPD generation, optional edge stream proxy offload, and hotlink/rate-limit protection.
- **Zero-Install Web Trial** — Immediate search and streaming out of the box with zero required plugins; companion extension prompted only for personalized library sync.

#### Design System & UX
- **Dying Design System (`@mp/dying`)** — Custom tokenized dark design system with Material 3 parity, dynamic OKLCH color, and a dev-only `/dying` component playground.
- **Desktop 3-Panel & Mobile PWA** — Ergonomic Spotify-grade navigation paired with Apple Music aesthetics, mobile bottom navigation, web manifest, and offline service worker.
- **Categorized Search & Discovery** — Dedicated filtering across Songs, Artists, Albums, and Playlists, plus full artist, album, and playlist views.
- **Synchronized Lyrics** — High-precision time-aligned auto-scrolling lyric display integrated with LRCLIB multi-provider resolution.

    </td>
    <td width="50%" valign="top">

#### Cloud Library & Personal Data
- **Centralized Authentication** — Better Auth supporting email/password, Google OAuth, email verification, and forgot/reset password flows (via Resend or dev console).
- **Cloud Library Sync** — Persistent playlists, liked tracks, and full listening history backed by PostgreSQL and Drizzle ORM.
- **Listening Analytics & Profile** — Personal `/profile` dashboard with listening stats, upgraded activity heatmap, and shareable stats card.
- **Spotify Library Import** — Import via Spotify OAuth PKCE or public playlist URLs, processed asynchronously by BullMQ queues and Redis workers.
- **Settings & Account Portability** — Dedicated `/settings` page with full JSON data export, account deletion, and guest-to-user migration on sign-in.

#### Extension & Connectivity
- **WXT MV3 Companion Bridge** — Lightweight browser extension providing scoped CORS/DNR header handling and a dedicated `/extension` setup page.
- **YouTube Session Authentication** — Automatic SAPISIDHASH signing using existing browser cookies for personal YouTube Music library sync.
- **Media Session API** — Native OS media controls, lock screen metadata, playback states, and track scrubbing.
- **Full Monorepo TypeScript Contracts** — End-to-end typed API communication between frontend, backend, and extension using Zod contracts.

    </td>
  </tr>
</table>

</div>

---

<div align="center">

<h1><a id="architecture"></a>Architecture</h1>

</div>

GaneGan is structured as a pnpm monorepo separating framework-agnostic audio playback, UI design primitives, web application layers, and backend services:

| Package | Path | Description |
|---|---|---|
| `@mp/web` | `frontend/app` | Next.js 15 App Router web client, PWA, and user interface |
| `@mp/extension` | `frontend/extension` | WXT Manifest V3 browser extension for YouTube session bridging and DNR header rules |
| `@mp/dying` | `packages/dying` | Tokenized dark design system, layout primitives, and UI components |
| `@mp/player-core` | `packages/player-core` | Headless playback engine, InnerTube client, and Shaka MSE audio driver |
| `@mp/api` | `backend/api` | Fastify REST API, Better Auth authentication, and user data routes |
| `@mp/worker` | `backend/worker` | BullMQ background worker for Spotify import and asynchronous jobs |
| `@mp/db` | `backend/db` | PostgreSQL database schemas, connection pooling, and Drizzle migrations |
| `@mp/api-contract` | `backend/shared` | Shared Zod schemas and request/response TypeScript contracts |

---

<div align="center">

<h1><a id="quick-start"></a>Quick Start</h1>

</div>

### Prerequisites

- Node.js >= 22
- pnpm 10 (`corepack enable`)
- Docker & Docker Compose (for PostgreSQL and Redis)

### 1. Clone & Install Dependencies

```bash
git clone git@github.com:anshul-dying/music-player.git
cd music-player
corepack enable
pnpm install
```

### 2. Configure Environment

Copy the example configuration to `.env.local` in the project root:

```bash
cp .env.example .env.local
```

### 3. Start Database Infrastructure

Launch the PostgreSQL and Redis containers:

```bash
pnpm db:up
pnpm db:migrate
```

*(Optional)* Open Drizzle Studio to inspect the database:

```bash
pnpm db:studio
```

### 4. Run Development Servers

Start the API, BullMQ worker, and Web frontend together with the helper script:

```bash
./start.sh
```

Or run each service individually in separate terminals:

```bash
# Terminal 1: Web Frontend (http://localhost:3000)
pnpm dev:web

# Terminal 2: API Service (http://localhost:4000)
pnpm dev:api

# Terminal 3: Background Worker
pnpm dev:worker
```

### Verification, Quality Gates & Load Testing

Run typechecking, linting, unit tests, the 300-line file length check, and production build:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm check:lines
pnpm build
```

For API and SSR load testing with `k6` (smoke, load, stress, spike, soak, and rate-limit suites), see [`k6/README.md`](k6/README.md):

```bash
./k6/run-all.sh
```

---

<div align="center">

<h1><a id="browser-extension"></a>Browser Extension</h1>

</div>

The optional GaneGan Companion Extension enables full YouTube Music account synchronization, private playlist playback, and transparent CORS handling via Manifest V3 Declarative Net Request (DNR). Users can also download and set up the extension directly from the in-app `/extension` page.

### Running Extension in Development

```bash
pnpm dev:ext
```

Load the resulting build from `frontend/extension/.output/chrome-mv3` into your browser:
1. Navigate to `chrome://extensions` in Chromium (or `about:debugging` in Firefox).
2. Enable **Developer mode**.
3. Select **Load unpacked** and choose the output directory.

### Packaging & Store Submission

To produce a production zip archive:

```bash
pnpm package:ext
```

The compiled archive will be placed in `frontend/app/public/downloads/ganegan-extension.zip`. For Chrome Web Store submission steps, see [`docs/CHROME_WEB_STORE.md`](docs/CHROME_WEB_STORE.md).

---

<div align="center">

<h1><a id="deployment--docs"></a>Deployment & Docs</h1>

</div>

- **Hosting & Cloud Migration**: See [`HOSTING.md`](HOSTING.md) for the \$0 free-tier deployment stack (Vercel, Render, Neon, Upstash) and AWS migration guide, or run `pnpm deploy` (`scripts/deploy.sh`).
- **Dying Design System**: Component APIs, tokens, and architecture specs live in [`docs/dying/`](docs/dying/DESIGN_SYSTEM.md).
- **Load Testing**: `k6` suite documentation and generated reports live in [`k6/README.md`](k6/README.md).

---

<div align="center">

<h1><a id="contributing"></a>Contributing</h1>

</div>

Contributions are welcome. Before opening a pull request, ensure your code adheres to project standards:

- **UI Standards**: All user interface elements must use `@mp/dying` components and tokens. Raw HTML inputs/buttons and arbitrary utility styles are prohibited.
- **File Length Enforcement**: All source files (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.css`) must remain strictly within the 300-line ceiling enforced by `pnpm check:lines`.
- **Validation**: Ensure `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` pass cleanly without warnings or errors.

---

<div align="center">

<h1><a id="disclaimer"></a>Disclaimer & Legal Notice</h1>

</div>

GaneGan is an independent, community-developed client application and is **not** affiliated with, endorsed by, or associated with Google LLC, YouTube, YouTube Music, or Spotify.

- **No Media Hosting**: GaneGan does not host, cache, duplicate, or distribute copyrighted media files. All playback streams are resolved directly between the user's browser client and upstream media endpoints.
- **Fair Use & API Research**: This software is developed solely for educational, research, and interoperability purposes. Users remain responsible for compliance with applicable local copyright legislation and platform terms of service.
- **Clean-Room Engineering**: This codebase is implemented from scratch with independent modular architecture and does not incorporate proprietary or viral third-party codebases.

---

<div align="center">

<h1><a id="license"></a>License</h1>

This project is open-source software licensed under the **[MIT License](./LICENSE)**.

---

### Support

If you find GaneGan useful, you can support its development here: [buymeacoffee.com/anshuldying](https://buymeacoffee.com/anshuldying)

</div>
