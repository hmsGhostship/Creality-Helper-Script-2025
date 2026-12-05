import threading

import json, os, sqlite3, re as _re, urllib.request as _ureq, time

_GATE_STATE_FILE = "/usr/data/printer_data/database/cfs_gate_state.json"
def _load_gate_enabled():
    try:
        with open(_GATE_STATE_FILE, "r", encoding="utf-8") as f:
            return bool(json.load(f).get("enabled", True))
    except Exception:
        return True

def _save_gate_enabled(val):
    try:
        os.makedirs(os.path.dirname(_GATE_STATE_FILE), exist_ok=True)
        with open(_GATE_STATE_FILE, "w", encoding="utf-8") as f:
            json.dump({"enabled": bool(val)}, f)
    except Exception:
        pass

_PENDING_ORCA_PRINT = {"filename": "", "enabled": _load_gate_enabled()}


def _cfs_color_to_hex(val):
    if isinstance(val, int):
        return f"{val & 0xFFFFFF:06X}"
    s = str(val or "").strip().lstrip("#").upper()
    if s.isdigit():
        return f"{int(s) & 0xFFFFFF:06X}"
    s = _re.sub(r"[^0-9A-F]", "", s)
    return s[-6:] if len(s) >= 6 else ""

def _cfs_match_and_cmds(gcode_bytes):
    try:
        head = (gcode_bytes[:131072] + b"\n" + gcode_bytes[-131072:]).decode("utf-8", errors="ignore")
        types, colors, used_mm, used_g, fil_hdr = [], [], [], [], []
        for line in head.splitlines():
            if line.startswith("; filament_type ="):
                types = [t.strip().upper().replace("-", "") for t in line.split("=", 1)[1].split(";")]
            elif line.startswith("; filament_colour =") or line.startswith("; extruder_colour ="):
                if not colors:
                    colors = [_cfs_color_to_hex(c) for c in line.split("=", 1)[1].split(";")]
            elif line.startswith("; filament_used_mm ="):
                used_mm = [float(x.strip() or 0) for x in line.split("=", 1)[1].split(";")]
            elif line.startswith("; filament_used_g ="):
                used_g = [float(x.strip() or 0) for x in line.split("=", 1)[1].split(";")]
            elif line.startswith("; filament:"):
                fil_hdr = [int(x.strip()) - 1 for x in _re.split(r"[;,\s]+", line.split(":", 1)[1].strip()) if x.strip().isdigit() and int(x.strip()) > 0]
        used = [i for i, mm in enumerate(used_mm) if mm > 0.01]
        if not used and fil_hdr:
            for n in fil_hdr:
                if n not in used:
                    used.append(n)
        if not used:
            used = sorted({int(m.group(1)) for m in _re.finditer(r"(?m)^T([0-9]+)\b", head)})
        if not used:
            used = [0]
        def _base_mat(m):
            u = _re.sub(r"[^A-Z0-9]", "", str(m or "").upper())
            for pr in ("PLACF", "PETGCF", "PACF", "PLA", "PETG", "ABS", "ASA", "TPU"):
                if u.startswith(pr):
                    return pr
            return u
        def _rgb(h):
            h = _cfs_color_to_hex(h)
            return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)) if len(h) == 6 else None
        def _cmatch(c1, c2):
            a, b = _rgb(c1), _rgb(c2)
            return True if (not a or not b) else (abs(a[0] - b[0]) <= 35 and abs(a[1] - b[1]) <= 35 and abs(a[2] - b[2]) <= 35)
        reqs = []
        for t in used:
            m = types[t].strip() if t < len(types) and types[t].strip() else (types[0].strip() if types else "")
            c = colors[t] if t < len(colors) else (colors[0] if colors else "")
            g_req = used_g[t] if t < len(used_g) else ((used_mm[t] * 0.00298) if t < len(used_mm) else 0.0)
            if m:
                reqs.append((t, _base_mat(m), c, float(g_req or 0.0)))
        if not reqs:
            return True, []
        con = sqlite3.connect("/usr/data/printer_data/database/nexusp-sql.db", timeout=1.5)
        row = con.execute("SELECT value FROM namespace_store WHERE namespace='color_box' AND key='box_info'").fetchone()
        con.close()
        if not row:
            return False, []
        raw_boxes = json.loads(row[0])
        sm_rem = {}
        try:
            if load_settings().get("spoolman_host"):
                for _s in get_spoolman_slots_state().get("slots", []):
                    if isinstance(_s.get("remaining_weight"), (int, float)):
                        sm_rem[_s.get("slot")] = float(_s["remaining_weight"])
        except Exception:
            sm_rem = {}
        avail = []
        for bid in sorted(raw_boxes.keys()):
            bdata = raw_boxes.get(bid)
            if not isinstance(bdata, dict):
                continue
            bnum = int(bid.lstrip("T") or "1")
            for idx, sl in enumerate(bdata.get("list", [])):
                if sl.get("enable") == 1 and str(sl.get("type", "")).strip():
                    sid = f"{bnum}{chr(65 + idx)}"
                    tn = (bnum - 1) * 4 + idx
                    avail.append([_base_mat(sl.get("type", "")), _cfs_color_to_hex(sl.get("color", "")), sm_rem.get(sid), tn])
        pool = [list(x) for x in avail]
        cmds = []
        for rt, rm, rc, rg in reqs:
            hit = next((i for i, (am, ac, arem, atn) in enumerate(pool) if am == rm and _cmatch(rc, ac) and (arem is None or rg <= 0 or arem >= rg + 5.0)), None)
            if hit is not None:
                cmds.append(f"BOX_MODIFY_TN T{rt}=T{pool[hit][3]}")
                if pool[hit][2] is not None and rg > 0:
                    pool[hit][2] -= rg
                continue
            same_idx = next((i for i, (am, ac, arem, atn) in enumerate(avail) if am == rm and _cmatch(rc, ac) and (arem is None or rg <= 0 or arem >= rg + 5.0)), None)
            if same_idx is not None:
                cmds.append(f"BOX_MODIFY_TN T{rt}=T{avail[same_idx][3]}")
                if avail[same_idx][2] is not None and rg > 0:
                    avail[same_idx][2] -= rg
                continue
            return False, []
        return True, cmds
    except Exception:
        return True, []

