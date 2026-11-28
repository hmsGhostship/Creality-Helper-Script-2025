# CFS-C Mobile App Guide (iOS & Android)

The **CFS-C Mobile App** (`app/`) lets you monitor and control all 4 CFS-C slots (`1A`–`1D`), sample real spool colors with your phone's camera, and jump straight to the K1C Material Database Editor (`:8088`) from iOS or Android.

---

## Option A: Self-Hosted Web App on Proxmox / Linux (Recommended — No Expo Account)

The 1-command installer builds a standalone web bundle (`npx expo export --platform web`) and serves it 24/7 via `systemd` on port **`8081`**:

```bash
apt update && apt install -y curl
bash -c "\$(curl -fsSL https://raw.githubusercontent.com/hmsGhostship/creality-cfs-mainsail-integration/main/tools/install_proxmox_app.sh)"
```

1. Open **`http://<SERVER-IP>:8081`** in **Safari** (iOS) or **Chrome** (Android) on the same Wi-Fi network.
2. Add your printer's LAN IP (e.g. `192.168.178.88`) inside the app—it connects directly to the printer's CFS-C WebSocket (`ws://<PRINTER-IP>:9999`).
3. Tap **Share -> Add to Home Screen** (iOS) or **Menu -> Add to Home Screen** (Android) for a native full-screen app icon.
4. Tap the **Camera** icon next to any slot color swatch to snap a photo of a filament spool and automatically extract its hex color.

---

## Option B: Running Locally via Expo Go (Requires Free Expo Account)

If you prefer running the live Metro dev server on Windows, macOS, or Linux with **Expo Go**:

1. Install **Node.js 22 LTS** and sign in to a free Expo account (`npx expo login` in the terminal and log into the same account in **Expo Go** on your phone).
2. Install dependencies and start the LAN server inside `app/`:
   ```bash
   cd app
   npm install
   npx expo start --lan --port 8081
   ```
3. Open **Expo Go** on your phone (on the same Wi-Fi network) and select the server or open `exp://<PC-IP>:8081`.
