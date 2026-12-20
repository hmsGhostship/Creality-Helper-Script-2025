#!/bin/sh
set -e
K1C_BRIDGE_DIR="/usr/data/k1c-db-bridge"
K1C_BRIDGE_SVC="/usr/apps/etc/init.d/S99k1c_db_bridge"

function cfs_material_editor_message(){
  top_line
  title 'CFS-C Material Database Editor (port 8088)' "${yellow}"
  inner_line
  hr
  echo -e " │ ${cyan}Web UI to add, clone & edit custom filament profiles in        ${white}│"
  echo -e " │ ${cyan}Creality's material_database.json (local or offloaded to VM).  ${white}│"
  hr
  bottom_line
}

function configure_material_db_nginx() {
  local nginx_cfg="/usr/data/nginx/nginx/nginx.conf"
  [ ! -f "$nginx_cfg" ] && return 0
  local target_host="localhost"
  if [ -f "$K1C_BRIDGE_DIR/vm_host" ]; then
    local vh=$(tr -d ' \r\n' < "$K1C_BRIDGE_DIR/vm_host")
    [ -n "$vh" ] && target_host="$vh"
  fi
  python3 - "$nginx_cfg" "$target_host" << 'PY'
import re, sys
p, th = sys.argv[1], sys.argv[2]
txt = open(p, "r", encoding="utf-8").read()
if "location /material-db/" not in txt:
    blk = f"        location /material-db/ {{\n            proxy_pass http://{th}:8088/;\n            proxy_set_header Host $http_host;\n            proxy_set_header X-Real-IP $remote_addr;\n        }}\n\n"
    for anc in ("        location /cfs-gate/ {", "        location /webcam/ {"):
        if anc in txt:
            txt = txt.replace(anc, blk + anc, 1)
            break
txt = re.sub(r"http://[^/:]+:8088", f"http://{th}:8088", txt)
txt = re.sub(r"\n?\s*server\s*\{\s*listen\s+8088;[\s\S]*?\}\s*\}", "", txt)
if th != "localhost":
    idx = txt.rfind("}")
    if idx != -1:
        txt = txt[:idx] + f"\n    server {{\n        listen 8088;\n        location / {{\n            proxy_pass http://{th}:8088;\n            proxy_set_header Host $host;\n            proxy_set_header X-Real-IP $remote_addr;\n        }}\n    }}\n" + txt[idx:]
open(p, "w", encoding="utf-8").write(txt)
PY
  type restart_nginx >/dev/null 2>&1 && restart_nginx || /usr/apps/etc/init.d/S50nginx restart >/dev/null 2>&1 || true
}

function remove_material_db_nginx() {
  local nginx_cfg="/usr/data/nginx/nginx/nginx.conf"
  [ ! -f "$nginx_cfg" ] && return 0
  python3 - "$nginx_cfg" << 'PY'
import re, sys
p = sys.argv[1]
txt = open(p, "r", encoding="utf-8").read()
txt = re.sub(r"\n?\s*location /material-db/ \{[^}]*\}\n?", "\n", txt)
txt = re.sub(r"\n?\s*server\s*\{\s*listen\s+8088;[\s\S]*?\}\s*\}", "", txt)
txt = re.sub(r"http://[^/:]+:8088", "http://localhost:8088", txt)
open(p, "w", encoding="utf-8").write(txt)
PY
  type restart_nginx >/dev/null 2>&1 && restart_nginx || /usr/apps/etc/init.d/S50nginx restart >/dev/null 2>&1 || true
}

