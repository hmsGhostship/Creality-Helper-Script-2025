# CFS-C Material Database Editor (Port 8088)

A lightweight web interface to add, clone, edit, and back up custom filament profiles in Creality's `material_database.json` on **K1 / K1C / K1 Max / K1 SE (2025 CFS-C)** printers.
All changes are automatically synchronized across the printer's configuration files and SQLite lookup tables so custom brands appear directly on the **Creality Touchscreen** as well as in the **Fluidd / Mainsail CFS-C panel**.

<img width="1205" height="739" alt="grafik" src="https://github.com/user-attachments/assets/1b7252f4-b89e-4eed-a127-a812451750a6" />

## 1. Installation & Removal

1. Open SSH on your printer and launch the Helper Script: `/usr/data/helper-script/helper.sh`
2. Navigate to **`1) Install Menu` -> `20) Install CFS-C Material Database Editor (port 8088)`** and confirm with **`y`**.
3. The installer automatically:
   - Installs the backend and web UI to `/usr/data/cfs-material-editor/`
   - Creates the persistent autostart service `/usr/apps/etc/init.d/S99cfs_material_editor`
   - Adds a **`Material DB`** sidebar link to **Mainsail** (if installed)
   - Registers a **`Material DB`** `Iframe` camera view in **Moonraker** (available in both **Mainsail** and **Fluidd**)

To uninstall, run **`2) Remove Menu` -> `20) Remove CFS-C Material Database Editor (port 8088)`**.

## 2. Accessing the Editor

- **Direct URL:** `http://<PRINTER_IP>:8088`
- **Mainsail:** Click **`Material DB`** in the left sidebar, or switch to the **`Material DB`** tab inside the Webcam panel.
- **Fluidd:** Open the **`Material DB`** tab inside the Camera panel on the dashboard (click the maximize icon in the top-right corner of the card for full-screen view).

## 3. Features & Usage

- **Add Selection to DB (`Add Selection to DB`):** Opens a checklist of pre-tuned CFS-C profiles (`04301`, `05301`–`05302`, `05601`, `07301`–`07501` for Sunlu, Jayo, Eryone, and eSun) so you can select only the specific filaments you want to install.
- **Add New Filament (`+ New Filament`):** Leave **ID** empty for automatic **material-specific numbering** (`04301+` for PLA, `05301+` for PETG, `07301+` for ABS/ASA, `16301+` for TPU, `11301+` for PA, `20301+` for PC, etc.) compatible with Creality's native `material_id` prefix table. Supports 44 material types, Brand selection, Nozzle/Bed temperatures, Max Volumetric Speed (`mm³/s`), and drying settings.
- **Clone / Edit / Delete:**
  - **Clone:** Copy any stock (`Creality` / `Generic`) or custom profile into a new editable custom profile with an automatic material-specific ID.
  - **Edit / Delete:** Custom profiles can always be edited or deleted. Stock profiles (`00001`–`29001`) are locked against accidental edits/deletion by default.
- **Two-Way OrcaSlicer Sync (`Drag & Drop` & `Import / Export ▾`):**
  - **Drag & Drop (OrcaSlicer → K1C):** Drag individual `.json` files or an entire OrcaSlicer `user` / `filament` folder directly onto the editor page (or the dashed drop bar below the search bar). Opens an interactive preview dialog showing **`NEW`** / **`UPDATE`** badges, temperatures, and automatic filtering against your active CFS-C material permissions.
  - **Import OrcaSlicer File(s) (.json)... / Import Whole OrcaSlicer Folder...:** File and folder picker alternatives inside `Import / Export ▾` opening the same preview & selection modal.
  - **Export Profiles to OrcaSlicer (.json)... (K1C → OrcaSlicer):** Select custom (or stock) K1C profiles and download individual OrcaSlicer-ready `.json` filament files (including `filament_settings_id`, `Creality Generic <TYPE>` inheritance, `compatible_printers`, and `filament_id`). Import in OrcaSlicer via **`File -> Import -> Import Configs...`**.
  - **Download Windows Exporter (.bat) (`Get_Orca_Filaments.bat`):** Downloads a pre-configured Windows exporter localized across all **21 languages** (automatically matching your active Mainsail/Fluidd/Editor language or Windows locale). Prompts `[y/N]` whether to also export all permitted Creality stock profiles as a `1:1` printer set, writes `.json` files straight into your configured **`OrcaSlicer Custom Path`** (`%APPDATA%\OrcaSlicer\user` → active `user/<id>/filament` directory), or opens a native Windows folder picker and creates a `K1C_CFS_Filaments` subfolder when left empty.
  - **Download Full Database Backup (.json):** Downloads the complete active `material_database.json` to your computer.
