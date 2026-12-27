# CharGenUI Companion Sync (Lumiverse Spindle Extension)

A native **Lumiverse Spindle** (`spindle.json`) extension that connects Lumiverse to your local **CharGenUI** instance (`http://localhost:3333`) for live `.charx` (Character Card V3) importing and auto-syncing.

## Features
- **Spindle Native**: Uses `spindle.json` with `characters` and `cors_proxy` permissions, an isolated Bun backend (`dist/backend.js`), and browser frontend (`dist/frontend.js`).
- **Live WebSocket Auto-Sync**: Listens to `ws://localhost:3333/api/ipc/ws` for `card_updated`, `avatar_updated`, and `library_updated` events and automatically re-syncs tracked cards.
- **Library Manager**: Browse `/api/library`, import `.charx` bundles, re-sync, or unlink tracked characters.

## Installation
1. In **Lumiverse**, install the extension from:
   ```
   https://github.com/sca255/chargenui-lumiverse-sync
   ```
2. Grant the requested `characters` and `cors_proxy` permissions when prompted.
3. Ensure **CharGenUI** is running on `http://localhost:3333`.
