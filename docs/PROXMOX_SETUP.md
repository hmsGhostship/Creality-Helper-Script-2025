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

## Remote OctoEverywhere Power Switch (Docker / Proxmox VM)

If you host the OctoEverywhere companion on an external VM (for example created with [`proxmox-klipper-companion`](https://github.com)) instead of directly on the K1C, you save ~35 MB RAM on the printer and can still toggle it on/off natively from Mainsail/Fluidd:

1. On the K1C, open **`helper.sh` → `1) Install Menu` → `23) Install OctoEverywhere` → `2) Remote`**, enter your VM IP, port (`8089`), and generate an API token.
2. On your VM (`klipper-companion`), copy `files/octoeverywhere-remote-agent/oe_remote_agent.py` to `/home/klipper/oe-remote-agent/oe_remote_agent.py` and run it as a lightweight `systemd` service (`oe-remote-agent.service`, ~4 MB RAM) with `OE_TOKEN="<YOUR_TOKEN>"`.
3. Mainsail/Fluidd immediately shows the **Power → OctoEverywhere** switch, the **`OCTOEVERYWHERE`** macro button, and the live **`🟢 OE: ON` / `🔴 OE: OFF`** top status bar.
