#!/usr/bin/env python3
import os, sys, time

HEADER = "#*# <---------------------- SAVE_CONFIG ---------------------->"
CFG_PATH = "/usr/data/printer_data/config/printer.cfg"

def merge_save_config(cfg_path=CFG_PATH):
    if not os.path.isfile(cfg_path):
        return False
    with open(cfg_path, "r", encoding="utf-8", errors="replace") as f:
        lines = f.readlines()
    if sum(1 for ln in lines if ln.startswith(HEADER)) <= 1:
        return False

    out, sec_order, sections, cur_sec, in_sc = [], [], {}, None, False
    for ln in lines:
        if ln.startswith(HEADER):
            in_sc, cur_sec = True, None
            continue
        if in_sc:
            if not ln.startswith("#*#"):
                in_sc = False
                out.append(ln)
                continue
            if "DO NOT EDIT THIS BLOCK OR BELOW" in ln or ln.strip() == "#*#":
                continue
            s = ln[3:].strip()
            if s.startswith("[") and s.endswith("]"):
                cur_sec = s
                if cur_sec not in sections:
                    sec_order.append(cur_sec)
                    sections[cur_sec] = []
                elif cur_sec != "[serial_can]":
                    sections[cur_sec] = []
            elif cur_sec:
                if cur_sec == "[serial_can]" and "=" in s:
                    k = s.split("=", 1)[0].strip()
                    sections[cur_sec] = [x for x in sections[cur_sec] if x[3:].split("=", 1)[0].strip() != k]
                sections[cur_sec].append(ln if ln.endswith("\n") else ln + "\n")
        else:
            out.append(ln)

    while out and out[-1].strip() == "":
        out.pop()

    out.append("\n" + HEADER + "\n")
    out.append("#*# DO NOT EDIT THIS BLOCK OR BELOW. The contents are auto-generated.\n#*#\n")
    for sec in sec_order:
        if sections[sec]:
            out.append("#*# " + sec + "\n")
            out.extend(sections[sec])

    tmp = cfg_path + ".merge_tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.writelines(out)
    os.replace(tmp, cfg_path)
    return True

def main():
    if "--once" in sys.argv:
        if merge_save_config():
            print("Merged duplicate SAVE_CONFIG blocks in printer.cfg")
        return
    last_mt = 0.0
    while True:
        try:
            mt = os.path.getmtime(CFG_PATH)
            if mt != last_mt:
                if merge_save_config(CFG_PATH):
                    mt = os.path.getmtime(CFG_PATH)
                last_mt = mt
        except Exception:
            pass
        time.sleep(5)

if __name__ == "__main__":
    main()
