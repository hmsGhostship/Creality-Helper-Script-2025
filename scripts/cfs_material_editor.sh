#!/bin/sh

set -e

function cfs_material_editor_message(){
  top_line
  title 'CFS-C Material Database Editor (port 8088)' "${yellow}"
  inner_line
  hr
  echo -e " │ ${cyan}Web UI to add, clone & edit custom filament profiles in        ${white}│"
  echo -e " │ ${cyan}Creality's material_database.json (port 8088).                 ${white}│"
  hr
  bottom_line
}

function configure_material_db_nginx() {
  local nginx_cfg="/usr/data/nginx/nginx/nginx.conf"
  [ ! -f "$nginx_cfg" ] && return 0
  python3 - "$nginx_cfg" << 'EOF'
import sys
p = sys.argv[1]
with open(p, "r", encoding="utf-8") as f:
    txt = f.read()

if "location /material-db/" not in txt:
    block = """        location /material-db/ {
            proxy_pass http://localhost:8088/;
            proxy_set_header Host $http_host;
            proxy_set_header X-Real-IP $remote_addr;
        }

"""
    if "        location /cfs-gate/ {" in txt:
        txt = txt.replace("        location /cfs-gate/ {", block + "        location /cfs-gate/ {")
    elif "        location /webcam/ {" in txt:
        txt = txt.replace("        location /webcam/ {", block + "        location /webcam/ {")
    with open(p, "w", encoding="utf-8") as f:
        f.write(txt)
EOF
  type restart_nginx >/dev/null 2>&1 && restart_nginx || /usr/apps/etc/init.d/S50nginx restart >/dev/null 2>&1 || true
}

function remove_material_db_nginx() {
  local nginx_cfg="/usr/data/nginx/nginx/nginx.conf"
  [ ! -f "$nginx_cfg" ] && return 0
  python3 - "$nginx_cfg" << 'EOF'
import re, sys
p = sys.argv[1]
with open(p, "r", encoding="utf-8") as f:
    txt = f.read()
txt = re.sub(r"
?\s*location /material-db/ \{[^}]*\}
?", "
", txt)
with open(p, "w", encoding="utf-8") as f:
    f.write(txt)
EOF
  type restart_nginx >/dev/null 2>&1 && restart_nginx || /usr/apps/etc/init.d/S50nginx restart >/dev/null 2>&1 || true
}

function install_cfs_material_editor(){
  cfs_material_editor_message
  local yn
  while true; do
    install_msg "CFS-C Material Database Editor" yn
    case "${yn}" in
      Y|y)
        echo -e "${white}"
        mkdir -p "$CFS_MAT_EDITOR_DEST_FOLDER"
        cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/server.py" "$CFS_MAT_EDITOR_DEST_FOLDER/server.py"
        cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/index.html" "$CFS_MAT_EDITOR_DEST_FOLDER/index.html"
        cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/i18n.js" "$CFS_MAT_EDITOR_DEST_FOLDER/i18n.js" 2>/dev/null || true
        cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/Send_Filament_to_K1C.bat" "$CFS_MAT_EDITOR_DEST_FOLDER/Send_Filament_to_K1C.bat"
        chmod 755 "$CFS_MAT_EDITOR_DEST_FOLDER/server.py"

        cat << 'SVC' > "$CFS_MAT_EDITOR_SVC"
#!/bin/sh
PIDFILE="/var/run/cfs_material_editor.pid"
PY_BIN="/usr/data/moonraker/moonraker-env/bin/python"
[ -x "$PY_BIN" ] || PY_BIN="$(command -v python3 || command -v python)"