def _cfs_has_matching_materials(gcode_bytes):
    return bool(_cfs_match_and_cmds(gcode_bytes)[0])
        if urlparse(self.path).path == "/cfs-gate/check":
            from urllib.parse import parse_qs
            qs = parse_qs(urlparse(self.path).query)
            fn = (qs.get("filename") or [""]).pop(0)
            gpath = os.path.join("/usr/data/printer_data/gcodes", fn.lstrip("/"))
            try:
                with open(gpath, "rb") as gf:
                    head = gf.read(65536)
                    gf.seek(0, os.SEEK_END)
                    sz = gf.tell()
                    tail = b""
                    if sz > 65536:
                        gf.seek(max(0, sz - 65536))
                        tail = gf.read(65536)
                matched, cmds = _cfs_match_and_cmds(head + b"\n" + tail)
            except Exception:
                matched, cmds = True, []
            self._send_json(200, {"match": bool(matched), "cmds": cmds, "enabled": _PENDING_ORCA_PRINT.get("enabled", True)})
            return
        p = urlparse(self.path).path
        if p == "/api/materials":
            try:
                data = load_db()
                rows = []
                for item in data.get("result", {}).get("list", []):
                    b, kv = item.get("base", {}), item.get("kvParam", {})
                    pid = str(b.get("id", ""))
                    rows.append({
                        "id": pid, "brand": b.get("brand", ""), "name": b.get("name", ""),
                        "type": b.get("meterialType", ""), "nozzle_temp": kv.get("nozzle_temperature", ""),
                        "nozzle_init": kv.get("nozzle_temperature_initial_layer", kv.get("nozzle_temperature", "")),
                        "bed_temp": kv.get("textured_plate_temp", ""), "max_vol": kv.get("filament_max_volumetric_speed", ""),
                        "density": b.get("density", 1.24), "dry_temp": b.get("dryingTemp", 55),
                        "dry_time": b.get("dryingTime", 6), "custom": pid.isdigit() and int(pid) >= 90000, "pending": pid in get_pending()
                    })
                self._send_json(200, {"ok": True, "has_backup": os.path.exists(BACKUP_PATH), "pending_count": len(get_pending()), "auto_restart_queued": _get_auto_restart_queued(), "settings": load_settings(), "items": rows})
            except Exception as e:
                self._send_json(500, {"ok": False, "error": str(e)})
            return
        if p == "/api/presets":
            data = load_db()
            by_id = {str(i.get("base", {}).get("id", "")): i for i in data.get("result", {}).get("list", [])}
            plist = []
            for r in PRESET_PACK_7:
                pid, brand, name, mtype, noz, ini, bed, mvol = r.__getitem__(0), r.__getitem__(1), r.__getitem__(2), r.__getitem__(3), r.__getitem__(4), r.__getitem__(5), r.__getitem__(6), r.__getitem__(7)
                ex = by_id.get(pid)
                if not ex:
                    plist.append({"id": pid, "brand": brand, "name": name, "type": mtype, "nozzle": noz, "bed": bed, "max_vol": mvol, "state": "new"})
                else:
                    eb, ekv = ex.get("base", {}), ex.get("kvParam", {})
                    if eb.get("brand") != brand or eb.get("name") != name or str(ekv.get("nozzle_temperature")) != str(noz) or str(ekv.get("textured_plate_temp")) != str(bed):
                        plist.append({"id": pid, "brand": brand, "name": name, "type": mtype, "nozzle": noz, "bed": bed, "max_vol": mvol, "state": "modified"})
            self._send_json(200, {"ok": True, "presets": plist})
            return
        if p == "/api/download_bat":
            host = (self.headers.get("Host") or "").partition(":").__getitem__(0).strip() or "127.0.0.1"
            with open(os.path.join(WEB_ROOT, "Send_Filament_to_K1C.bat"), "r", encoding="utf-8") as f:
                bat = f.read().replace("__IP__", host).replace("__ALLOW_CF__", "1" if load_settings().get("allow_cf") else "0").replace("\n", "\r\n").encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/octet-stream")
            self.send_header("Content-Disposition", 'attachment; filename="Send_Filament_to_K1C.bat"')
            self.send_header("Content-Length", str(len(bat)))
            self.end_headers()
            self.wfile.write(bat)
            return
        if p == "/api/export":
            import shutil, gc
            sz = os.path.getsize(DB_PATH)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Content-Disposition", 'attachment; filename="material_database.json"')
            self.send_header("Content-Length", str(sz))
            self.end_headers()
            with open(DB_PATH, "rb") as f:
                shutil.copyfileobj(f, self.wfile, length=16384)
            gc.collect()
            return
        if p == "/i18n.js":
            js_p = os.path.join(WEB_ROOT, "i18n.js")
            raw_js = open(js_p, "rb").read() if os.path.exists(js_p) else b""
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(raw_js)))
            self.end_headers()
            self.wfile.write(raw_js)
            return
        if p == "/api/ui_lang":
            langs = {}
            try:
                con = sqlite3.connect("/usr/data/printer_data/database/moonraker-sql.db")
                for ns, k, field in (("mainsail", "general", "language"), ("fluidd", "uiSettings", "locale")):
                    row = con.execute("SELECT value FROM namespace_store WHERE namespace=? AND key=?", (ns, k)).fetchone()
                    if row and row is not None:
                        raw = row.decode("utf-8", errors="ignore") if isinstance(row, (bytes, bytearray)) else str(row)
                        m = _re.search(r'"' + field + r'"\s*:\s*"([a-zA-Z_-]+)"', raw)
                        if m:
                            langs[ns] = m.group(1)
                con.close()
            except Exception:
                pass
            self._send_json(200, {"ok": True, "lang": langs.get("mainsail") or langs.get("fluidd") or "", **langs})
            return
        idx = os.path.join(WEB_ROOT, "index.html")
        with open(idx, "rb") as f: html = f.read()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(html)))
        self.end_headers()
        self.wfile.write(html)

    def do_POST(self):
        _pp = urlparse(self.path).path
        if _pp in ("/server/files/upload", "/api/files/local"):
            _forward_upload_no_autoprint(self, _pp)
            return
        if _pp == "/cfs-gate/clear":
            _PENDING_ORCA_PRINT["filename"] = ""
            self._send_json(200, {"ok": True})
            return
        if _pp == "/cfs-gate/enabled":
            cl = int(self.headers.get("Content-Length", "0") or "0")
            body = json.loads(self.rfile.read(cl).decode("utf-8") or "{}")
            _PENDING_ORCA_PRINT["enabled"] = bool(body.get("enabled", True))
            _save_gate_enabled(_PENDING_ORCA_PRINT["enabled"])
            self._send_json(200, {"ok": True, "enabled": _PENDING_ORCA_PRINT["enabled"]})
            return
        p = urlparse(self.path).path
        length = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(length).decode("utf-8")) if length else {}
        try:
            data = load_db()
            items = data.get("result", {}).get("list", [])
            tpl = next((i for i in items if i.get("base", {}).get("id") == "01001"), items)
            if p == "/api/save":
                pid = str(body.get("id", "")).strip()
                if not pid:
                    nums = [int(i["base"]["id"]) for i in items if str(i["base"].get("id", "")).isdigit() and int(i["base"]["id"]) >= 90000]
                    pid = str(max(nums + [90000]) + 1)
                entry = build_entry(tpl, pid, (body.get("brand") or "").strip() or "Custom", (body.get("name") or "").strip() or "Custom", body.get("type","PLA"),
                                    body.get("nozzle_temp",215), body.get("nozzle_init",215), body.get("bed_temp",60),
                                    body.get("max_vol",15), body.get("density",1.24), body.get("dry_temp",55), body.get("dry_time",6))
                for idx, it in enumerate(items):
                    if str(it.get("base", {}).get("id", "")) == pid:
                        items[idx] = entry; break
                else:
                    items.append(entry)
                save_db(data)
                mark_pending((pid,))
                sm_res = None
                cfg_s = load_settings()
                if cfg_s.get("spoolman_mode") in ("autopush", "autosync") and spoolman_online_status().get("online"):
                    try:
                        sm_res = full_sync_spoolman() if cfg_s.get("spoolman_mode") == "autosync" else sync_to_spoolman([pid])
                    except Exception as _sme:
                        sm_res = {"error": str(_sme)}
                self._send_json(200, {"ok": True, "id": pid, "spoolman": sm_res})
            elif p == "/api/delete":
                pid = str(body.get("id", "")).strip()
                if not (pid.isdigit() and int(pid) >= 90000):
                    self._send_json(400, {"ok": False, "error": "Stock entries are protected."}); return
                target = next((i for i in items if str(i.get("base", {}).get("id", "")) == pid), None)
                data["result"]["list"] = [i for i in items if str(i.get("base", {}).get("id", "")) != pid]
                save_db(data)
                sm_res = None
                if body.get("delete_spoolman") and target and spoolman_online_status().get("online"):
                    try:
                        tb, tkv = target.get("base", {}), target.get("kvParam", {})
                        br = str(tb.get("brand") or tkv.get("filament_vendor") or "Generic").strip()
                        nm = str(tb.get("name") or "PLA").strip()
                        sm_res = delete_from_spoolman(br, nm, pid)
                    except Exception as _sme:
                        sm_res = {"error": str(_sme)}
                self._send_json(200, {"ok": True, "spoolman": sm_res})
            elif p == "/api/import_pack7":
                sel_ids = [str(x) for x in (body.get("ids") or [r[0] for r in PRESET_PACK_7])]
                existing = {str(i.get("base", {}).get("id", "")) for i in items}
                added = sum(1 for r in PRESET_PACK_7 if r[0] in sel_ids and r[0] not in existing and not items.append(build_entry(tpl, *r)))
                save_db(data)
                mark_pending(sel_ids)
                sm_res = None
                if load_settings().get("spoolman_mode") in ("autopush", "autosync") and spoolman_online_status().get("online"):
                    try:
                        sm_res = sync_to_spoolman(sel_ids)
                    except Exception as _sme:
                        sm_res = {"error": str(_sme)}
                self._send_json(200, {"ok": True, "added": added, "spoolman": sm_res})
            elif p == "/api/import_orca":
                files = body.get("files", [])
                cfg_s = load_settings()
                allow_cf = bool(body.get("allow_cf", False)) and bool(cfg_s.get("allow_cf", False))
                added, updated, skipped_cf = 0, 0, []
                def val(d, k, default):
                    v = d.get(k, default)
                    return next(iter(v)) if isinstance(v, list) and v else (v if v not in (None, "") else default)
                for raw_f in files:
                    try:
                        cfg = json.loads(raw_f) if isinstance(raw_f, str) else raw_f
                    except Exception:
                        continue
                    raw_name = str(val(cfg, "name", "")).partition("@").__getitem__(0).strip()
                    inh = str(val(cfg, "inherits", "")).partition("@").__getitem__(0).strip()
                    probe = f"{val(cfg, 'filament_type', '')} {raw_name} {inh}".upper()
                    if ("-CF" in probe or "-GF" in probe) and not allow_cf:
                        skipped_cf.append(raw_name or inh or "CF/GF Filament")
                        continue
                    mtype = str(val(cfg, "filament_type", "")).strip()
                    if not mtype:
                        for cand in ("PLA-CF", "PETG-CF", "PA-CF", "ASA", "ABS", "PETG", "TPU", "PA", "PC", "PLA"):
                            if cand in probe:
                                mtype = cand
                                break
                        else:
                            mtype = "PLA"
                    brand = str(val(cfg, "filament_vendor", "")).strip()
                    if not brand:
                        for known in ("Creality", "Sunlu", "Jayo", "Eryone", "eSun", "Bambu", "Polymaker", "Prusament", "Anycubic", "Elegoo"):
                            if known.lower() in f"{raw_name} {inh}".lower():
                                brand = known
                                break
                        else:
                            brand = "Custom"
                    full_name = raw_name or mtype
                    if full_name.lower().startswith(brand.lower() + " "):
                        full_name = full_name[len(brand)+1:].strip()
                    t_noz = val(cfg, "nozzle_temperature", "220")
                    t_ini = val(cfg, "nozzle_temperature_initial_layer", t_noz)
                    t_bed = val(cfg, "textured_plate_temp", val(cfg, "hot_plate_temp", "60"))
                    mvol = val(cfg, "filament_max_volumetric_speed", "15")
                    dens = val(cfg, "filament_density", "1.24")
                    dry_t = 80 if "ABS" in mtype.upper() or "ASA" in mtype.upper() else (65 if "PETG" in mtype.upper() else 50)
                    match = next((it for it in items if str(it.get("base", {}).get("id", "")).isdigit() and int(it["base"]["id"]) >= 90000 and it["base"].get("brand","").lower() == brand.lower() and it["base"].get("name","").lower() == full_name.lower()), None)
                    if match:
                        pid = match["base"]["id"]
                        idx = items.index(match)
                        items[idx] = build_entry(tpl, pid, brand, full_name, mtype, t_noz, t_ini, t_bed, mvol, dens, dry_t, 6)
                        updated += 1
                    else:
                        nums = [int(i["base"]["id"]) for i in items if str(i["base"].get("id", "")).isdigit() and int(i["base"]["id"]) >= 90000]
                        pid = str(max(nums or (90000,)) + 1)
                        items.append(build_entry(tpl, pid, brand, full_name, mtype, t_noz, t_ini, t_bed, mvol, dens, dry_t, 6))
                        added += 1
                save_db(data)
                cust_ids = [str(i.get("base", {}).get("id", "")) for i in items if str(i.get("base", {}).get("id", "")).isdigit() and int(i["base"]["id"]) >= 90000]
                mark_pending(tuple(cust_ids))
                sm_res = None
                if load_settings().get("spoolman_mode") in ("autopush", "autosync") and spoolman_online_status().get("online"):
                    try:
                        sm_res = sync_to_spoolman(cust_ids)
                    except Exception as _sme:
                        sm_res = {"error": str(_sme)}
                self._send_json(200, {"ok": True, "added": added, "updated": updated, "skipped_cf": skipped_cf, "spoolman": sm_res})
            elif p == "/api/restart_cfs":
                if _is_printer_busy():
                    if load_settings().get("auto_restart_cfs", True):
                        _set_auto_restart_queued(True)
                        self._send_json(200, {"ok": True, "status": "queued"})
                    else:
                        self._send_json(200, {"ok": False, "status": "busy", "error": "Printer is busy – restart blocked until print finishes."})
                    return
                _restart_nexusp_now()
                self._send_json(200, {"ok": True, "status": "restarted"})
                return
            elif p == "/api/settings":
                s = save_settings(body.get("settings", body)); ensure_moonraker_spoolman(s); self._send_json(200, {"ok": True, "settings": s})
            elif p == "/api/spoolman_slots":
                if "slot_map" in body:
                    sc = load_settings(); sc["spoolman_slot_map"] = body.get("slot_map") or {}; save_settings(sc)
                self._send_json(200, get_spoolman_slots_state())
            elif p == "/api/spoolman_status":
                self._send_json(200, {"ok": True, **spoolman_online_status(body)})
            elif p == "/api/spoolman_test":
                info = _sm_req(_sm_url(load_settings(), body), "/info")
                self._send_json(200, {"ok": True, "version": info.get("version", "ok")})
            elif p == "/api/spoolman_preview":
                self._send_json(200, {"ok": True, "items": spoolman_preview(body)})
            elif p == "/api/spoolman_sync":
                res = full_sync_spoolman(body) if body.get("full_sync") else sync_to_spoolman(body.get("ids"), body)
                self._send_json(200, {"ok": True, **res})
            elif p == "/api/restore_backup":
                shutil.copy2(BACKUP_PATH, DB_PATH)
                self._send_json(200, {"ok": True})
        except Exception as e:
            self._send_json(500, {"ok": False, "error": str(e)})