function setup_mainsail_matdb_links() {
  local PY_BIN="/usr/data/moonraker/moonraker-env/bin/python"
  [ -x "$PY_BIN" ] || PY_BIN="$(command -v python3 || command -v python)"
  local DRUCKER_IP=$(ip -4 addr show 2>/dev/null | awk '/inet / && $2 !~ /^127\./ {sub(/\/.*/, "", $2); print $2; exit}')
  [ -z "$DRUCKER_IP" ] && return 0
  export DRUCKER_IP
  "$PY_BIN" -c '
import os, json, sqlite3, uuid, urllib.request
ip = os.environ.get("DRUCKER_IP", "")
if not ip: exit(0)
navi_path = "/usr/data/printer_data/config/.theme/navi.json"
if os.path.isdir("/usr/data/mainsail"):
    os.makedirs(os.path.dirname(navi_path), exist_ok=True)
    vm_file = "/usr/data/k1c-db-bridge/vm_host"
    target_host = open(vm_file).read().strip() if os.path.isfile(vm_file) else ""
    if not target_host:
        target_host = ip
    target_url = target_host if target_host.startswith("http") else f"http://{target_host}:8088"
    items = json.load(open(navi_path)) if os.path.isfile(navi_path) else []
    found = False
    for it in items:
        if it.get("title") == "Material DB":
            it["href"] = target_url
            found = True
    if not found:
        items.append({"title": "Material DB", "href": target_url, "target": "_blank", "icon": "M12,3C7.58,3 4,4.79 4,7C4,9.21 7.58,11 12,11C16.42,11 20,9.21 20,7C20,4.79 16.42,3 12,3M4,9V12C4,14.21 7.58,16 12,16C16.42,16 20,14.21 20,12V9C20,11.21 16.42,13 12,13C7.58,13 4,11.21 4,9M4,14V17C4,19.21 7.58,21 12,21C16.42,21 20,19.21 20,17V14C20,16.21 16.42,18 12,18C7.58,18 4,16.21 4,14Z"})
    try:
        req = urllib.request.urlopen(f"{target_url}/api/materials", timeout=2.0)
        cfg = json.loads(req.read().decode("utf-8")).get("settings") or {}
        sm_host = str(cfg.get("spoolman_host", "")).strip()
        sm_port = str(cfg.get("spoolman_port", "7912")).strip() or "7912"
        if sm_host:
            sm_url = sm_host if sm_host.startswith("http") else f"http://{sm_host}:{sm_port}"
            sm_found = False
            for it in items:
                if it.get("title") in ("Spoolman", "Spoolman DB"):
                    it["href"] = sm_url
                    sm_found = True
            if not sm_found:
                items.append({"title": "Spoolman", "href": sm_url, "target": "_blank", "icon": "M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,9A3,3 0 0,1 15,12A3,3 0 0,1 12,15A3,3 0 0,1 9,12A3,3 0 0,1 12,9Z"})
    except Exception:
        pass
    with open(navi_path, "w") as nf:
        json.dump(items, nf, indent=2)
db_path = "/usr/data/printer_data/database/moonraker-sql.db"
if os.path.isfile(db_path):
    con = sqlite3.connect(db_path)
    rows = con.execute("SELECT key, value FROM namespace_store WHERE namespace=\"webcams\"").fetchall()
    if not any(json.loads(v.decode() if isinstance(v, bytes) else v).get("name") == "Material DB" for _, v in rows):
        uid = str(uuid.uuid4())
        entry = {"name": "Material DB", "location": "printer", "service": "iframe", "target_fps": 15, "target_fps_idle": 5, "stream_url": "/material-db/", "snapshot_url": "", "flip_horizontal": False, "flip_vertical": False, "rotation": 0, "source": "database", "extra_data": {}, "uid": uid}
        con.execute("INSERT INTO namespace_store (namespace, key, value) VALUES (\"webcams\", ?, ?)", (uid, json.dumps(entry).encode()))
        con.commit()
    con.close()
' 2>/dev/null || true
}

