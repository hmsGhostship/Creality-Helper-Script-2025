#!/bin/sh

set -e

function oe_ram_guard_message(){
  top_line
  title 'OctoEverywhere RAM-Guard' "${yellow}"
  inner_line
  hr
  echo -e " │ ${cyan}Protects low-RAM printers (256 MB) from freezes & OOM crashes  ${white}│"
  echo -e " │ ${cyan}by blocking OctoEverywhere start below 20 MB free RAM and      ${white}│"
  echo -e " │ ${cyan}stopping it automatically if free RAM drops below 4 MB.        ${white}│"
  hr
  bottom_line
}

function _oe_ensure_shell_and_vars(){
  if [ ! -f "$KLIPPER_SHELL_FILE" ] && [ -f "$KLIPPER_SHELL_URL" ]; then
    echo -e "Info: Installing Klipper Gcode Shell Command dependency..."
    cp -f "$KLIPPER_SHELL_URL" "$KLIPPER_SHELL_FILE"
  fi
  if command -v ensure_respond_module >/dev/null 2>&1; then
    ensure_respond_module
  fi
  local VARS_FILE="${PRINTER_DATA_FOLDER}/config/variables.cfg"
  [ ! -f "$VARS_FILE" ] && echo "[Variables]" > "$VARS_FILE"
  grep -q "^\[Variables\]" "$VARS_FILE" || sed -i "1i [Variables]" "$VARS_FILE"
  if ! grep -q "^\[save_variables\]" "$PRINTER_CFG" 2>/dev/null; then
    if ! grep -rh "^\[save_variables\]" "$HS_CONFIG_FOLDER"/*.cfg >/dev/null 2>&1; then
      printf "\n[save_variables]\nfilename: %s\n" "$VARS_FILE" >> "$PRINTER_CFG"
    fi
  fi
}

function _oe_inject_include(){
  local inc_line="$1"
  local pattern="$2"
  sed -i "/${pattern}/d" "$PRINTER_CFG" 2>/dev/null || true
  if grep -q "^[[:space:]]*#[[:space:]]*CreateDate:" "$PRINTER_CFG" 2>/dev/null; then
    sed -i "/^[[:space:]]*#[[:space:]]*CreateDate:.*/a ${inc_line}" "$PRINTER_CFG"
  else
    sed -i "5i ${inc_line}" "$PRINTER_CFG"
  fi
}

function install_oe_service_control(){
  echo -e "Info: Setting up OctoEverywhere Service Control & Dashboard Status..."
  _oe_ensure_shell_and_vars

  mkdir -p "/usr/data/oe-ram-guard" "$HS_CONFIG_FOLDER"
  cp -f "${HS_FILES}/oe-ram-guard/oe_control.sh" "/usr/data/oe-ram-guard/oe_control.sh"
  chmod +x "/usr/data/oe-ram-guard/oe_control.sh"
  cp -f "${HS_FILES}/oe-ram-guard/oe_service_control.cfg" "${HS_CONFIG_FOLDER}/oe_service_control.cfg"

  _oe_inject_include "[include Helper-Script/oe_service_control.cfg]" "oe_service_control\.cfg"

  if [ -f "$MOONRAKER_CFG" ]; then
    sed -i '/octoeverywhere/d' "${PRINTER_DATA_FOLDER}/moonraker.asvc" 2>/dev/null || true
    if ! grep -q "^\[power OctoEverywhere\]" "$MOONRAKER_CFG" 2>/dev/null; then
      cat << 'PWR_EOF' >> "$MOONRAKER_CFG"

[power OctoEverywhere]
type: klipper_device
object_name: gcode_macro _OCTOEVERYWHERE
locked_while_printing: False
PWR_EOF
    fi
  fi
}