- **Editor Settings (`⚙ Settings`):**
  - **CFS-C Material & Profile Permissions:** Three granular safety switches (all disabled by default to protect the CFS-C feeder):
    - **Abrasive CF/GF filaments** (`-CF`, `-GF`)
    - **Glow-in-the-dark filaments** (`PLA Glow`, etc.)
    - **Soft / flexible filaments** (`TPU 85A`, `TPE`, etc.)
  - **OrcaSlicer Custom Path (optional — `Default Path` button):** Target directory for **`Get_Orca_Filaments.bat`**. Click **`Default Path`** to insert `%APPDATA%\OrcaSlicer\user` (automatically resolves to your active `user/<id>/filament` folder), enter a custom directory (creates a `K1C_CFS_Filaments` subfolder), or leave blank to choose a folder interactively via Windows Explorer.
  - **Allow editing stock profiles (Creality / Generic):** Disabled by default to protect factory entries; enable if you intentionally want to modify stock entries directly.
  - **Restore Factory Original (.bak):** Reverts the database back to the untouched factory backup created before your first edit.

## 4. Applying Changes to the Touchscreen

- Changes are immediately available in the **Fluidd / Mainsail CFS-C web panel** (`Edit Material` dropdown lists your custom profiles automatically after a page refresh).
- Reboot the printer once (or let **Auto-reload CFS service** restart `CS56nexusp_service` when idle) after adding new brands so the **Creality Touchscreen** reloads the updated brand list.

> **Safety Note:** Do not route abrasive carbon-fiber/glass-fiber filaments (`PLA-CF`, `PETG-CF`, `PA-CF`), abrasive glow filaments, or ultra-soft `TPU 85A` / `TPE` through the CFS-C—always print those materials from the external spool holder (for example via the **FLY-LLL Plus (`^PD7`)** auto-switch).

## Spoolman Integration & Live Online Check
* **Automatic Online Health Check:** The editor continuously checks whether your configured Spoolman server (`Host / IP` + `Port`) is reachable and displays a live green/red status indicator in the top bar. If Spoolman is offline or unconfigured, sync actions are safely blocked.
* **Zero-Config CFS Slot Auto-Mapping (`Slots ↔ Spools`):** All four CFS slots (`1A`–`1D`) default to **`Auto (RFID/Color)`** out of the box—no initial setup or saving is required. Once your Spoolman server is configured in Settings, inserting an RFID-tagged spool automatically matches it by material and color and deducts filament usage during prints (with offline buffering if Spoolman is temporarily unreachable). The **`Slots ↔ Spools`** modal only needs to be opened if you want to manually pin a non-RFID spool to a specific slot.
* **Three Sync Modes (`Settings -> Sync Behavior`):**
  * **`Select & Push` (Default):** Manual mode. Clicking **`Spoolman: Select & Push`** in the top bar opens a selection dialog to pick which profiles to push to Spoolman.
  * **`AutoPush`:** Automatically pushes newly added, cloned, edited, or imported custom profiles to Spoolman. Deletions in the editor leave Spoolman untouched unless explicitly checked in the confirmation dialog.
  * **`AutoSync`:** Full automatic synchronization. Switching to `AutoSync` or saving/deleting profiles pushes all custom profiles and removes deleted `Creality DB ID` entries from Spoolman (pre-checked in the confirmation modal).

## Automatic Multi-Language Support (21 Languages)
* Automatically detects your active **Mainsail** or **Fluidd** UI language (with browser locale fallback) and live-translates all controls, tables, and modals across all 21 Mainsail/Fluidd languages—or lets you pick a fixed language in **Settings -> Language / Sprache**.

