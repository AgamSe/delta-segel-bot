# AGENTS.md — Context & Rules for AI Coding Assistants

Read this first before making changes to **Segel-Bot**. For full protocol specs, deployment details, and architectural rationale, see [ARCHITECTURE.md](ARCHITECTURE.md).

## Project Summary

**Segel-Bot** is an offline-capable classroom announcement system with full **Hebrew (RTL)** and English support:
- **Teachers** open a web dashboard on a central **Ubuntu 20.04.1 LTS Docker VM (port 80)**, log in with a shared password, and send popups to **all students** or **selected connected students**, tracking live confirmations.
- **Students** run a silent native Windows 10/11 `.NET 8 WPF` background agent (`SegelBotStudent.exe`) installed for **all Windows accounts at boot** (`C:\Program Files\SegelBot\` + `HKLM\...\Run`). It pops up an always-on-top Hebrew/English window with a Confirm button.

## Critical Invariants (Do Not Break)

1. **Dual-Server Parity:**
   - Production uses `teacher-server/` (.NET 8 ASP.NET Core).
   - Development & automated tests use `server/` (Node.js + TypeScript).
   - Any change to REST routes, WebSocket messages, auth, or announcement semantics **must be applied to both `server/src/` and `teacher-server/`**.
2. **Single Source of Truth for the Web UI:**
   - Edit UI files ONLY in `server/public/` (`index.html`, `styles.css`, `app.js`).
   - `teacher-server/SegelBot.Server.csproj` embeds `../server/public/*` directly as `<EmbeddedResource>`.
   - **Zero external CDNs/fonts/scripts** — the dashboard runs on an air-gapped offline network.
   - If you add a new static asset in `server/public/`, also register it in `teacher-server/SegelBot.Server.csproj` and `teacher-server/Program.cs`.
3. **Offline Docker Tarball Needs `libssl1.1`:**
   - `deploy/vm/Dockerfile.tar` installs `libssl1.1` on `ubuntu:20.04` because ASP.NET Core WebSocket SHA-1 handshakes crash without it (`No usable version of libssl was found`). Never drop `libssl1.1` from `Dockerfile.tar`.
   - Target VM is **Ubuntu 20.04 (`glibc 2.31`)** — do not use Ubuntu 22.04 `libssl3` packages in Ubuntu 20.04 containers.
4. **PowerShell Student Installer (`scripts/install-student.ps1`):**
   - Keep Windows startup registration implemented directly via PowerShell `Set-ItemProperty` (do **not** invoke the `WinExe` GUI binary and check `$LASTEXITCODE`, which stays `$null` in PowerShell 5.1).
   - Never call `New-Item -Force` on `HKLM:\Software\Microsoft\Windows\CurrentVersion\Run` without checking `if (-not (Test-Path ...))` first (that would wipe other startup apps).
   - Preserve reading `config.json` from beside `install-student.ps1` when `-ServerUrl` is omitted.
5. **Password & Secret Hygiene:**
   - Teacher auth uses full passwords (letters, numbers, symbols), constant-time comparison, UTF-8 Base64 header (`x-teacher-password-b64`), and URL-encoded WebSocket query param (`?password=...`).
   - Wrap `TEACHER_PASSWORD` in single quotes in Docker Compose `.env` files so `$` and `#` are preserved literally.
   - **Never commit real classroom IPs, real passwords, or `dist/` build artifacts to Git.**
6. **Rebuild Artifacts After Code Changes:**
   - After editing `server/public/` or `teacher-server/`: rebuild `dist/server-linux/` (`.\scripts\build-linux-server.ps1`), `dist/vm-docker/` (`.\scripts\build-docker-tar.ps1`), and/or `dist/teacher/` (`.\scripts\build-teacher.ps1`) as needed.
   - After editing `student-client/` or `scripts/install-student.ps1`: rebuild `dist/student/` (`.\scripts\build-student.ps1`) or sync the updated script.
7. **Organized Git:**
   - Keep `main` clean with atomic Conventional Commits (`feat(...):`, `fix(...):`, `chore(...):`, `docs:`).

## Verification Checklist

Before finishing changes, run what applies:
- **Node server & protocol tests:** `cd server; npm run build; npm test`
- **Student WPF build:** `dotnet build student-client/SegelBot.Student.csproj -c Release`
- **.NET server build:** `dotnet build teacher-server/SegelBot.Server.csproj -c Release`
- **Docker tarball E2E:** If Docker/server changed, run `.\scripts\build-docker-tar.ps1` and verify `docker load` + `/ws/teacher` + `/ws/student` in WSL Docker (`wsl docker ...`).