MOONRAKER_CONF = "/usr/data/printer_data/config/moonraker.conf"
SM_QUEUE_PATH = os.path.join(WEB_ROOT, "spoolman_queue.json")

def _load_sm_queue():
    try:
        return json.load(open(SM_QUEUE_PATH)) if os.path.exists(SM_QUEUE_PATH) else {}
    except Exception:
        return {}

def _save_sm_queue(q):
    try:
        open(SM_QUEUE_PATH, "w").write(json.dumps(q, indent=2))
    except Exception:
        pass

def ensure_moonraker_spoolman(cfg=None):
    cfg = cfg or load_settings()
    if not os.path.exists(MOONRAKER_CONF): return
    h = str(cfg.get("spoolman_host") or "").strip().replace("http://","").replace("https://","").split("/")[0].strip()
    pt = str(cfg.get("spoolman_port") or 7912).strip()
    if ":" in h: h, pt = h.rsplit(":", 1)
    txt = open(MOONRAKER_CONF).read()
    if not h:
        ntxt = _re.sub(r"\n?\[spoolman\][\s\S]*?(?=\n\[|$)", "", txt).rstrip() + "\n"
    else:
        blk = f"[spoolman]\nserver: http://{h}:{pt}\nsync_rate: 5"
        ntxt = _re.sub(r"\[spoolman\][\s\S]*?(?=\n\[|$)", blk, txt, 1) if "[spoolman]" in txt else txt.rstrip() + "\n\n" + blk + "\n"
    if ntxt != txt:
        open(MOONRAKER_CONF, "w").write(ntxt)
        try: _ureq.urlopen(_ureq.Request("http://localhost:7126/server/restart", data=b"{}", method="POST"), timeout=3)
        except Exception: pass


