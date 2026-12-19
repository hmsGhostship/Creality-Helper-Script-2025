#!/bin/sh

set -e

function check_folder_k1_2025() {
  local folder_path="$1"
  if [ -d "$folder_path" ]; then
    echo -e "${green}✓"
  else
    echo -e "${red}✗"
  fi
}

function check_file_k1_2025() {
  local file_path="$1"
  
  # If $2 is equal to "-n", we check for "! -f"; otherwise, we check for "-f"
  if [ "$2" = "-n" ]; then
    [ ! -f "$file_path" ]
  else
    [ -f "$file_path" ]
  fi

  # $? holds the status of the last command (the if-check above)
  if [ $? -eq 0 ]; then
    echo -e "${green}✓"
  else
    echo -e "${red}✗"
  fi
}

# FIXED & NEW: The one and only universal check for Klipper (sections & includes)
function check_live_status_k1_2025() {
  if [ ! -f "$PRINTER_CFG" ]; then
    echo -e "${red}✗"
  elif grep -q "$1" "$PRINTER_CFG" 2>/dev/null; then
    echo -e "${green}✓"
  else
    echo -e "${red}✗"
  fi
}

function check_any_file_k1_2025() {
  local file_path
  for file_path in "$@"; do
    if [ -f "$file_path" ]; then
      echo -e "${green}✓"
      return
    fi
  done
  echo -e "${red}✗"
}

function check_start_print_calibration_k1_2025() {
  if [ ! -f "$PRINTER_CFG" ]; then
    echo -e "${red}✗"
  elif grep -q "^\[gcode_macro SDCARD_PRINT_FILE\]" "$PRINTER_CFG"; then
    echo -e "${green}✓"
  else
    echo -e "${red}✗"
  fi
}

function check_simplyprint_k1_2025() {
  if [ ! -f "$MOONRAKER_CFG" ]; then
    echo -e "${red}✗"
  elif grep -q "\[simplyprint\]" "$MOONRAKER_CFG"; then
    echo -e "${green}✓"
  else
    echo -e "${red}✗"
  fi
}

function check_creality_services_k1_2025() {
  local svc any_disabled any_enabled
  any_disabled=""
  any_enabled=""
  for svc in $(creality_core_services); do
    if [ -f "$(creality_service_disabled_path "$svc")" ]; then
      any_disabled="1"
    elif [ -f "$svc" ]; then
      any_enabled="1"
    fi
  done
  if [ -z "$any_disabled" ]; then
    echo -e "${red}✗"
  elif [ -n "$any_enabled" ]; then
    echo -e "${yellow}~"
  else
    echo -e "${green}✓"
  fi
}

function check_single_creality_service_k1_2025() {
  local svc="$1"
  if [ -f "$(creality_service_disabled_path "$svc")" ]; then
    echo -e "${green}✓"
  elif [ -f "$svc" ]; then
    echo -e "${red}✗"
  else
    echo -e "${cyan}-"
  fi
}

function check_content_k1_2025() {
  local pattern="$1"
  local file_path="$2"
  local invert="$3"

  # grep -q searches for the pattern. 
  # Success (exit code 0) means: the pattern was found.
  grep -q "$pattern" "$file_path" 2>/dev/null
  local exit_code=$?

  # Logic for inversion (-n)
  if [ "$invert" = "-n" ]; then
    # If inverted, we want grep to have NO match (exit code other than 0)
    if [ $exit_code -ne 0 ]; then
      echo -e "${green}✓"
    else
      echo -e "${red}✗"
    fi
  else
    # Standard: If everything is normal, we want a success (exit code 0)
    if [ $exit_code -eq 0 ]; then
      echo -e "${green}✓"
    else
      echo -e "${red}✗"
    fi
  fi
}

function check_camera_capabilities_k1_2025() {
  # 1. Check in the RAM which mjpg_streamer port is actively running
  if ps -w | grep '[m]jpg_streamer' | grep -q "video2"; then
    return 0 # USB fix is actively running
  elif ps -w | grep '[m]jpg_streamer' | grep -q "video0"; then
    return 0 # Chassis fix is actively running
  fi

  # 2. Fallback: If no fix works, we’ll perform a quick hardware scan
  local i
  for i in 0 2; do
    if [ -e "/dev/video$i" ]; then
      if v4l2-ctl -d "/dev/video$i" --list-ctrls 2>/dev/null | grep -q "brightness"; then
        return 0 # Hardware vorhanden
      fi
    fi
  done
  return 1
}

