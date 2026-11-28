# Proxmox LXC Setup Guide (Spoolman & CFS-C Mobile App)

Running **Spoolman** and the **CFS-C Mobile App** inside Proxmox LXC containers keeps both services available 24/7 on your local LAN without needing a Windows/Mac PC running—and gives Expo Go a direct LAN IP so no cloud tunnel or Expo account is required.

---

## 1. Install Spoolman (1-Command Proxmox VE Helper-Script)

1. Open your **Proxmox VE Node Shell** (not inside a container) and run the official Proxmox VE Community Script for Spoolman:
   ```bash
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/community-scripts/ProxmoxVE/main/ct/spoolman.sh)"
   ```
2. Select **Default Settings** when prompted—the script automatically creates an LXC container, installs Spoolman, and prints the assigned IP address and port (`http://<SPOOLMAN-IP>:7912`) upon completion.
3. Enter `<SPOOLMAN-IP>` and port `7912` in the K1C Material Database Editor (**Settings -> Spoolman External Database**).

---

## 2. Install & Autostart the CFS-C Mobile App (`app/`)

1. In Proxmox VE, click **Create CT** (Debian 12 or Ubuntu 24.04, `1` CPU core, `1024 MB` RAM, `8 GB` disk, bridged network `vmbr0` with DHCP or static LAN IP), start the container, and open its **Console**.
2. **Install Node.js (v20 LTS), clone the repository, and install dependencies:**
   ```bash
   apt update && apt install -y curl git ca-certificates
   curl -fsSL https://nodesource.com | bash -
   apt install -y nodejs
   git clone https://github.com/hmsGhostship/creality-cfs-mainsail-integration.git /opt/creality-cfs-app
   cd /opt/creality-cfs-app/app
   npm install
   ```
3. **Create a `systemd` service for automatic 24/7 startup:**
   ```bash
   cat << 'SERVICE' > /etc/systemd/system/k1c-cfs-app.service
   [Unit]
   Description=CFS-C Mobile App Expo Server
   After=network-online.target
   Wants=network-online.target

   [Service]
   Type=simple
   WorkingDirectory=/opt/creality-cfs-app/app
   Environment=CI=1
   ExecStart=/usr/bin/npx expo start --lan --port 8081
   Restart=always
   RestartSec=5

   [Install]
   WantedBy=multi-user.target
   SERVICE

   systemctl daemon-reload
   systemctl enable --now k1c-cfs-app.service
   ```
4. **Connect from iOS / Android (Expo Go):**
   * Open **Expo Go** on your phone (connected to the same Wi-Fi network), tap **Enter URL manually**, and enter:
     ```text
     exp://<APP-LXC-IP>:8081
     ```
   * *(To update later: `git -C /opt/creality-cfs-app pull && systemctl restart k1c-cfs-app.service`.)*