def _auto_match_spool_for_slot(sl, spools):
    if not spools:
        return None
    sl_id = str(sl.get("id") or sl.get("material_id") or "").strip()
    sl_type = _re.sub(r"[^A-Z0-9]", "", str(sl.get("type") or "").upper())
    sl_brand = str(sl.get("brand") or sl.get("vender") or "").strip().lower()
    sl_col = _cfs_color_to_hex("" if sl.get("color") is None else sl.get("color"))
    def _pick_best(lst):
        if not lst:
            return None
        if sl_brand and sl_brand != "generic":
            b_hit = [x for x in lst if sl_brand in str(((x.get("filament") or {}).get("vendor") or {}).get("name") or "").lower()]
            if b_hit:
                lst = b_hit
        used_first = [x for x in lst if float(x.get("used_weight") or 0) > 0 and float(x.get("remaining_weight") or 0) > 5]
        chosen = next(iter(used_first)) if used_first else next(iter(lst))
        return chosen.get("id")
    # 1. Treffer über Lot-Nr / Spulen- oder Filament-Kommentar mit Creality-Material-ID + Farbe
    if sl_id:
        id_hits = []
        for sp in spools:
            lot = str(sp.get("lot_nr") or "")
            com = str(sp.get("comment") or "")
            f_com = str(((sp.get("filament") or {}).get("comment")) or "")
            all_meta = f"{lot} {com} {f_com}"
            if sl_id in all_meta or f"#{sl_id}" in all_meta or f"id:{sl_id}" in all_meta.lower():
                if not sl_col or not sp.get("_hex") or sp.get("_hex") == sl_col:
                    id_hits.append(sp)
        best_id = _pick_best(id_hits)
        if best_id is not None:
            return best_id
    # 2. Treffer über Materialtyp + Farbe + Hersteller
    cands = []
    for sp in spools:
        f = sp.get("filament") or {}
        ft = _re.sub(r"[^A-Z0-9]", "", str(f.get("material") or f.get("name") or "").upper())
        if sl_type and ft and (sl_type in ft or ft in sl_type):
            cands.append(sp)
    if sl_col:
        exact = [sp for sp in cands if sp.get("_hex") == sl_col]
        if exact:
            return _pick_best(exact)
        def _rgb(h): return (int(h[0:2],16), int(h[2:4],16), int(h[4:6],16)) if len(h)==6 else None
        a = _rgb(sl_col)
        if a:
            near = []
            for sp in cands:
                b = _rgb(sp.get("_hex") or "")
                if b and abs(a[0]-b[0])<=35 and abs(a[1]-b[1])<=35 and abs(a[2]-b[2])<=35:
                    near.append(sp)
            if near:
                return _pick_best(near)
    return _pick_best(cands) if len(cands) == 1 else None