### 🗄️ Spoolman Slot Mapping, Auto-Location & Pre-Print Weight Guard
- **Slot Mapping with `[Location]` Tag (`CFS Slots ↔ Spools`):** Displays `#ID Vendor Name (Remainingg) [Location]` so multiple spools of the same filament can be told apart immediately.
- **Automatic Location Sync (`CFS-C 1A`–`1D` ↔ `Regal`):** Automatically updates the spool's `location` in Spoolman when inserted into a CFS-C bay and restores `Regal` (`default_spool_location`) when unloaded.
- **Pre-Print Remaining Weight Guard:** Checks G-Code filament usage (`; filament_used_g` / `; filament_used_mm` + `5 g` buffer) against Spoolman's `remaining_weight` during slicer upload and `/cfs-gate/check`, opening **Map & Print** automatically if a spool would run out mid-print.
- **Print-Safe `nexusp` Reload (`CS56nexusp_service`):** Configurable in **Editor Settings** (**Auto-reload CFS service after changes**). Restarts `CS56nexusp_service` immediately when idle, queues the restart safely until print completion if busy, or provides a manual **Reload CFS Service** banner button.
- **CFS-C Active Slot Tracking & Comment Sync:** Detects the active loaded slot (`A`–`D`) directly from the CFS-C `box_info` state so Spoolman deducts filament usage reliably during prints, and propagates `Creality DB ID:` comments across all matching color variants and linked spools.

## 🔄 Recommended Workflow (Single Source of Truth)
1. **Create or edit filament profiles in the Material Editor (`:8088`) first** (automatic Creality material IDs `04301+` / `05301+` / `07301+`).
2. **Push to Spoolman (`Select & Push` or `AutoPush`):** Creates/updates the filament in Spoolman with exact vendor, name, subtype (`PLA+`, `ABS+`, `-CF`), temperatures, and `Creality DB ID:` comment—then in Spoolman simply create the individual physical spools (color, weight, location).
3. **Export to OrcaSlicer (`Get_Orca_Filaments.bat`):** Syncs the `.json` presets into OrcaSlicer so slicer `filament_id` and temperatures always match the CFS-C database.

## 📂 Two-Way Diff Pills & Direct Network Share Sync (Zero-Click Workflow)

### 1. Live Comparison & Dual-Direction Pills (`→ Printer` / `← Orca`)
- Click **Compare with OrcaSlicer (Diff)...** in the top bar (or simply open the page when Network Share mode is active—differences are checked automatically on page load).
- Each profile with differences displays two independent direction toggles on the left:
  - **`→ Printer`**: Syncs OrcaSlicer values into the K1C / CFS-C database.
  - **`← Orca`**: Writes editor/printer values back to OrcaSlicer (directly to the mounted network share in Network mode, or downloads `Get_Orca_Filaments.bat` in Local mode).
- Opening a profile's detail view lets you mix directions per parameter (for example, Nozzle Temperature `→ Printer` and Bed Temperature `← Orca`); both pills light up on the row and **Sync Selected** executes both directions in a single click.

### 2. Setting Up Direct Network Share Sync (No Browser Downloads / No `.bat` Loop)
You can switch between **Local Mode** and **Network Share Mode** anytime under **⚙ Settings -> OrcaSlicer Sync Mode**:
- **With Proxmox Klipper Companion VM (Recommended):** Use the **📂 OrcaSlicer Netzlaufwerk-Sync (SMB / NAS)** card on the Companion Dashboard (`http://<VM-IP>:8080`) to either mount an existing NAS/OpenMediaVault share (`//<NAS-IP>/<Share>`) or create a built-in Samba share on the VM (`\\<VM-IP>\orca_filaments`).
- **Directly on the K1C (Zero-RAM NFS Mount):** When choosing **1) Local** in `helper.sh -> Install Menu -> 20) Install CFS-C Material Database Editor`, answer **y** to *"Mount NAS / OpenMediaVault via NFS for zero-RAM network sync?"*. The installer creates `/usr/apps/etc/init.d/S98orca_nfs` (`0 MB` extra RAM overhead) and configures `settings.json` automatically.
- **One-Click Windows Setup (`Link_Orca_Network_Share.bat`):** Close OrcaSlicer, click **⬇ Windows-Linker (Link_Orca_Network_Share.bat)** inside **⚙ Settings** (or the Companion Dashboard), and run it on your Windows PC. It automatically locates your active `%APPDATA%\OrcaSlicer\user\<UUID>\filament` folder, migrates existing profiles to the network share, and creates a directory symlink (`mklink /D`). *(Restart OrcaSlicer after pushing `← Orca` updates so it reloads the updated `.json` files.)*
