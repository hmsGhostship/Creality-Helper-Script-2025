import sys, re, json, os

fn = sys.argv[1] if len(sys.argv) > 1 else ""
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
    print(f'SET_GCODE_VARIABLE MACRO=_ORCA_CALIB_DATA VARIABLE=min_pos VALUE=\'"{xmin:.2f},{ymin:.2f}"\'')
    print(f'SET_GCODE_VARIABLE MACRO=_ORCA_CALIB_DATA VARIABLE=max_pos VALUE=\'"{xmax:.2f},{ymax:.2f}"\'')
else:
    print('SET_GCODE_VARIABLE MACRO=_ORCA_CALIB_DATA VARIABLE=min_pos VALUE=\'""\'')
    print('SET_GCODE_VARIABLE MACRO=_ORCA_CALIB_DATA VARIABLE=max_pos VALUE=\'""\'')
import urllib.request, urllib.parse
if xs and ys:
    cmd = f'SET_GCODE_VARIABLE MACRO=_ORCA_CALIB_DATA VARIABLE=min_pos VALUE=\'"{xmin:.2f},{ymin:.2f}"\'\nSET_GCODE_VARIABLE MACRO=_ORCA_CALIB_DATA VARIABLE=max_pos VALUE=\'"{xmax:.2f},{ymax:.2f}"\''
    urllib.request.urlopen("http://127.0.0" + urllib.parse.quote(cmd), timeout=2)
