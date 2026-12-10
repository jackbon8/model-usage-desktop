# Model Usage Desktop

A cross-platform desktop widget for keeping AI model usage visible at a glance. Built with Tauri 2, React, TypeScript, Vite, and Rust.

> 当前为可运行的 UI 骨架：用量数据使用示例值。真实平台数据源、系统托盘/任务栏集成和自动更新将在后续迭代接入。

## Features in this scaffold

- Transparent, always-on-top Tauri desktop window
- H5 and W1 usage cards with reset-time labels
- Switch between rectangular and circular display modes
- Compact floating-widget layout with a refresh control
- Responsive React + TypeScript frontend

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

## Build

```bash
npm run tauri build
```

## Project structure

```text
src/                 React UI
src-tauri/            Tauri and Rust application
  capabilities/       Tauri v2 permissions
  src/                Rust entry point
```

## Roadmap

- Add provider adapters for supported model-usage sources
- Securely store credentials using the operating-system keychain
- Add system-tray controls and launch-at-login preferences
- Explore native taskbar/menu-bar usage display per operating system
- Add settings, localization, and automated tests

## License

MIT
