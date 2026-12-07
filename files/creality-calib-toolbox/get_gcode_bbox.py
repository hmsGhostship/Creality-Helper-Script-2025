import sys, re, json, os, urllib.request, urllib.parse

fn = (sys.argv[1] if len(sys.argv) > 1 else "").lstrip("/")
path = os.path.join("/usr/data/printer_data/gcodes", fn)
xs, ys = [], []
if os.path.isfile(path):
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        for i in range(400):
            line = f.readline()
            if not line:
                break
            if "EXCLUDE_OBJECT_DEFINE" in line and "POLYGON=" in line:
                m = re.search(r"POLYGON=(\[\[.*?\]\])", line)
                if m:
                    pts = json.loads(m.group(1))
                    for p in pts:
                        xs.append(float(p[0]))
                        ys.append(float(p[1]))

if xs and ys:
    xmin = max(10.0, min(xs) - 5.0)
    ymin = max(10.0, min(ys) - 5.0)
    xmax = min(210.0, max(xs) + 5.0)
    ymax = min(210.0, max(ys) + 5.0)
    cmd = (
        f'SET_GCODE_VARIABLE MACRO=_ORCA_CALIB_DATA VARIABLE=min_pos VALUE=\'"{xmin:.2f},{ymin:.2f}"\'\n'
        f'SET_GCODE_VARIABLE MACRO=_ORCA_CALIB_DATA VARIABLE=max_pos VALUE=\'"{xmax:.2f},{ymax:.2f}"\''
    )
else:
    cmd = (
        'SET_GCODE_VARIABLE MACRO=_ORCA_CALIB_DATA VARIABLE=min_pos VALUE=\'""\'\n'
        'SET_GCODE_VARIABLE MACRO=_ORCA_CALIB_DATA VARIABLE=max_pos VALUE=\'""\''
    )

print(cmd)
host = "127.0.0.1"
url = f"http://{host}:7125/printer/gcode/script?script=" + urllib.parse.quote(cmd)
try:
    urllib.request.urlopen(url, timeout=2)
except Exception:
    pass
