# Segel-Bot 📢

A classroom announcement system for Windows local networks (offline LAN / school networks) with full **Hebrew (RTL)** and English support.

Write an announcement from any teacher's browser and have an always-on-top popup appear immediately on every student computer. Students click **Confirm** (`אישור — קראתי ✓`) to close the popup, and all teachers see live confirmations (count + computer/Windows username) in real time.

---

## Deployment Option 1 (Recommended for Multiple Teachers): Central VM / Docker on Port 80

Run one central Segel-Bot server on your VM on **port 80**.
- **Multiple teachers** simply open `http://<vm-ip>` in any browser, enter the shared teacher password, and send announcements. All connected teachers stay synced in real time (live confirmations, dismiss, history).
- **Student computers** connect permanently to `http://<vm-ip>` (works across subnets/VLANs, no teacher PC needs to stay on).

### A. Pre-Built Offline Docker Tarball (Easiest — Zero `docker build` on the VM)

Build the ready-to-load `linux/amd64` Docker image (with `libssl1.1` included) on your dev PC:

```powershell
.\scripts\build-docker-tar.ps1 -Password 'YourStrong!Password#1' -Port 80
```

Copy `dist/vm-docker/` (`segel-bot-server.tar`, `docker-compose.yml`, `.env`) onto your offline Ubuntu 20.04 VM and run:

```bash
cd vm-docker
docker load -i segel-bot-server.tar
docker compose up -d
```

### B. Offline Linux VM Binary (Alternative — Build on VM or Run via systemd)

1. **Build the offline Linux server package** (on your dev PC):
   ```powershell
   .\scripts\build-linux-server.ps1
   ```
   This creates `dist/server-linux/` with the self-contained Linux binary `SegelBotServer`, `Dockerfile.offline`, `docker-compose.offline.yml`, and `segel-bot.service`.

2. **Copy `dist/server-linux/` to your offline VM**, then pick either:

   - **Run with `docker compose` using any base image already cached on the VM** (run `docker images` on the VM to see what you have, e.g. `ubuntu:20.04` or `debian:bookworm-slim`):
     ```bash
     cd server-linux
     nano .env   # set BASE_IMAGE to a local image from `docker images`, and set your TEACHER_PASSWORD
     docker compose up -d --build
     ```
     *(Compatible with Ubuntu 20.04 LTS, Docker 24.x, and Docker Compose v2.x; `pull: false` ensures it stays 100% offline. If your only cached image is Alpine, rebuild with `.\scripts\build-linux-server.ps1 -Runtime linux-musl-x64`.)*

   - **Or run directly on the Linux VM with systemd (zero Docker image needed at all):**
     ```bash
     sudo mkdir -p /opt/segel-bot/data
     sudo cp SegelBotServer /opt/segel-bot/
     sudo chmod +x /opt/segel-bot/SegelBotServer
     # Edit TEACHER_PASSWORD inside segel-bot.service first!
     sudo cp segel-bot.service /etc/systemd/system/
     sudo systemctl daemon-reload
     sudo systemctl enable --now segel-bot
     ```

### C. Standard Docker Build from Source (Online Machine)

If you have Docker on a machine with internet access, build with the root [Dockerfile](Dockerfile) and [docker-compose.yml](docker-compose.yml):

```bash
# Build & run on port 80
TEACHER_PASSWORD='Segel!2026#Staff' docker compose up -d --build

# Or export for transfer to an offline VM:
docker build -t segel-bot-server:latest .
docker save -o segel-bot-server.tar segel-bot-server:latest
# On the offline VM:
docker load -i segel-bot-server.tar
TEACHER_PASSWORD='Segel!2026#Staff' docker compose up -d --no-build
```

### D. Build & Install the Student Agent Pointing to Your VM

On your dev PC, bake your VM's IP/hostname (port 80) into the student package:

```powershell
.\scripts\build-student.ps1 -ServerUrl "http://<vm-ip>"
```

Copy `dist/student/` to each student computer and double-click **`install-all-users.bat`** (accept the UAC prompt). It installs to `C:\Program Files\SegelBot\`, auto-starts at boot for **every** Windows user account, and connects immediately.

---

## Deployment Option 2 (Single Teacher PC, No VM, No Node.js)

If you don't use a VM, build the zero-dependency Windows bundle for both Teacher PC and Student PCs:

```powershell
.\scripts\build-offline-bundle.ps1
```

- **Teacher PC (`dist/teacher/`):** Double-click `setup-firewall.bat` once (UAC), then double-click `SegelBotServer.exe`.
- **Student PCs (`dist/student/`):** Double-click `install-all-users.bat` (UAC). Students auto-discover the Teacher PC on the LAN.

---

## Useful Commands

### Preview a Test Hebrew Popup (No Server Needed)
```powershell
.\dist\student\SegelBotStudent.exe --test-popup
```

### Uninstall from a Student PC
Run as Administrator (if installed for all users):
```powershell
powershell -ExecutionPolicy Bypass -File .\uninstall-student.ps1
```

## Project Structure & Documentation

- **[ARCHITECTURE.md](ARCHITECTURE.md)** — Full system design, REST/WebSocket protocol spec, architectural decision records (ADRs), and lessons learned.
- **[AGENTS.md](AGENTS.md)** — Quick onboarding context and invariants for AI coding assistants.

```text
Segel-Bot/
├── ARCHITECTURE.md         # Design, protocol contracts, and architectural decisions
├── AGENTS.md               # AI assistant onboarding brief & invariants
├── Dockerfile              # Standard multi-stage Docker build (.NET 8)
├── docker-compose.yml      # Port 80 Docker Compose deployment
├── deploy/vm/              # Offline VM Dockerfiles, Compose, and systemd service
├── teacher-server/         # Standalone zero-dependency .NET 8 server (embeds dashboard)
├── student-client/         # Standalone zero-dependency .NET 8 WPF student popup agent
├── server/                 # Node.js + TypeScript dev server, shared dashboard UI, and tests
└── scripts/                # Build, offline bundle, Docker tar, and UAC install scripts
```

## Development & Testing

```powershell
# Run automated server tests
cd server
npm test
```