sync_ip() {
  for i in 1 2 3 4 5 6 7 8 9 10; do
    DRUCKER_IP=$(ip -4 addr show 2>/dev/null | awk '/inet / && $2 !~ /^127\./ {sub(/\/.*/, "", $2); print $2; exit}')
    [ -n "$DRUCKER_IP" ] && break
    sleep 2
  done
  [ -z "$DRUCKER_IP" ] && return 0
  export DRUCKER_IP
  "$PY_BIN" -c '
import os, json, sqlite3, uuid
ip = os.environ.get("DRUCKER_IP", "")
if not ip:
    exit(0)

navi_path = "/usr/data/printer_data/config/.theme/navi.json"
if os.path.isdir("/usr/data/mainsail"):
    os.makedirs(os.path.dirname(navi_path), exist_ok=True)
    items = []
    if os.path.isfile(navi_path):
        try:
            with open(navi_path, "r") as f:
                items = json.load(f)
        except Exception:
            items = []
    found = False
    for it in items:
        if it.get("title") == "Material DB":
            it["href"] = f"http://{ip}:8088"
            found = True
    if not found:
        items.append({
            "title": "Material DB",
            "href": f"http://{ip}:8088",
            "target": "_blank",
            "icon": "M12,3C7.58,3 4,4.79 4,7C4,9.21 7.58,11 12,11C16.42,11 20,9.21 20,7C20,4.79 16.42,3 12,3M4,9V12C4,14.21 7.58,16 12,16C16.42,16 20,14.21 20,12V9C20,11.21 16.42,13 12,13C7.58,13 4,11.21 4,9M4,14V17C4,19.21 7.58,21 12,21C16.42,21 20,19.21 20,17V14C20,16.21 16.42,18 12,18C7.58,18 4,16.21 4,14Z"
        })
    with open(navi_path, "w") as f:
        json.dump(items, f, indent=2)

db_path = "/usr/data/printer_data/database/moonraker-sql.db"
if os.path.isfile(db_path):
    con = sqlite3.connect(db_path)
    rows = con.execute("SELECT key, value FROM namespace_store WHERE namespace=\"webcams\"").fetchall()
    updated = False
    for k, v in rows:
        data = json.loads(v.decode() if isinstance(v, bytes) else v)
        if data.get("name") == "Material DB":
            data["stream_url"] = "/material-db/"
            con.execute("UPDATE namespace_store SET value=? WHERE namespace=\"webcams\" AND key=?", (json.dumps(data).encode(), k))
            updated = True
    if not updated:
        uid = str(uuid.uuid4())
        entry = {"name": "Material DB", "location": "printer", "service": "iframe", "target_fps": 15, "target_fps_idle": 5, "stream_url": "/material-db/", "snapshot_url": "", "flip_horizontal": False, "flip_vertical": False, "rotation": 0, "source": "database", "extra_data": {}, "uid": uid}
        con.execute("INSERT INTO namespace_store (namespace, key, value) VALUES (\"webcams\", ?, ?)", (uid, json.dumps(entry).encode()))
    con.commit()
    con.close()
' 2>/dev/null || true
}

case "$1" in
  start)
    sync_ip &
    export MALLOC_ARENA_MAX=2 PYTHONOPTIMIZE=1
    start-stop-daemon -S -b -m -p "$PIDFILE" -x "$PY_BIN" -- /usr/data/cfs-material-editor/server.py
    ;;
  stop)
    start-stop-daemon -K -p "$PIDFILE" 2>/dev/null || true
    rm -f "$PIDFILE"
    ;;
  restart)
    "$0" stop
    "$0" start
    ;;
esac
SVC
        chmod 755 "$CFS_MAT_EDITOR_SVC"

        if [ -d "/usr/data/mainsail" ]; then
          mkdir -p /usr/data/printer_data/config/.theme
          CUSTOM_JS="/usr/data/printer_data/config/.theme/custom.js"
          touch "$CUSTOM_JS"
          if ! grep -q "fixMatDbSidebarLink" "$CUSTOM_JS"; then
            cat << 'JS' >> "$CUSTOM_JS"