def _fetch_enriched_spools(cfg):
    out = []
    for sp in _sm_req(_sm_url(cfg), "/spool"):
        if sp.get("archived"):
            continue
        f = sp.get("filament") or {}
        sp["_hex"] = _cfs_color_to_hex(f.get("color_hex") or "")
        out.append(sp)
    return out

def get_spoolman_slots_state():
    cfg = load_settings()
    smap = cfg.get("spoolman_slot_map") or {}
    slots, spools = [], []
    try:
        con = sqlite3.connect("/usr/data/printer_data/database/nexusp-sql.db", timeout=1.5)
        row = con.execute("SELECT value FROM namespace_store WHERE namespace='color_box' AND key='box_info'").fetchone()
        con.close()
        raw = json.loads(next(iter(row))) if row else {}
        for bid in sorted(raw):
            bn = bid.lstrip("T") or "1"
            for i, sl in enumerate(raw.get(bid, {}).get("list", [])):
                sid = f"{bn}{chr(65+i)}"
                slots.append({"slot": sid, "type": str(sl.get("type") or ""), "color": "#" + (_cfs_color_to_hex(sl.get("color")) or "9CA3AF")})
    except Exception: pass
    try:
        raw_spools = _fetch_enriched_spools(cfg)
        for sp in raw_spools:
            f = sp.get("filament") or {}
            rem = sp.get("remaining_weight")
            rem_s = f" ({int(round(rem))}g)" if isinstance(rem, (int, float)) else ""
            loc = str(sp.get("location") or f.get("location") or "").strip()
            loc_s = f" [{loc}]" if loc else ""
            spools.append({"id": sp.get("id"), "label": f"#{sp.get('id')} {(f.get('vendor') or {}).get('name','')} {f.get('name','')}{rem_s}{loc_s}".strip()})
        con = sqlite3.connect("/usr/data/printer_data/database/nexusp-sql.db", timeout=1.5)
        row = con.execute("SELECT value FROM namespace_store WHERE namespace='color_box' AND key='box_info'").fetchone()
        con.close()
        raw_box = json.loads(next(iter(row))) if row else {}
        for s_item in slots:
            sid = s_item["slot"]
            if smap.get(sid):
                s_item["resolved_id"] = smap[sid]
                s_item["mode"] = "manual"
            else:
                bn = sid[:-1]
                idx = ord(sid[-1]) - 65
                sl_obj = (raw_box.get("T" + bn) or raw_box.get(bn) or {}).get("list", [])
                sl_d = sl_obj[idx] if 0 <= idx < len(sl_obj) else {}
                aid = _auto_match_spool_for_slot(sl_d, raw_spools) if sl_d.get("enable") == 1 else None
                s_item["resolved_id"] = aid or ""
                s_item["mode"] = "auto" if aid else "none"
                rid_str = str(s_item.get("resolved_id") or "")
                if rid_str.isdigit():
                    sp_obj = next((x for x in raw_spools if str(x.get("id")) == rid_str), None)
                    if sp_obj:
                        s_item["remaining_weight"] = sp_obj.get("remaining_weight")
                        s_item["initial_weight"] = sp_obj.get("initial_weight")
    except Exception as e:
        return {"ok": True, "slots": slots, "spools": [], "slot_map": smap, "queued": _load_sm_queue(), "error": str(e)}
    return {"ok": True, "slots": slots, "spools": spools, "slot_map": smap, "queued": _load_sm_queue()}

