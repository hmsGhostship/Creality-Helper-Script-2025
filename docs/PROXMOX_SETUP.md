# Proxmox LXC Setup Guide (Spoolman & CFS-C Mobile App)

Running **Spoolman** and the **CFS-C Mobile App** inside Proxmox LXC containers keeps both services available 24/7 on your local LAN without needing a Windows/Mac PC running—and gives Expo Go a direct LAN IP so no cloud tunnel or Expo account is required.

---

## 1. Install Spoolman (1-Command Proxmox VE Helper-Script)

1. Open your **Proxmox VE Node Shell** (not inside a container) and run:
   ```bash
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/community-scripts/ProxmoxVE/main/ct/spoolman.sh)"
   ```
2. Select **Default Settings**—the script automatically creates an LXC container, installs Spoolman, and prints `http://<SPOOLMAN-IP>:7912`.
3. Enter `<SPOOLMAN-IP>` and port `7912` in the K1C Material Database Editor (**Settings -> Spoolman External Database**).

---

## 2. Install & Autostart the CFS-C Mobile App (1-Command Installer)

1. In Proxmox VE, click **Create CT** (`Debian 12/13` or `Ubuntu 24.04`, `1` CPU core, `1024 MB` RAM, `6–8 GB` disk, bridged network `vmbr0` with DHCP or static LAN IP, Firewall unchecked), start the container, and open its **Console**.
2. Run the automated installer / updater script:
   ```bash
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/hmsGhostship/creality-cfs-mainsail-integration/main/tools/install_proxmox_app.sh)"
   ```
3. Open **Expo Go** on iOS or Android (on the same Wi-Fi network), tap **Enter URL manually**, and enter the URL printed at the end of the installation:
   ```text
   exp://<APP-LXC-IP>:8081
   ```
4. **Updating later:** Re-run the exact same command inside the container console to pull the latest changes and restart the service automatically.