function remove_oe_service_control(){
  sed -i '/oe_service_control\.cfg/d' "$PRINTER_CFG" 2>/dev/null || true
  rm -f "${HS_CONFIG_FOLDER}/oe_service_control.cfg"
  rm -rf "/usr/data/oe-ram-guard"

  if [ -f "$MOONRAKER_CFG" ]; then
    sed -i '/^\[power OctoEverywhere\]/,/^$/d' "$MOONRAKER_CFG" 2>/dev/null || true
  fi
  curl -s -X POST "http://localhost:7126/printer/firmware_restart" >/dev/null 2>&1 || true
}

function install_oe_ram_guard_silent(){
  install_oe_service_control
  echo -e "Info: Enabling OctoEverywhere RAM-Guard protection..."
  touch "/usr/data/oe-ram-guard/guard.enabled"
  cp -f "${HS_FILES}/oe-ram-guard/oe_ram_guard.cfg" "${HS_CONFIG_FOLDER}/oe_ram_guard.cfg"

  _oe_inject_include "[include Helper-Script/oe_ram_guard.cfg]" "oe_ram_guard\.cfg"

  if [ -f "$MOONRAKER_CFG" ]; then
    if ! grep -q "^\[power OctoEverywhere RAM-Guard\]" "$MOONRAKER_CFG" 2>/dev/null; then
      cat << 'PWR_EOF' >> "$MOONRAKER_CFG"

[power OctoEverywhere RAM-Guard]
type: klipper_device
object_name: gcode_macro _OCTOEVERYWHERE_GUARD
locked_while_printing: False
PWR_EOF
    fi
  fi
}

function remove_oe_ram_guard_silent(){
  rm -f "/usr/data/oe-ram-guard/guard.enabled"
  sed -i '/oe_ram_guard\.cfg/d' "$PRINTER_CFG" 2>/dev/null || true
  rm -f "${HS_CONFIG_FOLDER}/oe_ram_guard.cfg"

  if [ -f "$MOONRAKER_CFG" ]; then
    sed -i '/^\[power OctoEverywhere RAM-Guard\]/,/^$/d' "$MOONRAKER_CFG" 2>/dev/null || true
  fi
}

function install_oe_ram_guard(){
  oe_ram_guard_message
  if [ ! -f "${INITD_FOLDER}/S99octoeverywhere" ] && [ ! -d "$OCTOEVERYWHERE_FOLDER" ]; then
    error_msg "OctoEverywhere must be installed first!"
    return 1
  fi

  local yn
  while true; do
    install_msg "OctoEverywhere RAM-Guard" yn
    case "${yn}" in
      Y|y)
        install_oe_ram_guard_silent
        echo -e "Info: Restarting Klipper and Moonraker services..."
        restart_klipper
        if command -v stop_moonraker >/dev/null 2>&1 && command -v start_moonraker >/dev/null 2>&1; then
          stop_moonraker && sleep 1 && start_moonraker
        elif [ -f "$INITD_FOLDER/S56moonraker_service" ]; then
          "$INITD_FOLDER/S56moonraker_service" restart >/dev/null 2>&1 || true
        fi
        ok_msg "OctoEverywhere RAM-Guard has been installed!"
        return;;
      N|n)
        error_msg "Installation canceled!"
        return;;
      *)
        error_msg "Please select a correct choice!";;
    esac
  done
}

function remove_oe_ram_guard(){
  oe_ram_guard_message
  local yn
  while true; do
    remove_msg "OctoEverywhere RAM-Guard" yn
    case "${yn}" in
      Y|y)
        remove_oe_ram_guard_silent
        echo -e "Info: Restarting Klipper and Moonraker services..."
        restart_klipper
        if command -v stop_moonraker >/dev/null 2>&1 && command -v start_moonraker >/dev/null 2>&1; then
          stop_moonraker && sleep 1 && start_moonraker
        elif [ -f "$INITD_FOLDER/S56moonraker_service" ]; then
          "$INITD_FOLDER/S56moonraker_service" restart >/dev/null 2>&1 || true
        fi
        ok_msg "OctoEverywhere RAM-Guard has been removed! (OctoEverywhere Service Control remains active)"
        return;;
      N|n)
        error_msg "Deletion canceled!"
        return;;
      *)
        error_msg "Please select a correct choice!";;
    esac
  done
}