function install_cfs_material_editor(){
  cfs_material_editor_message
  local mode_choice
  echo -e " ${white}Select installation mode:${white}"
  echo -e "   ${cyan}1)${white} Local on K1C (runs full editor on printer, port 8088)"
  echo -e "   ${cyan}2)${white} Remote Server / VM (offloads editor to VM, installs K1C DB-Bridge on port 8089)"
  while true; do
    read -p " ${white}Choose mode (${cyan}1${white}/${cyan}2${white}, or ${cyan}q${white} to cancel): ${yellow}" mode_choice
    case "${mode_choice}" in
      1)
        echo -e "${white}"
        [ -x "$K1C_BRIDGE_SVC" ] && "$K1C_BRIDGE_SVC" stop >/dev/null 2>&1 || true
        rm -f "$K1C_BRIDGE_SVC" && rm -rf "$K1C_BRIDGE_DIR"
        [ -x "$K1C_BRIDGE_SVC" ] && "$K1C_BRIDGE_SVC" stop >/dev/null 2>&1 || true
        rm -f "$K1C_BRIDGE_SVC" && rm -rf "$K1C_BRIDGE_DIR"
        mkdir -p "$CFS_MAT_EDITOR_DEST_FOLDER"
        for _f in server.py index.html Send_Filament_to_K1C.bat; do cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/$_f" "$CFS_MAT_EDITOR_DEST_FOLDER/"; done
        for _f in i18n.js orca_sync.js orca_defaults.py; do cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/$_f" "$CFS_MAT_EDITOR_DEST_FOLDER/" 2>/dev/null || true; done
        chmod 755 "$CFS_MAT_EDITOR_DEST_FOLDER/server.py"
        printf '#!/bin/sh\nPIDFILE="/var/run/cfs_material_editor.pid"\nPY_BIN="/usr/data/moonraker/moonraker-env/bin/python"\n[ -x "$PY_BIN" ] || PY_BIN="$(command -v python3 || command -v python)"\ncase "$1" in\n  start) export MALLOC_ARENA_MAX=2 PYTHONOPTIMIZE=1; start-stop-daemon -S -b -m -p "$PIDFILE" -x "$PY_BIN" -- /usr/data/cfs-material-editor/server.py ;;\n  stop) start-stop-daemon -K -p "$PIDFILE" 2>/dev/null || true; rm -f "$PIDFILE" ;;\n  restart) "$0" stop; "$0" start ;;\nesac\n' > "$CFS_MAT_EDITOR_SVC"
        chmod 755 "$CFS_MAT_EDITOR_SVC"
        setup_mainsail_matdb_links && configure_material_db_nginx
        read -p "Optional: Mount NAS / OpenMediaVault via NFS for zero-RAM network sync? [y/N]: " use_nfs
        case "$use_nfs" in
          Y|y)
            read -p "  NAS IP address (e.g. 192.168.178.40): " nfs_ip
            read -p "  NFS export path (e.g. /export/Media): " nfs_exp
            read -p "  Subfolder for OrcaSlicer filaments [OrcaSlicer_Filaments]: " nfs_sub
            [ -z "$nfs_sub" ] && nfs_sub="OrcaSlicer_Filaments"
            read -p "  Windows UNC path [\\\\${nfs_ip}\\Media\\${nfs_sub}]: " win_unc
            [ -z "$win_unc" ] && win_unc="\\\\${nfs_ip}\\Media\\${nfs_sub}"
            if [ -n "$nfs_ip" ] && [ -n "$nfs_exp" ]; then
              mkdir -p /usr/data/orca_share
              printf '#!/bin/sh\ncase "$1" in\n  start) mkdir -p /usr/data/orca_share; mount -t nfs -o nolock,soft,timeo=30 %s:%s /usr/data/orca_share 2>/dev/null || true ;;\n  stop) umount -l /usr/data/orca_share 2>/dev/null || true ;;\n  restart) "$0" stop; "$0" start ;;\nesac\n' "$nfs_ip" "$nfs_exp" > /usr/apps/etc/init.d/S98orca_nfs
              chmod 755 /usr/apps/etc/init.d/S98orca_nfs
              /usr/apps/etc/init.d/S98orca_nfs start
              mkdir -p "/usr/data/orca_share/${nfs_sub}"
              python3 -c "import json,os; p='/usr/data/cfs-material-editor/settings.json'; d=json.load(open(p)) if os.path.exists(p) else {}; d.update({'orca_sync_mode':'network','orca_net_dir':'/usr/data/orca_share/${nfs_sub}','orca_win_unc':r'${win_unc}'}); json.dump(d,open(p,'w'),indent=2)"
              ok_msg "NFS share mounted at /usr/data/orca_share/${nfs_sub} (0 MB RAM overhead)!"
            fi
            ;;
        esac
        "$CFS_MAT_EDITOR_SVC" restart >/dev/null 2>&1 || true
        ok_msg "CFS-C Material Database Editor (Local) installed!"
        return;;
      2)
        local vm_ip
        read -p " ${white}Enter Companion VM IP address (e.g. 192.168.178.191): ${yellow}" vm_ip
        vm_ip=$(echo "$vm_ip" | tr -d ' \r\n')
        [ -z "$vm_ip" ] && error_msg "Invalid IP!" && return
        echo -e "${white}"
        [ -x "$CFS_MAT_EDITOR_SVC" ] && "$CFS_MAT_EDITOR_SVC" stop >/dev/null 2>&1 || true
        rm -f "$CFS_MAT_EDITOR_SVC" && rm -rf "$CFS_MAT_EDITOR_DEST_FOLDER"
        mkdir -p "$K1C_BRIDGE_DIR"
        echo "$vm_ip" > "$K1C_BRIDGE_DIR/vm_host"
        cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/bridge.py" "$K1C_BRIDGE_DIR/bridge.py"
        chmod 755 "$K1C_BRIDGE_DIR/bridge.py"
        printf '#!/bin/sh\nPIDFILE="/var/run/k1c_db_bridge.pid"\nPY_BIN="/usr/data/moonraker/moonraker-env/bin/python"\n[ -x "$PY_BIN" ] || PY_BIN="$(command -v python3 || command -v python)"\ncase "$1" in\n  start) start-stop-daemon -S -b -m -p "$PIDFILE" -x "$PY_BIN" -- /usr/data/k1c-db-bridge/bridge.py ;;\n  stop) start-stop-daemon -K -p "$PIDFILE" 2>/dev/null || true; killall -f bridge.py 2>/dev/null || true; rm -f "$PIDFILE" ;;\n  restart) "$0" stop; sleep 1; "$0" start ;;\nesac\n' > "$K1C_BRIDGE_SVC"
        chmod 755 "$K1C_BRIDGE_SVC"
        setup_mainsail_matdb_links && configure_material_db_nginx
        "$K1C_BRIDGE_SVC" restart >/dev/null 2>&1 || true
        ok_msg "K1C DB-Bridge installed (port 8089) & Nginx proxied to VM ($vm_ip:8088)!"
        return;;
      Q|q|N|n) error_msg "Installation canceled!"; return;;
      *) error_msg "Please select 1, 2 or q!";;
    esac
  done
}

