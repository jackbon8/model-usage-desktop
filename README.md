# Model Usage Desktop

A cross-platform desktop widget for keeping AI model usage visible at a glance. Built with Tauri 2, React, TypeScript, Vite, and Rust.

## Current functionality

- Reads existing Claude Code or Codex CLI OAuth login locally (no login flow or token refresh)
- Queries the corresponding official usage endpoint directly from the Rust backend
- Displays available percentages for the 5-hour (H5) and weekly (W1) windows when provided by the service
- Refreshes automatically every five minutes and supports manual refresh
- Transparent, always-on-top Tauri window with rectangle/circle presentation modes
- Tokens stay in local credential files and are never sent to this app's servers

> Usage numbers come from official service responses. A provider may omit a window or change its response; the app reports that instead of inventing quota values. This first version supports Claude Code and Codex subscription OAuth only.

## Requirements

- Node.js 20+
- Rust stable toolchain
- Tauri 2 platform prerequisites: https://v2.tauri.app/start/prerequisites/

## Development

```bash
npm install
npm run tauri dev
```

Frontend-only preview:

```bash
npm run dev
```

The frontend-only preview cannot read local credentials and will show an explanatory message.

## Build

```bash
npm run tauri build
```

## Roadmap

- Add secure settings and refresh interval controls
- Add more providers through their supported official usage interfaces
- Add system-tray controls and launch-at-login preferences
- Explore native taskbar/menu-bar usage display per operating system
- Add automated tests and release builds

## License

MIT