def _active_slot():
    try:
        con = sqlite3.connect("/usr/data/printer_data/database/nexusp-sql.db", timeout=1.5)
        row = con.execute("SELECT value FROM namespace_store WHERE namespace='color_box' AND key='box_info'").fetchone()
        con.close()
        raw = json.loads(next(iter(row))) if row else {}
        for bid in sorted(raw):
            bn, bd = bid.lstrip("T") or "1", raw.get(bid) or {}
            ci = bd.get("current_slot")
            if isinstance(ci, int) and 0 <= ci < 4: return f"{bn}{chr(65+ci)}"
            for i, sl in enumerate(bd.get("list", [])):
                if sl.get("in_use") == 1 or sl.get("state") in (2, "2"): return f"{bn}{chr(65+i)}"
    except Exception: pass
    return None

def _flush_q(cfg):
    q = _load_sm_queue()
    if not q: return
    try:
        u = _sm_url(cfg)
        for k, mm in list(q.items()):
            if float(mm) > 0.1: _sm_req(u, f"/spool/{k}/use", "PUT", {"use_length": round(float(mm), 2)})
            del q[k]
        _save_sm_queue(q)
    except Exception: pass

def _sync_spool_locations(cfg, st_now, raw_spools, last_loc):
    try:
        u = _sm_url(cfg)
        def_loc = str(cfg.get("default_spool_location") or "Regal").strip() or "Regal"
        active_by_id = {}
        for s in st_now.get("slots", []):
            rid = str(s.get("resolved_id") or "").strip()
            if rid.isdigit():
                active_by_id[rid] = f"CFS-C {s.get('slot')}"
        for sp in raw_spools:
            sid = str(sp.get("id") or "").strip()
            if not sid.isdigit():
                continue
            cur_loc = str(sp.get("location") or "").strip()
            target = active_by_id.get(sid)
            if target:
                if cur_loc != target and last_loc.get(sid) != target:
                    _sm_req(u, f"/spool/{sid}", "PATCH", {"location": target})
                    last_loc[sid] = target
            elif cur_loc.startswith("CFS-C ") and last_loc.get(sid) != def_loc:
                _sm_req(u, f"/spool/{sid}", "PATCH", {"location": def_loc})
                last_loc[sid] = def_loc
    except Exception:
        pass