function check_camera_settings_hardware_ui() {
  # Outputs ONLY the pure status symbol for info_line!
  if ps -w | grep '[m]jpg_streamer' | grep -qE "video0|video2"; then
    echo -e "${green}✓" # Fix is actively running in RAM
  else
    if check_camera_capabilities_k1_2025; then
      echo -e "${yellow}~" 
    else
      echo -e "${red}✗"
    fi
  fi
}

function check_nexusp_retired_k1_2025() {
  if nexusp_absent; then
    echo -e "${cyan}-"
  elif nexusp_resurrected; then
    echo -e "${yellow}~"
  elif nexusp_retired; then
    echo -e "${green}✓"
  else
    echo -e "${red}✗"
  fi
}

function check_moonraker_port_k1_2025() {
  local port
  port="$(nexusp_moonraker_port)"
  if [ -z "$port" ]; then
    echo "port unknown"
  else
    echo "port $port"
  fi
}

function info_menu_ui_k1_2025_cfs_c() {
  CURRENT_MENU_UI="info_menu_ui_k1_2025_cfs_c"
  top_line
  title "• CREALITY $(script_title) •" "${blue}"
  title '[ INFORMATION MENU ]' "${yellow}"
  inner_line
  hr
  subtitle '•ESSENTIALS:'
  info_line "$(check_folder_k1_2025 "$MOONRAKER_FOLDER")" 'Moonraker & Nginx'
  info_line "$(check_folder_k1_2025 "$FLUIDD_FOLDER")" 'Fluidd'
  info_line "$(check_folder_k1_2025 "$MAINSAIL_FOLDER")" 'Mainsail'
  hr
  subtitle '•UTILITIES:'
  info_line "$(check_file_k1_2025 "$ENTWARE_FILE")" 'Entware'
  info_line "$(check_file_k1_2025 "$KLIPPER_SHELL_FILE")" 'Klipper Gcode Shell Command'
  info_line "$(check_file_k1_2025 "$RECCON_BIN_FILE")" 'Recovery Console (reccon)'
  hr
  subtitle '•IMPROVEMENTS & EXPANSIONS:'
  info_line "$(check_live_status_k1_2025 "^\[input_shaper\]")" 'Restore Input Shapers'
  info_line "$(check_live_status_k1_2025 "^\[extended_gcode_params\]")" 'Extended Gcode Params'
  info_line "$(check_live_status_k1_2025 "^\[include Helper-Script/dxc_sensor.cfg\]")" 'Toolhead Filament Sensor (DXC / Extruder)'
  info_line "$(check_file_k1_2025 "$HS_BACKUP_FOLDER/box_control.pyc.orig")" 'CFS-C Universal Purge Speed Fix'
  info_line "$(check_file_k1_2025 "$HS_BACKUP_FOLDER/box.cfg.orig")" 'CFS-C Purge Volume Fix (Prime Tower)'
  info_line "$(check_live_status_k1_2025 "^\[include Helper-Script/cfs_lll_safety.cfg\]")" 'FLY-LLL Plus Safety System (PD7)'
  info_line "$(check_live_status_k1_2025 "^\[include Helper-Script/lll-plus-nexusp-switch.cfg\]")" 'FLY-LLL Plus Nexusp Auto-Switch'
  info_line "$(check_file_k1_2025 "$MOTOR_SOUND_TARGET_FILE")" 'Motor Sound Support'
  info_line "$(check_file_k1_2025 "$USEFUL_MACROS_FILE")" 'Useful Macros'
  info_line "$(check_file_k1_2025 "$GIT_BACKUP_FILE")" 'Git Backup'
  if [ -d "/usr/data/k1c-db-bridge" ]; then
    info_line "${green}✓${white}" "CFS-C Material Database Editor (Remote VM: $(cat /usr/data/k1c-db-bridge/vm_host 2>/dev/null || echo 8089))"
  elif [ -d "$CFS_MAT_EDITOR_DEST_FOLDER" ]; then
    info_line "${green}✓${white}" 'CFS-C Material Database Editor (Local, port 8088)'
  else
    info_line "${red}✗${white}" 'CFS-C Material Database Editor (port 8088)'
  fi
  info_line "$(check_file_k1_2025 "$HS_CONFIG_FOLDER/cfs_filament_guard.py")" 'CFS-C Pre-Print Filament Guard'
  hr
  subtitle '•TOOLS & CALIBRATION:'
  info_line "$(check_file_k1_2025 "$KLIPPER_SERVICE_DISABLED")" 'Prevent updating Klipper configuration files'
  info_line "$(check_content_k1_2025 "^\[webcam chassis\]\|^\[webcam usb\]" "$MOONRAKER_CFG")" 'camera settings in Moonraker'
  info_line "$(check_live_status_k1_2025 "^\[output_pin LED\]")" 'Chassis Light Control'
  info_line "$(check_live_status_k1_2025 "^\[include Helper-Script/calib_tool_box.cfg\]")" 'Creality Calibration Toolbox (BED MESH)'
  info_line "$(check_file_k1_2025 "${MAINSAIL_FOLDER}/k1c-cfs-panel.js")" 'CFS-C Mainsail Addon'
  info_line "$(check_file_k1_2025 "${FLUIDD_FOLDER}/k1c-cfs-panel.js")" 'CFS-C Fluidd Addon'
  info_line "$(check_file_k1_2025 "${MAINSAIL_FOLDER}/k1c-console-filter.js")" 'Live Console Filter (Mainsail)'
  info_line "$(check_file_k1_2025 "${FLUIDD_FOLDER}/k1c-console-filter.js")" 'Live Console Filter (Fluidd)'
  hr
  subtitle '•CAMERA:'
  info_line "$(check_file_k1_2025 "$CAMERA_SETTINGS_FILE")" 'Camera Settings Control Module'
  # NEW, MULTI-CAMERA LIVE ANALYSIS:
  local cam_text="Hardware Register Capability"
  local usb_status=""
  local chassis_status=""
  # 1. Check USB camera runtime
  if ps -w | grep '[m]jpg_streamer' | grep -q "video2" && v4l2-ctl -d /dev/video2 --list-ctrls 2>/dev/null | grep -q "brightness"; then
    usb_status="USB"
  fi
  # 2. Check chassis camera runtime
  if ps -w | grep '[m]jpg_streamer' | grep -q "video0" && v4l2-ctl -d /dev/video0 --list-ctrls 2>/dev/null | grep -q "brightness"; then
    chassis_status="Chassis"
  fi
  # 3. Dynamically assemble text based on the combination
  if [ -n "$usb_status" ] && [ -n "$chassis_status" ]; then
    cam_text="Hardware Register Capability (Active: USB & Chassis)"
  elif [ -n "$usb_status" ]; then
    cam_text="Hardware Register Capability (Active: USB Only)"
  elif [ -n "$chassis_status" ]; then
    cam_text="Hardware Register Capability (Active: Chassis Only)"
  elif check_camera_capabilities_k1_2025; then
    cam_text="Hardware Register Capability (Creality Stock Active)"
  else
    cam_text="Hardware Register Capability (No Devices / Auto-Only)"
  fi
  info_line "$(check_camera_settings_hardware_ui)" "$cam_text"
  info_line "$(check_file_k1_2025 "$GO2RTC_FILE")" 'Go2rtc'
  info_line "$(check_any_file_k1_2025 "$USB_CAMERA_FILE" "$USB_CAMERA_LEGACY_FILE")" 'USB Camera Support'
  info_line "$(check_any_file_k1_2025 "$BUILTIN_CAMERA_FILE" "$BUILTIN_CAMERA_LEGACY_FILE")" 'Built-in Camera Fix'
  info_line "$(check_file_k1_2025 "$CAMERA_SETTINGS_FILE")" 'Camera Settings Control'
  info_line "$(check_file_k1_2025 "$TIMELAPSE_FILE")" 'Moonraker Timelapse'
  hr
  subtitle '•REMOTE ACCESS:'
  local oe_info_label="OctoEverywhere"
  if [ -f "${HS_CONFIG_FOLDER}/oe_remote.conf" ]; then
    local _oe_ip=$(awk -F'"' '/^OE_REMOTE_IP=/{print $2}' "${HS_CONFIG_FOLDER}/oe_remote.conf" 2>/dev/null)
    oe_info_label="OctoEverywhere (Remote: ${_oe_ip})"
  fi
  if [ -f "${PRINTER_DATA_FOLDER}/config/octoeverywhere.conf" ]; then
    local oe_lvl
    oe_lvl="$(grep -E "^log_level[[:space:]]*=" "${PRINTER_DATA_FOLDER}/config/octoeverywhere.conf" 2>/dev/null | head -n 1 | awk -F"=" '{print $2}' | tr -d ' \r\t')"
    [ -z "$oe_lvl" ] && oe_lvl="WARNING"
    oe_info_label="OctoEverywhere (Log Level: ${oe_lvl})"
  fi
  info_line "$(check_folder_k1_2025 "$OCTOEVERYWHERE_FOLDER")" "$oe_info_label"
  info_line "$(check_folder_k1_2025 "$MOONRAKER_OBICO_FOLDER")" 'Obico'
  info_line "$(check_folder_k1_2025 "$GUPPYFLO_FOLDER")" 'GuppyFLO'
  info_line "$(check_folder_k1_2025 "$MOBILERAKER_COMPANION_FOLDER")" 'Mobileraker Companion'
  info_line "$(check_folder_k1_2025 "$OCTOAPP_COMPANION_FOLDER")" 'OctoApp Companion'
  info_line "$(check_simplyprint_k1_2025)" 'SimplyPrint'
  hr
  subtitle '•CUSTOMIZATION:'
  info_line "$(check_file_k1_2025 "$FLUIDD_LOGO_FILE")" 'Creality Dynamic Logos for Fluidd'
  info_line "$(check_file_k1_2025 "$CLOUD_BLOCK_SERVICE_FILE")" 'Block Creality Cloud Telemetry'
  info_line "$(check_file_k1_2025 "/usr/apps/etc/init.d/S10vm_frag_guard")" 'Kernel Wi-Fi DMA Fragmentation Guard'
  info_line "$(check_file_k1_2025 "/usr/apps/etc/init.d/S99klipper_prio")" 'Klipper CPU Priority Boost'
  info_line "$(check_single_creality_service_k1_2025 "$CREALITY_TELEMETRY_SERVICE")" 'Creality Telemetry Service Disabled'
  info_line "$(check_single_creality_service_k1_2025 "$CREALITY_CLOUD_WEBRTC_SERVICE")" 'Creality Cloud WebRTC Service Disabled'
  info_line "$(check_single_creality_service_k1_2025 "$CREALITY_LOCAL_WEBRTC_SERVICE")" 'Creality Local WebRTC Service Disabled'
  info_line "$(check_single_creality_service_k1_2025 "$CREALITY_AI_SERVICE")" 'Creality AI Detection Service Disabled (Required by CFS-C)'
  info_line "$(check_nexusp_retired_k1_2025)" 'Nexusp Backend Retired (Required by CFS-C)'
  printf " │     ${darkgrey}└─ %-56s${white}│\n" "Moonraker active on $(check_moonraker_port_k1_2025)"
  hr
  inner_line
  hr
  bottom_menu_option 'b' 'Back to [Main Menu]' "${yellow}"
  bottom_menu_option 'q' 'Exit' "${darkred}"
  hr
  version_line "$(get_script_version)"
  bottom_line
}

function info_menu_k1_2025_cfs_c() {
  clear
  info_menu_ui_k1_2025_cfs_c
  local info_menu_opt
  while true; do
    read -p " ${white}Type your choice and validate with Enter: ${yellow}" info_menu_opt
    case "${info_menu_opt}" in
      B|b)
        clear
        main_menu
        break
        ;;
      Q|q)
        clear
        exit 0
        ;;
      *)
        error_msg "Please select a correct choice!"
        ;;
    esac
  done
  info_menu_k1_2025_cfs_c
}