/* CFS-Material-DB Dynamic IP Link START */
(function () {
  var matDbUrl = "http://" + window.location.hostname + ":8088/";
  function fixMatDbSidebarLink() {
    document.querySelectorAll(".v-navigation-drawer a.v-list-item, nav a").forEach(function (navLink) {
      var txt = (navLink.textContent || "").trim();
      if (txt === "Material DB" || txt === "MATERIAL-DB" || txt === "MATERIAL DB") {
        if (navLink.href !== matDbUrl) {
          navLink.href = matDbUrl;
          navLink.target = "_blank";
          navLink.rel = "noopener";
        }
      }
    });
  }
  new MutationObserver(fixMatDbSidebarLink).observe(document.body, { childList: true, subtree: true });
  fixMatDbSidebarLink();
})();
/* CFS-Material-DB Dynamic IP Link END */
JS
          fi
          chown -R creality:creality /usr/data/printer_data/config/.theme 2>/dev/null || true
        fi

        configure_material_db_nginx
        "$CFS_MAT_EDITOR_SVC" restart >/dev/null 2>&1 || true
        sleep 1
        ok_msg "CFS-C Material Database Editor installed! Open http://$(ip -4 addr show 2>/dev/null | awk '/inet / && $2 !~ /^127\./ {sub(/\/.*/, "", $2); print $2; exit}'):8088"
        return;;
      N|n) error_msg "Installation canceled!"; return;;
      *) error_msg "Please select a correct choice!";;
    esac
  done
}

function remove_cfs_material_editor(){
  cfs_material_editor_message
  local yn
  while true; do
    remove_msg "CFS-C Material Database Editor" yn
    case "${yn}" in
      Y|y)
        echo -e "${white}"
        [ -x "$CFS_MAT_EDITOR_SVC" ] && "$CFS_MAT_EDITOR_SVC" stop >/dev/null 2>&1 || true
        rm -f "$CFS_MAT_EDITOR_SVC"
        rm -rf "$CFS_MAT_EDITOR_DEST_FOLDER"

        PY_BIN="/usr/data/moonraker/moonraker-env/bin/python"
        [ -x "$PY_BIN" ] || PY_BIN="$(command -v python3 || command -v python)"
        "$PY_BIN" -c '
import os, json, sqlite3

navi_path = "/usr/data/printer_data/config/.theme/navi.json"
if os.path.isfile(navi_path):
    try:
        with open(navi_path, "r") as f:
            items = json.load(f)
        items = [it for it in items if it.get("title") != "Material DB"]
        if items:
            with open(navi_path, "w") as f:
                json.dump(items, f, indent=2)
        else:
            os.remove(navi_path)
    except Exception:
        pass

custom_js = "/usr/data/printer_data/config/.theme/custom.js"
if os.path.isfile(custom_js):
    try:
        with open(custom_js, "r") as f:
            txt = f.read()
        s = "/* CFS-Material-DB Dynamic IP Link START */"
        e = "/* CFS-Material-DB Dynamic IP Link END */"
        if s in txt and e in txt:
            txt = txt.split(s)[0] + txt.split(e)[1]
            with open(custom_js, "w") as f:
                f.write(txt.strip() + "\n" if txt.strip() else "")
    except Exception:
        pass

db_path = "/usr/data/printer_data/database/moonraker-sql.db"
if os.path.isfile(db_path):
    try:
        con = sqlite3.connect(db_path)
        rows = con.execute("SELECT key, value FROM namespace_store WHERE namespace=\"webcams\"").fetchall()
        for k, v in rows:
            data = json.loads(v.decode() if isinstance(v, bytes) else v)
            if data.get("name") == "Material DB":
                con.execute("DELETE FROM namespace_store WHERE namespace=\"webcams\" AND key=?", (k,))
        con.commit()
        con.close()
    except Exception:
        pass
' 2>/dev/null || true

        remove_material_db_nginx

        ok_msg "CFS-C Material Database Editor removed!"
        return;;
      N|n) error_msg "Deletion canceled!"; return;;
      *) error_msg "Please select a correct choice!";;
    esac
  done
}