function remove_mainsail_matdb_links() {
  local PY_BIN="/usr/data/moonraker/moonraker-env/bin/python"
  [ -x "$PY_BIN" ] || PY_BIN="$(command -v python3 || command -v python)"
  "$PY_BIN" -c '
import os, json, sqlite3
navi_path = "/usr/data/printer_data/config/.theme/navi.json"
if os.path.isfile(navi_path):
    items = json.load(open(navi_path))
    items = [it for it in items if it.get("title") not in ("Material DB", "Spoolman", "Spoolman DB")]
    with open(navi_path, "w") as nf:
        json.dump(items, nf, indent=2)
db_path = "/usr/data/printer_data/database/moonraker-sql.db"
if os.path.isfile(db_path):
    con = sqlite3.connect(db_path)
    rows = con.execute("SELECT key, value FROM namespace_store WHERE namespace=\"webcams\"").fetchall()
    for k, v in rows:
        try:
            if json.loads(v.decode() if isinstance(v, bytes) else v).get("name") == "Material DB":
                con.execute("DELETE FROM namespace_store WHERE namespace=\"webcams\" AND key=?", (k,))
        except Exception:
            pass
    con.commit()
    con.close()
' 2>/dev/null || true
}

function remove_cfs_material_editor(){
  cfs_material_editor_message
  local yn
  while true; do
    remove_msg "CFS-C Material Database Editor / DB-Bridge" yn
    case "${yn}" in
      Y|y)
        echo -e "${white}"
        [ -x "$CFS_MAT_EDITOR_SVC" ] && "$CFS_MAT_EDITOR_SVC" stop >/dev/null 2>&1 || true
        rm -f "$CFS_MAT_EDITOR_SVC" && rm -rf "$CFS_MAT_EDITOR_DEST_FOLDER"
        [ -x "$K1C_BRIDGE_SVC" ] && "$K1C_BRIDGE_SVC" stop >/dev/null 2>&1 || true
        rm -f "$K1C_BRIDGE_SVC" && rm -rf "$K1C_BRIDGE_DIR"
        remove_material_db_nginx
        remove_mainsail_matdb_links
        ok_msg "CFS-C Material Database Editor / DB-Bridge removed!"
        return;;
      N|n) error_msg "Deletion canceled!"; return;;
      *) error_msg "Please select a correct choice!";;
    esac
  done
}
