#!/bin/sh

CAN_STAB_SRC="${HS_FILES}/can-cutter-stabilizer/can_cutter_stabilizer.py"
CAN_STAB_DST="${KLIPPER_EXTRAS_FOLDER}/can_cutter_stabilizer.py"

function install_can_cutter_stabilizer() {
  mkdir -p "$(dirname "$CAN_STAB_DST")"
  cp -f "$CAN_STAB_SRC" "$CAN_STAB_DST"
  chmod 644 "$CAN_STAB_DST"
  if [ -f "$PRINTER_CFG" ] && ! grep -q "^\[can_cutter_stabilizer\]" "$PRINTER_CFG"; then
    python3 - << 'PY'
p = "/usr/data/printer_data/config/printer.cfg"
txt = open(p, "r", encoding="utf-8").read()
marker = "#*# <---------------------- SAVE_CONFIG ---------------------->"
block = "\n[can_cutter_stabilizer]\nmin_timeout: 0.35\n"
if marker in txt:
    txt = txt.replace(marker, block + "\n" + marker, 1)
else:
    txt = txt.rstrip() + "\n" + block
open(p, "w", encoding="utf-8", newline="\n").write(txt)
PY
  fi
}

function remove_can_cutter_stabilizer() {
  rm -f "$CAN_STAB_DST"
  if [ -f "$PRINTER_CFG" ]; then
    python3 - << 'PY'
import re
p = "/usr/data/printer_data/config/printer.cfg"
txt = open(p, "r", encoding="utf-8").read()
txt = re.sub(r"\n?\[can_cutter_stabilizer\][^\[]*", "\n", txt)
open(p, "w", encoding="utf-8", newline="\n").write(txt)
PY
  fi
}
