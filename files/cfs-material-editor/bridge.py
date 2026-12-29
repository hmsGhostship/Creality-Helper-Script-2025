#!/usr/bin/env python3
import glob
import json
import os
import shutil
import sqlite3
import subprocess
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DB_PATH = "/usr/data/creality/gui/config/material_database.json"
APP_DB_PATHS = glob.glob("/usr/apps/etc/gui/resource/box/*CFS-C/material_database.json")
SQL_DBS = [
    "/usr/data/printer_data/database/nexusp-sql.db",
    "/usr/data/printer_data/database/moonraker-sql.db",
]
MOONRAKER_STATUS_URL = "http://127.0.0.1:7126/printer/objects/query?print_stats"


class BridgeHandler(BaseHTTPRequestHandler):
    def address_string(self):
        return self.client_address[0]

    def log_message(self, *args):
        pass

    def _send(self, code, obj):
        raw = json.dumps(obj, separators=(",", ":")).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path == "/box_info":
            try:
                con = sqlite3.connect(SQL_DBS[0], timeout=1.5)
                row = con.execute(
                    "SELECT value FROM namespace_store WHERE namespace='color_box' AND key='box_info'"
                ).fetchone()
                con.close()
                raw = json.loads(row[0]) if row and row[0] else {}
                self._send(200, {"ok": True, "box_info": raw})
            except Exception as e:
                self._send(500, {"ok": False, "error": str(e), "box_info": {}})

        elif self.path == "/pull_db":
            try:
                with open(DB_PATH, "r", encoding="utf-8") as f:
                    self._send(200, {"ok": True, "db": json.load(f)})
            except Exception as e:
                self._send(500, {"ok": False, "error": str(e)})

        elif self.path == "/restart_nexusp":
            self._handle_restart_nexusp()
        elif self.path == "/editor_url":
            url_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "editor_url.txt")
            url = open(url_file, "r", encoding="utf-8").read().strip() if os.path.exists(url_file) else ""
            self._send(200, {"ok": True, "editor_url": url})
        else:
            self._send(404, {"ok": False})

    def _handle_restart_nexusp(self):
        try:
            with urllib.request.urlopen(MOONRAKER_STATUS_URL, timeout=1.5) as r:
                st = (
                    json.loads(r.read().decode("utf-8"))
                    .get("result", {})
                    .get("status", {})
                    .get("print_stats", {})
                    .get("state", "")
                )
            if st in ("printing", "paused"):
                self._send(409, {"ok": False, "error": "Printer is busy"})
                return
        except Exception as e:
            self._send(503, {"ok": False, "error": f"Status check failed: {e}"})
            return
        scripts = sorted(glob.glob("/usr/apps/etc/init.d/*nexusp*"))
        if not scripts:
            self._send(404, {"ok": False, "error": "nexusp init script not found"})
            return
        subprocess.Popen(["sh", "-c", f"sleep 0.3 && {scripts[0]} restart >/dev/null 2>&1"])
        self._send(200, {"ok": True, "script": scripts[0]})

    def do_POST(self):
        if self.path == "/restart_nexusp":
            self._handle_restart_nexusp()
        elif self.path == "/set_editor_url":
            try:
                ln = int(self.headers.get("Content-Length", 0))
                body = json.loads(self.rfile.read(ln).decode("utf-8"))
                url = str(body.get("editor_url", "")).strip()
                if url:
                    url_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "editor_url.txt")
                    with open(url_file, "w", encoding="utf-8") as uf:
                        uf.write(url)
                self._send(200, {"ok": True, "editor_url": url})
            except Exception as e:
                self._send(500, {"ok": False, "error": str(e)})
        elif self.path == "/sync_targets":
            try:
                ln = int(self.headers.get("Content-Length", 0))
                body = json.loads(self.rfile.read(ln).decode("utf-8"))

                if "full_db" in body:
                    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
                    tmp = DB_PATH + ".tmp"
                    with open(tmp, "w", encoding="utf-8") as f:
                        json.dump(
                            body["full_db"], f, separators=(",", ":"), ensure_ascii=False
                        )
                    os.replace(tmp, DB_PATH)
                    try:
                        shutil.chown(DB_PATH, user="creality", group="creality")
                    except Exception:
                        pass

                if "cfs_payload" in body:
                    for ap in APP_DB_PATHS:
                        if os.path.exists(ap):
                            if not os.path.exists(ap + ".bak"):
                                shutil.copy2(ap, ap + ".bak")
                            tmp = ap + ".tmp"
                            with open(tmp, "w", encoding="utf-8") as af:
                                json.dump(
                                    body["cfs_payload"], af, ensure_ascii=False, indent=2
                                )
                            os.replace(tmp, ap)
                            try:
                                shutil.chown(ap, user="creality", group="creality")
                            except Exception:
                                pass

                if "brand_opts" in body and "mat_ids" in body:
                    for sdb in SQL_DBS:
                        if os.path.exists(sdb):
                            con = sqlite3.connect(sdb, timeout=2.0)
                            cur = con.cursor()
                            if cur.execute(
                                "SELECT 1 FROM namespace_store WHERE namespace='color_box' LIMIT 1"
                            ).fetchone():
                                cur.execute(
                                    "INSERT OR REPLACE INTO namespace_store (namespace, key, value) VALUES ('color_box', 'brand_options', ?)",
                                    (json.dumps(body["brand_opts"], separators=(",", ":")),),
                                )
                                cur.execute(
                                    "INSERT OR REPLACE INTO namespace_store (namespace, key, value) VALUES ('color_box', 'material_ids', ?)",
                                    (json.dumps(body["mat_ids"], separators=(",", ":")),),
                                )
                                con.commit()
                            con.close()

                self._send(200, {"ok": True})
            except Exception as e:
                self._send(500, {"ok": False, "error": str(e)})
        else:
            self._send(404, {"ok": False})


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8089), BridgeHandler).serve_forever()
