# CLI Proxy Unified Center

Unified Web UI for **CLI Proxy API Management Center** + **CliproxyAccountCleaner**.

[中文说明](README_CN.md)

## Introduction

This repository packages the two projects into one deployable web application:

- **Management Center UI** remains the primary React/Vite frontend.
- **CliproxyAccountCleaner** is integrated as a new **Cleaner** page.
- The cleaner backend can now directly serve the built frontend `dist/`, so one Python service can expose the unified UI.
- The Cleaner page uses the Management Center visual style instead of the original standalone HTML page.

## Added Features

- Cleaner page inside the Management Center sidebar
- Unified React UI for:
  - 401 invalid account checks
  - quota checks
  - check-all workflows
  - standby / closed account operations
  - delete invalid 401 accounts
  - auto-scan controls
- Cleaner progress panel and account table in the same UI style
- Vite development proxy for `/api` -> `http://127.0.0.1:8766`
- Cleaner backend support for serving the built frontend bundle

## Project Structure

```text
/                       React frontend (Management Center based)
/backend/cliproxy_cleaner
                        Python cleaner backend (CliproxyAccountCleaner based)
/dist                   Built frontend bundle served by cleaner backend
```

## Quick Start

> Requirement: the cleaner backend needs **Python 3.10+**. If your default `python3` is 3.9, use `python3.11` or `python3.12` instead.

### 1. Install frontend dependencies

```bash
npm install
```

### 2. Install backend dependencies

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ./backend/cliproxy_cleaner
```

### 3. Build the unified frontend

```bash
npm run build
```

### 4. Start the unified web app

```bash
python3 backend/cliproxy_cleaner/CliproxyAccountCleaner.py --web --host 127.0.0.1 --port 8766 --no-browser
```

Then open:

- [http://127.0.0.1:8766/](http://127.0.0.1:8766/)
- Cleaner page: [http://127.0.0.1:8766/#/cleaner](http://127.0.0.1:8766/#/cleaner)

> The Management Center pages still connect to your configured CLI Proxy management API (for example `http://127.0.0.1:8317`).

## Development Mode

Run the cleaner backend first:

```bash
python3 backend/cliproxy_cleaner/CliproxyAccountCleaner.py --web --host 127.0.0.1 --port 8766 --no-browser
```

Then run the frontend dev server:

```bash
npm run dev
```

Open the Vite address and use `#/cleaner`.
The dev server proxies `/api/*` requests to `http://127.0.0.1:8766`.

## Upstream Projects

- [CLI Proxy API Management Center](https://github.com/router-for-me/CLI-Proxy-API-Management-Center)
- [CliproxyAccountCleaner](https://github.com/HsMirage/CliproxyAccountCleaner)

## Statement / Disclaimer

- This repository is an integration project for self-hosted or authorized environments.
- Please verify that your target systems, credentials, and management endpoints are within your authorized scope before use.
- The cleaner backend code retains its upstream **non-commercial** license terms.
- No warranty is provided. Review the applicable licenses before redistribution or modification.

## License Notice

This repository contains mixed-license code:

- Frontend / integration layer outside `backend/cliproxy_cleaner/`: **MIT** (`LICENSE.frontend-MIT`)
- Cleaner backend inside `backend/cliproxy_cleaner/`: **CliproxyAccountCleaner Non-Commercial License** (`backend/cliproxy_cleaner/LICENSE`)

There is **no single uniform license** for the entire repository.
