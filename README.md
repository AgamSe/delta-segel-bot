# Segel-Bot 📢

A classroom announcement system for Windows local networks (LAN / offline school networks) with full **Hebrew (RTL)** and English support.

Write an announcement from the teacher's web dashboard and have an always-on-top popup appear immediately on every student computer. Students click **Confirm** (`אישור — קראתי ✓`) to close the popup, and the teacher dashboard tracks live confirmations (both count and computer/Windows username).

## Zero-Dependency Offline Setup (Recommended — No Node.js, No .NET, No Internet Needed)

Both the **Teacher Server** (`SegelBotServer.exe`) and the **Student Popup Agent** (`SegelBotStudent.exe`) build into self-contained single-file Windows executables with **zero dependencies** to install on classroom computers.

### 1. Build the Complete Offline USB Bundle (on your dev PC)

```powershell
.\scripts\build-offline-bundle.ps1
```

*(If your offline network blocks UDP broadcast or uses multiple VLANs, bake in the Teacher PC's static IP:)*
```powershell
.\scripts\build-offline-bundle.ps1 -ServerUrl "http://192.168.1.50:3847"
```

This creates two ready-to-copy folders in `dist/`:
- `dist/teacher/` — `SegelBotServer.exe`, `setup-firewall.bat`
- `dist/student/` — `SegelBotStudent.exe`, `config.json`, `install-all-users.bat`, `install-student.ps1`, `uninstall-student.ps1`

### 2. Set Up the Teacher PC (No Node.js or Internet Needed)

Copy `dist/teacher/` to the Teacher PC:
1. Double-click **`setup-firewall.bat`** once (accept the Administrator UAC prompt to open TCP `3847` and UDP `3848`).
2. Double-click **`SegelBotServer.exe`** — the server starts and opens the Hebrew/RTL dashboard in your browser automatically (`http://localhost:3847`).

### 3. Set Up Student PCs (Runs Automatically at Boot for Every Account)

Copy `dist/student/` to each student computer:
- **Multi-account / shared classroom PCs (starts at boot for ALL Windows users):**
  Double-click **`install-all-users.bat`** (automatically prompts for Administrator UAC, installs to `C:\Program Files\SegelBot\`, registers `HKLM\...\Run`, and starts immediately).
- **Single-user PC (no Administrator required):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\install-student.ps1
  ```

Students never need to open or configure anything.

### Previewing a Test Hebrew Popup

```powershell
.\dist\student\SegelBotStudent.exe --test-popup
```

### Uninstalling from a Student PC

Run as Administrator (if installed for all users):
```powershell
powershell -ExecutionPolicy Bypass -File .\uninstall-student.ps1
```

---

## Features

- **Teacher Web Dashboard**:
  - Bilingual **Hebrew (RTL) & English** interface with live popup preview (embedded directly inside `SegelBotServer.exe`, zero external CDNs).
  - Real-time connected student list (computer name, Windows username, IP).
  - Live confirmation counter (`14 / 20 confirmed`), progress bar, filterable pending/confirmed list, reminder button, and remote dismiss button.
  - Urgency levels (**Normal**, **Important**, **Urgent**) and optional late-joiner delivery for computers booted after an announcement is sent.
  - Automatic localhost access for the teacher + PIN protection for remote devices on the LAN.
- **Native Windows Student Agent (`student-client/`)**:
  - Single-file self-contained `.exe` (`SegelBotStudent.exe`) — no runtime installation required.
  - Runs silently in the background (system tray) and **starts automatically on Windows boot**.
  - Automatic **Hebrew / RTL detection** (`FlowDirection.RightToLeft`), native Windows typography, sound alert, and always-on-top display.
  - **LAN Auto-Discovery** (UDP broadcast) with manual `serverUrl` fallback in `config.json`.

## Project Structure

```text
Segel-Bot/
├── teacher-server/  # Standalone zero-dependency .NET 8 teacher server (embeds dashboard)
├── student-client/  # Standalone zero-dependency .NET 8 WPF student popup agent
├── server/          # Node.js + TypeScript teacher server, shared dashboard UI, and tests
└── scripts/         # Offline bundle builder, double-click UAC installers, and launchers
```

## Alternative: Running the Node.js Teacher Server (Development)

If Node.js is installed on the Teacher PC:
```powershell
.\scripts\start-teacher.ps1 -SetupFirewall
```

## Development & Testing

```powershell
# Run automated server tests
cd server
npm test

# Build standalone teacher server
.\scripts\build-teacher.ps1

# Build standalone student agent
.\scripts\build-student.ps1
```
