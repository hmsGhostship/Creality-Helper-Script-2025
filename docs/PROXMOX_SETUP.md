# Proxmox LXC Setup Guide (Spoolman & CFS-C Mobile App)

Running **Spoolman** and the **CFS-C Mobile App** inside Proxmox LXC containers keeps both services available 24/7 on your local LAN without needing a PC running—and serves the mobile app as a standalone web app over HTTP so **no Expo account or Expo Go login is required**.

---

## 1. Install Spoolman (1-Command Proxmox VE Helper-Script)

1. Open your **Proxmox VE Node Shell** (not inside a container) and run:
   ```bash
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/community-scripts/ProxmoxVE/main/ct/spoolman.sh)"
   ```
2. Select **Default Settings**—the script automatically creates an LXC container, installs Spoolman, and prints `http://<SPOOLMAN-IP>:7912`.
3. Enter `<SPOOLMAN-IP>` and port `7912` in the K1C Material Database Editor (**Settings -> Spoolman External Database**).

---

## 2. Install & Autostart the CFS-C Mobile Web App (No Expo Account Required)

1. In Proxmox VE, click **Create CT** (`Debian 12/13` or `Ubuntu 24.04`, `1` CPU core, `1024 MB` RAM, `6–8 GB` disk, bridged network `vmbr0` with DHCP or static LAN IP, **Firewall** unchecked), start the container, and open its **Console**.
2. Install `curl` (if not present) and run the automated installer / updater script:
   ```bash
   apt update && apt install -y curl
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/hmsGhostship/creality-cfs-mainsail-integration/main/tools/install_proxmox_app.sh)"
   ```
3. Open your phone's browser (**Safari** on iOS or **Chrome** on Android) on the same Wi-Fi network and navigate to the URL printed at the end of the installation:
   ```text
   http://<APP-LXC-IP>:8081
   ```
4. **Add to Home Screen:** Tap **Share -> Add to Home Screen** (iOS) or **Menu -> Install App / Add to Home Screen** (Android) to launch it full-screen like a native app.
5. **Updating later:** Re-run `bash -c "$(curl -fsSL https://raw.githubusercontent.com/hmsGhostship/creality-cfs-mainsail-integration/main/tools/install_proxmox_app.sh)"` inside the container console to pull the latest changes, rebuild the web bundle, and restart the service automatically.


## Remote OctoEverywhere Power Switch (Docker / Proxmox LXC)

If you host the OctoEverywhere companion container on an external VM or Proxmox LXC instead of directly on the K1C, you can still toggle it on/off natively from the Mainsail/Fluidd **Power** menu:

1. Copy `files/octoeverywhere-remote-agent/oe_remote_agent.py` (and optionally `docker-compose.yml`) to your server.
2. Start the lightweight agent (auto-detects both `octoeverywhere` Docker containers and `systemd` services):
   ```bash
   OE_TOKEN="your_secret_token" OE_AGENT_PORT=8089 python3 oe_remote_agent.py
   ```
   *(Or run `docker compose up -d` using `files/octoeverywhere-remote-agent/docker-compose.yml`.)*
3. On the K1C, open **`helper.sh` -> `1) Install Menu` -> `23) Install OctoEverywhere` -> `2) Remote`**, and enter your server's IP, port (`8089`), and token.
