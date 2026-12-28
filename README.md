# Creality Helper Script - 2025 (CFS-C & K1_2025)

This repository provides custom enhancements, multi-material integration, calibration tools, and low-RAM system optimizations for **Creality K1 (2025 Series)** printers (both **`K1_2025_CFS-C`** and standard **`K1_2025`** non-CFS models).

Additional support for **K1 2025 CFS-C** by [@hmsGhostship](https://github.com) and standard **`K1_2025`** (non-CFS) by [@C0DEbrained](https://github.com).

> **⚠️ Firmware & Hardware Compatibility Note:** Verified on **Creality K1C (2025 Series / `C13` board)** with **Creality Firmware `1.1.0.27`** (`S12` CFS-C models such as `K1C_CFS-C`, `K1 SE_CFS-C`, and `K1 Max_CFS-C` share the `X2000E` firmware base, but are currently untested). Always create an **OTA-Safe State Backup** (Backup & Restore Menu → Option `5` or macro `BACKUP_OTA_STATE`, ideally with a USB drive attached) before installing firmware updates.

---

## 📋 Quick Start & Installation

1. **Root your printer** using one of the following methods:
   * **Web-based Method (Recommended):** [Codebrained Creality-2025-Web-Exploit](https://github.com/Creality-2025-Web-Exploit)
   * **Local Python Method:** [Codebrained K1C 2025 Root Exploit Gist](https://github.com)
2. **Install Entware** and reboot the printer:
   ```bash
   wget -O- https://raw.githubusercontent.com/hmsGhostship/Creality-Helper-Script-2025/main/entware/install_entware.sh | sh
   ```
3. **Clone the repository and launch the menu:**
   ```bash
   git clone --depth 1 https://github.com/Creality-Helper-Script-2025.git /usr/data/helper-script
   sh /usr/data/helper-script/helper.sh
   ```

### 🔄 Updating
* **Via Mainsail / Fluidd:** Open **Machine / System → Update Manager** and update **Creality-Helper-Script**.
* **Via SSH Menu:** Run `sh /usr/data/helper-script/helper.sh` and press **`u`** (*Update Helper-Script*), then re-run the installer option for any updated web addon and press **Ctrl + F5** in your browser.

---

## 📚 Documentation & Manuals

Detailed configuration guides, G-code templates, and feature manuals have been organized into dedicated guides:

* **[🏠 Proxmox LXC Setup Guide (Spoolman & Mobile App)](docs/PROXMOX_SETUP.md)**
  * Step-by-step guide to host Spoolman (`:7912`) via Docker and the CFS-C Mobile App (`:8081`) in a Proxmox LXC container.
* **[⚙️ OrcaSlicer Configuration & Multi-Color Guide](docs/ORCASLICER.md)**
  * Machine Start/Change G-Code (CFS-C & Native Klipper), flushing volumes, timelapse layer macro, and `:4409` / `:4408` connection setup for `Map & Print`.
* **[🗄️ CFS-C Material Database Editor & Spoolman Sync](docs/CFS_MATERIAL_EDITOR.md)**
  * Material-specific custom ID ranges (`04301+` PLA / `05301+` PETG / `07301+` ABS), two-way OrcaSlicer drag-and-drop & `.zip` sync, granular CFS-C material permissions (`CF/GF`, `Glow`, `TPU 85A`), **Spoolman Online Check**, **`Select & Push` / `AutoPush` / `AutoSync`**, and automatic 21-language UI translation.
* **[🖥️ CFS-C Web Panel, Calibration Toolbox & Hardware Mods](docs/CFS_PANEL_AND_HARDWARE.md)**
  * Mainsail/Fluidd CFS-C panel, `Map & Print` upload gate, **Speed Fix**, **Purge Volume Fix**, **Adaptive Bed Mesh** (with `S98save_config_guard`), `USECFS=1` `FR0121` guard, and **FLY-LLL Plus Safety (`^PD7`)**.
* **[💾 Backup/Restore, Camera Architecture, Non-CFS Macros & Retire Nexusp](docs/BACKUP_AND_NEXUSP.md)**
  * OTA-safe backups, factory baseline revert, low-RAM dual camera (`mjpg-streamer` / `Go2rtc`), `K1_2025` macro packages (Fans, Input Shaper, `M600`), and `@C0DEbrained`'s **Retire Nexusp Backend**.

---

*Disclaimer: This software is provided "as is" without warranty of any kind. Use it at your own risk.*

### 🆕 Recent Enhancements

* **Local & Remote OctoEverywhere Mode (`Install Menu → 23`):** Choose between local K1C installation or zero-RAM **Remote** mode for an external Docker/Proxmox VM (`klipper-companion`), complete with Moonraker HTTP Power Switch, `OCTOEVERYWHERE` macro, and live `🟢 OE: ON / 🔴 OE: OFF` status bar.
- **Cascading Vendor Dropdown & Spoolman Remaining Weight (`SM · xx%`):** Filter filament names by vendor in the Mainsail/Fluidd slot modal and view Spoolman remaining weight/percentage for non-RFID spools.
- **Spoolman Auto-Location & Pre-Print Weight Guard:** Syncs spool location (`CFS-C 1A`–`1D` ↔ `Regal`), verifies remaining weight against G-Code usage (`+ 5 g` buffer), and fixes `; filament: N` tool mapping in **Map & Print**.
- **Print-Safe `nexusp` Reload:** Reloads `CS56nexusp_service` automatically after profile edits when idle or queues it safely until the active print finishes.
* **Complete Menu Reference (`docs/MENU_REFERENCE.md`):** Full option-by-option guide covering Install, Remove, Customize, Tools, Backup & Restore, and Information menus (see [docs/MENU_REFERENCE.md](docs/MENU_REFERENCE.md)).

---

## Recent Updates & Fixes

* **Selective Module Update Manager (Menu 8):** Auto-scans installed addons against the repository, supports updating all pending modules at once (`a`), and preserves personal user configurations (`user_config.cfg`, `material_database.json`, `camera-settings.cfg`).
* **CFS-C Panel & Map & Print Improvements:** Fixes the every-other-print auto-open skip, persists the *Only on Mismatch* setting, enforces active mapping locks, and locks only slots holding an RFID spool.
* **External Spool Holder Support (with & without FLY-LLL Plus):** Enables external spool selection without requiring the FLY-LLL Plus sensor, syncs material data reliably to Klipper/`nexusp`, and enforces shared CFS-C print guards. Control/sound macros (`_NEXUSP_ON_CFS`, `_NEXUSP_OFF_EXTERNAL_SPOOL`, `_TOGGLE_NEXUSP`, `_NEXUSP_STATUS`, `_LLL_*_SOUND`) are prefixed with `_` to stay hidden in Mainsail/Fluidd by default (still callable via console or "Show hidden macros").
* **Material Database Editor (OrcaSlicer Sync):** Marks only actually modified or newly added custom filaments as restart-pending instead of flagging all custom entries.

## Credits & Acknowledgments

* Based on the original **Creality Helper Script** by **Cyril Guislain (Guilouz)** and **codebrained**.
* Special thanks to **[ben5763](https://github.com)** for upstream bugfixes and improvements to the CFS-C panel, external spool holder handling, and module updater.