def _start_spoolman_slot_watcher():
    def _w():
        ls, lm, lo, last_loc = None, None, False, {}
        while True:
            try:
                if _get_auto_restart_queued() and not _is_printer_busy():
                    _restart_nexusp_now()
                cfg = load_settings()
                smap = cfg.get("spoolman_slot_map") or {}
                if cfg.get("spoolman_host"):
                    on = bool(spoolman_online_status(cfg).get("online"))
                    if on and not lo: _flush_q(cfg)
                    lo = on
                    sl = _active_slot()
                    tid = int(smap[sl]) if sl and str(smap.get(sl,"")).isdigit() else None
                    if on:
                        st_now = get_spoolman_slots_state()
                        if sl and not tid:
                            m_sl = next((x for x in st_now.get("slots", []) if x.get("slot") == sl), {})
                            if str(m_sl.get("resolved_id") or "").isdigit():
                                tid = int(m_sl["resolved_id"])
                        try:
                            _sync_spool_locations(cfg, st_now, _fetch_enriched_spools(cfg), last_loc)
                        except Exception:
                            pass
                    if tid and tid != ls:
                        r = _ureq.Request("http://localhost:7126/server/spoolman/spool_id", data=json.dumps({"spool_id": tid}).encode(), method="POST")
                        r.add_header("Content-Type", "application/json")
                        _ureq.urlopen(r, timeout=3).read()
                        ls = tid
                    ps = json.loads(_ureq.urlopen("http://localhost:7126/printer/objects/query?print_stats", timeout=2).read()).get("result",{}).get("status",{}).get("print_stats",{})
                    cm = float(ps.get("filament_used") or 0)
                    if ps.get("state") == "printing" and cm > 0:
                        if lm is not None and cm > lm and tid and not on:
                            q = _load_sm_queue()
                            q[str(tid)] = round(float(q.get(str(tid), 0)) + (cm - lm), 2)
                            _save_sm_queue(q)
                        lm = cm
                    else:
                        lm = None
                        if on: _flush_q(cfg)
            except Exception: pass
            time.sleep(2)
    threading.Thread(target=_w, daemon=True).start()

if __name__ == "__main__":
    _sync_spoolman_nav(load_settings())
    ensure_moonraker_spoolman()
    _start_gcode_ascii_watcher()
    _start_spoolman_slot_watcher()
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
