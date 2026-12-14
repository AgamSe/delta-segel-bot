# Segel-Bot Architecture & Design Decisions

This document explains how **Segel-Bot** works, the real-world classroom environment it is designed for, every protocol contract between components, and the key design decisions and pitfalls discovered during development.

---

## 1. Problem & Real-World Environment

Segel-Bot is an instant classroom announcement system ("Segel" / סגל = teaching staff) built for a specific, constrained deployment environment:

- **Air-gapped / offline local network (LAN):** No internet access on the server VM or student PCs. No external CDNs, no Google Fonts, no runtime downloads (`npm`, `apt`, `.NET` installers) on target machines.
- **Multiple teachers, shared student group:** Any teacher on the network opens `http://<vm-ip>` in a browser, signs in with a shared teacher password, and broadcasts announcements to all students or specific selected students. All connected teacher browsers stay synchronized in real time. Announcements intentionally do **not** display which teacher sent them.
- **Central Linux VM running Docker:** Production target is an offline **Ubuntu 20.04.1 LTS** VM (`glibc 2.31`) running **Docker 24.0.5** and **Docker Compose v2.20.2**, serving on **port 80** (`80:3847`). Because the VM is offline and may not have suitable cached base images, deployment uses a pre-built Docker image tarball (`docker load -i segel-bot-server.tar` + `docker compose up -d`).
- **Windows 10/11 student PCs with multiple user accounts:** Each student logs into their own Windows account on shared computers. The student agent must run silently at Windows boot for **every** user account (`C:\Program Files\SegelBot\` + `HKLM\Software\Microsoft\Windows\CurrentVersion\Run`), require zero setup from students, automatically identify each student by `machineName` and Windows `username`, and pop up an always-on-top window with a **Confirm** button (`אישור — קראתי ✓`) that closes the window and reports live confirmation counts back to teachers.
- **First-class Hebrew (RTL) + English support:** Full UTF-8 everywhere, automatic Hebrew/RTL script detection (`[\u0590-\u05FF]`), native Windows WPF `FlowDirection.RightToLeft`, and a bilingual Hebrew/English teacher dashboard.

---

## 2. System Architecture

```text
+-----------------------------------+       HTTP / WebSocket (/ws/teacher)       +----------------------------------------+
|  Teacher Browsers (1 or many)     | <========================================> |  Central Server (Port 80 -> 3847)      |
|  - Bilingual Hebrew/English UI    |   Auth: x-teacher-password-b64 / ?password |  - teacher-server/ (.NET 8, prod/VM)   |
|  - Served from server/public/     |                                            |    OR server/ (Node.js + TS, dev/test) |
|  - Live online list & confirms    |                                            |  - Atomic JSON store (data/)           |
|  - Target: All OR Selected PCs    |                                            |  - Optional UDP :3848 LAN discovery    |
+-----------------------------------+                                            +-------------------+--------------------+
                                                                                                     ^
                                                                                                     | WebSocket (/ws/student)
                                                                                                     | Auto-reconnect + keepalive
                                                                                 +-------------------+--------------------+
                                                                                 |  Student Windows PCs (Many)            |
                                                                                 |  - student-client/ (.NET 8 WPF .exe)   |
                                                                                 |  - System tray background agent        |
                                                                                 |  - Auto-starts at boot (HKLM\...\Run)  |
                                                                                 |  - Always-on-top RTL/LTR popup window  |
                                                                                 +----------------------------------------+
```

### Dual Server Implementations (Important!)

There are **two protocol-identical server implementations** in this repo:

1. **`teacher-server/` (.NET 8 ASP.NET Core — Production / Offline Target)**
   - Compiles to zero-dependency self-contained binaries (`win-x64` `.exe` or `linux-x64` binary) and the pre-built offline Docker tarball (`dist/vm-docker/segel-bot-server.tar`).
   - **Embeds `server/public/` (`index.html`, `styles.css`, `app.js`) directly inside the binary** via `<EmbeddedResource>` in `teacher-server/SegelBot.Server.csproj`.
2. **`server/` (Node.js 22 + TypeScript — Development & Automated Tests)**
   - Owns the **single source of truth** for the web dashboard (`server/public/`) and the automated integration test suite (`server/tests/server.test.ts` using `node:test`).
   - Can also run directly on a dev machine with `npm run dev` / `scripts/start-teacher.ps1`.

> **Rule of thumb:** Whenever you change any API route, WebSocket message shape, auth behavior, or store semantics, update **both** `server/src/` and `teacher-server/` so they remain 1:1 compatible, then rebuild the `.NET` binaries in `dist/`.

---

## 3. Repository & File Map

```text
Segel-Bot/
├── ARCHITECTURE.md                     # This document (system design, protocol, ADRs)
├── AGENTS.md                           # Concise onboarding guide & invariants for AI agents
├── README.md                           # User-facing setup & deployment guide
├── Dockerfile                          # Standard multi-stage .NET 8 Docker build (online)
├── docker-compose.yml                  # Standard port-80 Compose file
│
├── server/                             # Node.js + TS server, shared UI, automated tests
│   ├── public/                         # SINGLE SOURCE OF TRUTH for teacher web UI
│   │   ├── index.html                  # Bilingual Hebrew/English dashboard markup
│   │   ├── styles.css                  # Pure CSS (zero external CDN/fonts)
│   │   └── app.js                      # Vanilla JS client, WS sync, student selector, preview
│   ├── src/
│   │   ├── index.ts                    # HTTP + WS upgrade routing (/ws/student, /ws/teacher)
│   │   ├── config.ts                   # Env/file config, strong password generator, localhost check
│   │   ├── types.ts                    # Shared TypeScript protocol & model interfaces
│   │   ├── store.ts                    # Atomic JSON persistence (announcements.json, max 100)
│   │   ├── hub.ts                      # Live student/teacher connection hub & broadcast logic
│   │   ├── routes.ts                   # Express REST API & constant-time password auth
│   │   └── discovery.ts                # Optional UDP :3848 LAN auto-discovery responder
│   └── tests/server.test.ts            # Integration tests (Hebrew, passwords, UDP, targeting)
│
├── teacher-server/                     # Production standalone .NET 8 server (zero deps)
│   ├── SegelBot.Server.csproj          # Embeds ../server/public/* as EmbeddedResources
│   ├── Program.cs                      # Kestrel HTTP/WS + Minimal API endpoints
│   ├── Models/Models.cs                # JSON DTOs matching server/src/types.ts 1:1
│   └── Services/
│       ├── ServerConfig.cs             # Env/CLI/file config, constant-time auth, headless Linux
│       ├── AnnouncementStore.cs        # Thread-safe atomic JSON persistence
│       ├── ClassroomHub.cs             # ConcurrentDictionary WS hub (student + teacher)
│       └── LanDiscoveryService.cs      # Optional UDP :3848 BackgroundService
│
├── student-client/                     # Native Windows .NET 8 WPF background agent
│   ├── SegelBot.Student.csproj         # WinExe, UseWPF + UseWindowsForms (tray icon), zero NuGet
│   ├── App.xaml / App.xaml.cs          # Single-instance mutex, tray icon, popup lifecycle, CLI flags
│   ├── Config/ClientConfig.cs          # Loads config.json (exe dir -> ProgramData -> AppData)
│   ├── Models/ProtocolModels.cs        # Student WS protocol DTOs
│   ├── Services/
│   │   ├── ServerConnectionService.cs  # Auto-reconnecting ClientWebSocket + register/ack
│   │   ├── LanDiscoveryService.cs      # UDP :3848 broadcast discovery (when serverUrl="auto")
│   │   └── StartupManager.cs           # Registry startup helper (also handled directly by PS1)
│   ├── Utils/TextDirectionHelper.cs    # Auto Hebrew/Arabic RTL detection -> FlowDirection
│   └── Views/AnnouncementWindow.xaml*  # Always-on-top rounded card popup with Confirm button
│
├── deploy/vm/                          # Offline Linux VM & Docker deployment templates
│   ├── Dockerfile.tar                  # Used by build-docker-tar.ps1 (ubuntu:20.04 + libssl1.1)
│   ├── Dockerfile.offline              # Offline build using a local VM base image
│   ├── docker-compose.offline.yml      # Offline Compose v2 config (pull: false, port 80:3847)
│   ├── env.example                     # Template .env (single-quoted password)
│   └── segel-bot.service               # Fallback systemd unit to run directly on Ubuntu port 80
│
└── scripts/                            # Build, packaging, and installation scripts
    ├── build-student.ps1               # Publishes self-contained win-x64 SegelBotStudent.exe
    ├── build-teacher.ps1               # Publishes self-contained win-x64 SegelBotServer.exe
    ├── build-linux-server.ps1          # Publishes self-contained linux-x64 SegelBotServer
    ├── build-docker-tar.ps1            # Builds pre-built dist/vm-docker/segel-bot-server.tar
    ├── build-offline-bundle.ps1        # Builds both Windows teacher & student bundles
    ├── install-student.ps1             # Installs student exe + config.json + HKLM/HKCU Run key
    ├── install-all-users.bat           # Double-click UAC elevator -> install-student.ps1 -AllUsers
    ├── uninstall-student.ps1           # Stops process, removes HKCU/HKLM Run keys & files
    ├── setup-firewall.bat              # Double-click UAC elevator -> opens TCP 3847 & UDP 3848
    └── start-teacher.ps1               # Dev launcher for Node.js teacher server
```

> **Gitignored output directory (`dist/`):** All built artifacts (`dist/vm-docker/`, `dist/server-linux/`, `dist/teacher/`, `dist/student/`) and real deployment credentials (`.env`, `config.json` with classroom IP) stay strictly inside `dist/` and are **never committed to Git**.

---

## 4. Wire Protocol & API Specification

All messages are UTF-8 JSON.

### 4.1 Authentication (Teacher Endpoints Only)

- Controlled by `TEACHER_PASSWORD` (env var / `--password` CLI flag / `TEACHER_PASSWORD_FILE` / persisted `data/teacher-password.txt`; legacy `TEACHER_PIN` / `--pin` also accepted).
- When `ALLOW_LOCALHOST_NO_AUTH=false` (default in Docker/VM), **all** teacher endpoints require the password; when `true` (default for local single-PC mode), `127.0.0.1`/`::1` bypasses auth.
- Passwords support letters, numbers, and any symbols (including Unicode/UTF-8) and are compared in constant time (`crypto.timingSafeEqual` / `CryptographicOperations.FixedTimeEquals`).
- Accepted auth mechanisms:
  - REST header: `x-teacher-password-b64: <utf8-base64>` (preferred — avoids HTTP ISO-8859-1 header restrictions), or plain `x-teacher-password` / `x-teacher-pin`.
  - WebSocket query param: `/ws/teacher?password=<encodeURIComponent(password)>` (or legacy `?pin=...`).

### 4.2 REST API

| Method & Path | Auth | Purpose |
|---|---|---|
| `GET /api/health` | Public | Returns `{ ok, onlineStudents, activeAnnouncementId }` |
| `GET /api/auth/status` | Public | Returns `{ authorized, requiresPassword, isLocal }` |
| `POST /api/auth/verify` | Public | Body `{ password }`; returns `200 { authorized: true }` or `401` |
| `GET /api/state` | Teacher | Snapshot of `{ students, announcements, activeAnnouncementId, serverInfo }` |
| `POST /api/announcements` | Teacher | Broadcasts announcement (`title`, `message`, `priority`, `direction`, `requireConfirm`, `deliverToLateJoiners`, `targetMode`, `targetClientIds`) |
| `POST /api/announcements/:id/remind` | Teacher | Re-sends active announcement to online unconfirmed recipients (`{ resentCount }`) |
| `POST /api/announcements/:id/dismiss` | Teacher | Marks announcement inactive and closes popups on student PCs |
| `DELETE /api/announcements/history` | Teacher | Clears inactive history items (keeps active announcement if any) |

### 4.3 Student WebSocket (`/ws/student`)

- **Client → Server**
  - `{ "type": "register", "clientId": "pc-01::student", "machineName": "PC-01", "username": "student", "osVersion": "...", "appVersion": "1.0.0" }`
    - `clientId` is normalized to `machineName.toLower()::username.toLower()` so reconnecting students keep their identity and confirmation state without double-counting.
  - `{ "type": "delivered", "announcementId": "<uuid>" }` (popup opened on screen)
  - `{ "type": "confirm", "announcementId": "<uuid>" }` (student clicked Confirm button)
  - `{ "type": "ping" }`
- **Server → Client**
  - `{ "type": "registered", "clientId": "...", "serverTime": "<iso>" }`
  - `{ "type": "announcement", "announcement": { id, title, message, priority, direction, requireConfirm, createdAt } }`
  - `{ "type": "dismiss", "announcementId": "<uuid>" }`
  - `{ "type": "pong" }`

### 4.4 Teacher WebSocket (`/ws/teacher`)

- Server immediately pushes full state snapshot on connect and on every state mutation (student online/offline, new announcement, delivered, confirmed, dismiss, history clear):
  - `{ "type": "state", "students": [...], "announcements": [...], "activeAnnouncementId": "...|null", "serverInfo": { hostname, ips, port, discoveryPort, teacherPassword? } }`
  - `teacherPassword` is only included in `serverInfo` for local (`localhost`) teacher connections.
- Broadcasting full snapshots (rather than incremental diffs) guarantees multiple simultaneous teachers never drift out of sync.

### 4.5 UDP LAN Discovery (Optional, Local Single-PC Mode)

- Server listens on UDP `3848` when `ENABLE_DISCOVERY=true`.
- Student sends `SEGEL_BOT_DISCOVER` when `config.json` has `"serverUrl": "auto"`.
- Server replies with `{ "service": "segel-bot", "port": 3847, "hostname": "..." }`.
- In central VM/Docker mode, `ENABLE_DISCOVERY=false` and student `config.json` points explicitly to `http://<vm-ip>`.

### 4.6 Persistence (`data/announcements.json`)

- Atomic write pattern (`announcements.json.tmp` → rename/overwrite) prevents corruption on crash or power loss.
- Keeps the latest 100 announcements. No SQL database or native bindings needed.

---

## 5. Key Design Decisions & Lessons Learned

This section captures the architectural choices made during development and real bugs encountered and fixed so future contributors don't reintroduce them.

### ADR-1: Native .NET 8 WPF Student Agent (Zero External Dependencies)
- **Choice:** Build the student client in C# / .NET 8 WPF published as a single-file self-contained `win-x64` `.exe` with **zero NuGet dependencies**.
- **Why:** Native Windows `FlowDirection.RightToLeft` renders Hebrew cleanly on Windows 10/11 without Electron bloat; zero runtime installation is needed on offline student PCs; `UseWindowsForms=true` provides a clean system tray `NotifyIcon` while `ShutdownMode="OnExplicitShutdown"` keeps the agent running after popups close.
- **Note:** Because both WPF and WinForms namespaces are enabled, qualify ambiguous types (`System.Windows.FlowDirection`, `System.Windows.Application`, `WinForms = System.Windows.Forms`).

### ADR-2: Zero-Dependency Standalone .NET 8 Teacher Server + Embedded Dashboard
- **Choice:** Added `teacher-server/` (.NET 8 ASP.NET Core) alongside the original Node.js `server/`, embedding `server/public/*` directly as `<EmbeddedResource>` files.
- **Why:** The user's offline network cannot install Node.js or pull npm packages. Embedding `server/public/` preserves a single source of truth for the UI while letting the server ship as a single self-contained Windows `.exe`, Linux binary, or Docker image with zero external files.

### ADR-3: Pre-Built Docker Tarball (`segel-bot-server.tar`) with `libssl1.1` Baked In
- **Context & Bug Discovered:** Initially, `Dockerfile.offline` packaged the self-contained `linux-x64` binary on top of plain `ubuntu:20.04`. HTTP requests and password login worked, **but opening any WebSocket (`/ws/teacher` or `/ws/student`) immediately crashed the server with `No usable version of libssl was found`**.
- **Root Cause:** ASP.NET Core's RFC 6455 WebSocket handshake computes `Sec-WebSocket-Accept` using `SHA1`, which delegates to native `libssl` on Linux. The bare `ubuntu:20.04` Docker image omits `libssl1.1`.
- **Fix:** Created `deploy/vm/Dockerfile.tar` which installs `libssl1.1` on `ubuntu:20.04`, and `scripts/build-docker-tar.ps1` which builds (`--platform linux/amd64 --provenance=false`) and exports a ready-to-load `dist/vm-docker/segel-bot-server.tar` (loaded on the offline VM with `docker load -i segel-bot-server.tar` — zero `docker build` or cached base images required on the VM).
- **Important Compatibility Note:** Do **not** try to install Ubuntu 22.04's `libssl3` `.deb` inside an Ubuntu 20.04 container (`libssl3` requires `glibc >= 2.34`; Ubuntu 20.04 has `glibc 2.31`). Always use `libssl1.1` on Ubuntu 20.04. (If ever debugging on an Ubuntu 20.04 host whose container lacks `libssl1.1`, bind-mounting `/usr/lib/x86_64-linux-gnu/libssl.so.1.1` and `libcrypto.so.1.1` read-only from the Ubuntu 20.04 host works as an emergency workaround.)

### ADR-4: `DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1` and Root Container User
- **Why:** Setting `InvariantGlobalization=true` / `DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1` removes the `libicu` native dependency inside minimal Linux containers. Running the container as `root` ensures host bind-mounts (`./data:/app/data`) are writable out of the box on Ubuntu without UID/permission mismatches.

### ADR-5: PowerShell Direct Registry Registration (Avoiding `WinExe` `$LASTEXITCODE` Bug)
- **Context & Bug Discovered:** `scripts/install-student.ps1` originally ran `& $TargetExe --install-startup-all` and checked `if ($LASTEXITCODE -ne 0)`. Because `SegelBotStudent.exe` is a Windows GUI (`WinExe`) app, Windows PowerShell does not wait for it or populate `$LASTEXITCODE`, leaving `$LASTEXITCODE` as `$null` (`$null -ne 0` evaluated to `true` and aborted installation).
- **Fix:** `install-student.ps1` writes the startup entry directly via PowerShell `Set-ItemProperty` on `HKLM:\Software\Microsoft\Windows\CurrentVersion\Run` (with `-AllUsers`, elevated via `install-all-users.bat`) or `HKCU:\...\Run`.
- **Critical Safety Invariant:** Always guard `New-Item -Path $RegPath -Force` with `if (-not (Test-Path $RegPath))`! Calling `New-Item -Force` on an existing `Run` key would **wipe** other Windows startup entries.

### ADR-6: Runtime-Editable `config.json` for Student PCs
- **Choice:** `install-student.ps1` reads the `config.json` sitting alongside it if `-ServerUrl` is not passed on the CLI.
- **Why:** Changing the server VM IP on an offline network only requires editing plain-text `dist/student/config.json` before double-clicking `install-all-users.bat` — no `.NET` rebuild needed.
- **URL Port Rule (`ClientConfig.cs`):** `http://192.168.1.50` (no explicit port) resolves via `UriBuilder` to port **80** (`ws://192.168.1.50:80/ws/student`), whereas `http://127.0.0.1:3847` preserves port **3847**. When running `SegelBotServer` directly (outside Docker Compose), default port is `3847`; inside `docker-compose.yml`, host port `80` maps to container port `3847`.

### ADR-7: Full Teacher Password with Special Characters (`$`, `#`, Symbols)
- **Choice:** Upgraded from a 6-digit numeric PIN to a full password (letters, numbers, symbols, up to 128 chars) with constant-time comparison and UTF-8 Base64 header encoding (`x-teacher-password-b64`).
- **Docker Compose `.env` Gotcha:** In Docker Compose `.env` files, passwords containing `$` or `#` must be wrapped in **single quotes** (`TEACHER_PASSWORD='...'`) so Compose preserves them literally instead of attempting variable interpolation. Note that `docker run --env-file` does **not** strip single quotes — only `docker compose` does!

### ADR-8: Targeted Announcements (`targetMode: "all" | "selected"`)
- **Choice:** Teachers can toggle between **All Students** and **Selected Students** (checking student cards in the sidebar with live search + removable chips).
- **Semantics:**
  - `targetMode === "all"`: Sent to all online students; optionally delivered to late-joining students who boot later (`deliverToLateJoiners`).
  - `targetMode === "selected"`: Sent **only** to `targetClientIds`; `deliverToLateJoiners` is forced `false`; unselected late-joiners never receive it; `remind` only reminds unconfirmed recipients in `targetClientIds`; disconnected selected recipients still receive it if they reconnect before confirming.

### ADR-9: Single Active Announcement + Strict Confirm Lock
- **Choice:** One active announcement at a time; sending a new announcement automatically sends `dismiss` for any previous active announcement so popups never pile up uncontrollably on student screens.
- **Confirm Lock:** When `requireConfirm: true` (default), the popup hides its `✕` button and cancels `OnClosing` (`Alt+F4`) until the student clicks Confirm or the teacher clicks Dismiss.

### ADR-10: Git Hygiene & Secret Isolation
- Conventional Commits (`feat(...)`, `fix(...)`, `chore(...)`, `docs(...)`) on `main`.
- Real classroom IPs and passwords live **only** in gitignored `dist/` (`dist/vm-docker/.env`, `dist/student/config.json`) — never committed to Git.

---

## 6. Common Build, Test & Verification Commands

```powershell
# 1. Run Node.js server build + automated integration tests (4 tests)
cd server
npm run build
npm test

# 2. Rebuild self-contained Windows student popup client -> dist/student/
.\scripts\build-student.ps1 -ServerUrl "http://<vm-ip>"

# 3. Rebuild self-contained Linux server binary -> dist/server-linux/
.\scripts\build-linux-server.ps1

# 4. Rebuild pre-built offline Docker image tarball -> dist/vm-docker/
#    (Requires WSL Docker or local Docker; includes libssl1.1)
.\scripts\build-docker-tar.ps1 -Password '<teacher-password>' -Port 80

# 5. Rebuild standalone Windows teacher server -> dist/teacher/
.\scripts\build-teacher.ps1

# 6. Preview a Hebrew popup locally without any server
.\dist\student\SegelBotStudent.exe --test-popup
```
