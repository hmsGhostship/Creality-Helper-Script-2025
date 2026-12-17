#!/bin/sh

function can_cutter_stabilizer_message() {
  top_line
  title 'CFS-C CAN Buffer-Cutter Timeout Stabilizer' "${yellow}"
  inner_line
  hr
  echo -e " │ ${cyan}Raises the CAN response timeout for the CFS-C buffer cutter   ${white}│"
  echo -e " │ ${cyan}module (addr 0x05) so short CPU spikes do not trigger false   ${white}│"
  echo -e " │ ${cyan}FS5007 (Cutter disconnected) errors on Klipper / display.     ${white}│"
  hr
  bottom_line
}

function apply_can_cutter_stabilizer_files() {
  mkdir -p "$KLIPPER_EXTRAS_FOLDER"
  cp -f "${HS_FILES}/can-cutter-stabilizer/can_cutter_stabilizer.py" "${KLIPPER_EXTRAS_FOLDER}/can_cutter_stabilizer.py"
  chmod 644 "${KLIPPER_EXTRAS_FOLDER}/can_cutter_stabilizer.py"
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

function install_can_cutter_stabilizer() {
  can_cutter_stabilizer_message
  local yn
  while true; do
    install_msg "CFS-C CAN Buffer-Cutter Timeout Stabilizer" yn
    case "${yn}" in
      Y|y)
        echo -e "${white}"
        apply_can_cutter_stabilizer_files
        echo -e "Info: Restarting Klipper service..."
        restart_klipper
        ok_msg "CFS-C CAN Buffer-Cutter Timeout Stabilizer has been installed!"
        return;;
      N|n)
        error_msg "Installation canceled!"
        return;;
      *)
        error_msg "Please select a correct choice!";;
    esac
  done
}

function remove_can_cutter_stabilizer() {
  can_cutter_stabilizer_message
  local yn
  while true; do
    remove_msg "CFS-C CAN Buffer-Cutter Timeout Stabilizer" yn
    case "${yn}" in
      Y|y)
        echo -e "${white}"
        rm -f "${KLIPPER_EXTRAS_FOLDER}/can_cutter_stabilizer.py"
        if [ -f "$PRINTER_CFG" ]; then
          python3 - << 'PY'
import re
p = "/usr/data/printer_data/config/printer.cfg"
txt = open(p, "r", encoding="utf-8").read()
txt = re.sub(r"\n?\[can_cutter_stabilizer\][^\[]*", "\n", txt)
open(p, "w", encoding="utf-8", newline="\n").write(txt)
PY
        fi
        echo -e "Info: Restarting Klipper service..."
        restart_klipper
        ok_msg "CFS-C CAN Buffer-Cutter Timeout Stabilizer has been removed!"
        return;;
      N|n)
        error_msg "Deletion canceled!"
        return;;
      *)
        error_msg "Please select a correct choice!";;
    esac
  done
}
