# Segel-Bot 📢

A classroom announcement system for Windows local networks (LAN / school Wi-Fi) with full **Hebrew (RTL)** and English support.

Write an announcement from the teacher's web dashboard and have an always-on-top popup appear immediately on every student computer. Students click **Confirm** (`אישור — קראתי ✓`) to close the popup, and the teacher dashboard tracks live confirmations (both count and computer/Windows username).

## Features

- **Teacher Web Dashboard (`server/`)**:
  - Bilingual **Hebrew (RTL) & English** interface with live popup preview.
  - Real-time connected student list (computer name, Windows username, IP).
  - Live confirmation counter (`14 / 20 confirmed`), progress bar, filterable pending/confirmed list, reminder button, and remote dismiss button.
  - Urgency levels (**Normal**, **Important**, **Urgent**) and optional late-joiner delivery for computers booted after an announcement is sent.
  - Automatic localhost access for the teacher + PIN protection for remote devices on the LAN.
- **Native Windows Student Agent (`student-client/`)**:
  - Single-file self-contained `.exe` (`SegelBotStudent.exe`) — no runtime installation required on student PCs.
  - Runs silently in the background (system tray) and **starts automatically on Windows boot**.
  - Automatic **Hebrew / RTL detection** (`FlowDirection.RightToLeft`), native Windows typography, sound alert, and always-on-top display.
  - **LAN Auto-Discovery** (UDP broadcast) so students find the teacher PC automatically even if DHCP changes its IP — with manual `serverUrl` fallback in `config.json`.
  - Zero setup for students: automatically reports computer name and Windows username.

## Project Structure

```text
Segel-Bot/
├── server/          # Node.js + TypeScript teacher server & web dashboard
│   ├── src/         # Express API, WebSocket hub, LAN discovery, JSON store
│   ├── public/      # Bilingual Hebrew/RTL teacher dashboard UI
│   └── tests/       # Automated integration tests
├── student-client/  # Native .NET 8 WPF Windows student background agent
└── scripts/         # Launcher, single-file builder, and boot install scripts
```

## Quick Start

### 1. Start the Teacher Server (on the Teacher's PC)

From PowerShell in the project folder:

```powershell
# First time (run PowerShell as Administrator to also open Windows Firewall ports 3847/TCP & 3848/UDP):
.\scripts\start-teacher.ps1 -SetupFirewall

# Subsequent runs (no admin needed):
.\scripts\start-teacher.ps1
```

The teacher dashboard opens automatically at `http://localhost:3847`.

### 2. Build the Student Package

Build a self-contained single-file `SegelBotStudent.exe` package:

```powershell
.\scripts\build-student.ps1
```

This creates `dist/student/` containing:
- `SegelBotStudent.exe`
- `config.json`
- `install-student.ps1`
- `uninstall-student.ps1`

> **Tip:** If your school network blocks UDP broadcast discovery, pre-configure the teacher PC's static/LAN IP when building:
> ```powershell
> .\scripts\build-student.ps1 -ServerUrl "http://192.168.1.50:3847"
> ```

### 3. Install on Student Computers (Runs Automatically at Boot)

Copy the `dist/student/` folder to each student computer (via USB drive or shared network folder) and run:

- **Shared lab computers (runs at boot for ALL Windows users — run as Administrator):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\install-student.ps1 -AllUsers
  ```
- **Single-user student computer (no admin required):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\install-student.ps1
  ```

The installer copies the app, registers Windows startup (`HKLM\...\Run` or `HKCU\...\Run`), and starts it immediately. Students never need to open or configure anything.

### Previewing a Test Hebrew Popup

To test how the popup looks on any Windows computer without starting the server:

```powershell
.\dist\student\SegelBotStudent.exe --test-popup
```

### Uninstalling from a Student Computer

```powershell
powershell -ExecutionPolicy Bypass -File .\uninstall-student.ps1
```

## Development & Testing

```powershell
# Run server tests
cd server
npm test

# Build server TypeScript
npm run build

# Build student WPF app (debug/release)
dotnet build student-client\SegelBot.Student.csproj -c Release
```
