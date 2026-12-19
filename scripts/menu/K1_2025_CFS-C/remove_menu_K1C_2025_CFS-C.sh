#!/bin/sh

set -e

function remove_menu_ui_k1_2025_cfs_c() {
  CURRENT_MENU_UI="remove_menu_ui_k1_2025_cfs_c"
  top_line
  title "• CREALITY $(script_title) •" "${blue}"
  title '[ REMOVE MENU ]' "${yellow}"
  inner_line
  hr
  subtitle '•ESSENTIALS:'
  menu_option ' 1' 'Remove' 'Moonraker and Nginx'
  menu_option ' 2' 'Remove' 'Fluidd (port 4408)'
  menu_option ' 3' 'Remove' 'Mainsail (port 4409)'
  hr
  subtitle '•UTILITIES:'
  menu_option ' 4' 'Remove' 'Entware'
  menu_option ' 5' 'Remove' 'Klipper Gcode Shell Command'
  hr
  subtitle '•CAMERA:'
  menu_option ' 6' 'Remove' 'Go2rtc'
  menu_option ' 7' 'Remove' 'USB Camera Support'
  menu_option ' 8' 'Remove' 'Built-in Camera Fix'
  if check_camera_capabilities_k1_2025; then
  menu_option ' 9' 'Remove' 'Camera Settings Control'
    else
    echo -e " 9) ${darkgrey}Remove Camera Settings Control${white}"
    echo -e "     ${red}└─ DISABLED: No compatible hardware found${white}"
  fi
  menu_option '10' 'Remove' 'Moonraker Timelapse'
  hr
  subtitle '•IMPROVEMENTS:'
  menu_option '11' 'Remove' 'Restore Input Shapers'
  menu_option '12' 'Remove' 'Extended Gcode Params'
  menu_option '13' 'Remove' 'Toolhead Filament Sensor (DXC / Extruder)'
  menu_option '14' 'Remove' 'CFS-C Universal Purge Speed Fix'
  menu_option '15' 'Remove' 'CFS-C Purge Volume Fix (Prime Tower)'
  menu_option '16' 'Remove' 'FLY-LLL Plus Safety & Auto-Switch (PD7)'
  menu_option '17' 'Remove' 'Motor Sound Support'
  menu_option '18' 'Remove' 'Useful Macros'
  menu_option '19' 'Remove' 'Git Backup'
  menu_option '20' 'Remove' 'CFS-C Material Database Editor (port 8088)'
  menu_option '21' 'Remove' 'CFS-C CAN Buffer-Cutter Timeout Stabilizer'
# menu_option '22' 'Remove' 'placeholder entry'

  hr
  subtitle '•REMOTE ACCESS:'
  menu_option '23' 'Remove' 'OctoEverywhere'
  menu_option '23a' 'Remove' 'OctoEverywhere RAM-Guard'
  menu_option '24' 'Remove' 'Moonraker Obico'
  menu_option '25' 'Remove' 'GuppyFLO'
  menu_option '26' 'Remove' 'Mobileraker Companion'
  menu_option '27' 'Remove' 'OctoApp Companion'
  menu_option '28' 'Remove' 'SimplyPrint'
  hr
  inner_line
  hr
  bottom_menu_option 'b' 'Back to [Main Menu]' "${yellow}"
  bottom_menu_option 'q' 'Exit' "${darkred}"
  hr
  version_line "$(get_script_version)"
  bottom_line
}

function remove_menu_k1_2025_cfs_c() {
  clear
  remove_menu_ui_k1_2025_cfs_c
  local remove_menu_opt
  while true; do
    read -p " ${white}Type your choice and validate with Enter: ${yellow}" remove_menu_opt
    case "${remove_menu_opt}" in
      1)
        if [ ! -d "$MOONRAKER_FOLDER" ] && [ ! -d "$NGINX_FOLDER" ]; then
          error_msg "Moonraker and Nginx are not installed!"
        elif [ -d "$GUPPY_SCREEN_FOLDER" ]; then
          error_msg "Moonraker is needed to use Guppy Screen, please uninstall it first!"
        else
         run "remove_moonraker_nginx" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      2)
        if [ ! -d "$FLUIDD_FOLDER" ]; then
          error_msg "Fluidd is not installed!"
        else
          # Runs the clean removal process without dead locks
          run "remove_fluidd" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      3)
        if [ ! -d "$MAINSAIL_FOLDER" ]; then
          error_msg "Mainsail is not installed!"
        else
          run "remove_mainsail" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      4)
        if [ ! -f "$ENTWARE_FILE" ]; then
          error_msg "Entware is not installed!"
        elif [ -f "$TIMELAPSE_FILE" ]; then
          error_msg "Entware is needed to use Moonraker Timelapse, please uninstall it first!"
        elif [ -f "$GIT_BACKUP_FILE" ]; then
          error_msg "Entware is needed to use Git Backup, please uninstall it first!"
        elif [ -d "$OCTOEVERYWHERE_FOLDER" ]; then
          error_msg "Entware is needed to use OctoEverywhere, please uninstall it first!"
        elif [ -d "$MOONRAKER_OBICO_FOLDER" ]; then
          error_msg "Entware is needed to use Moonraker Obico, please uninstall it first!"
        elif [ -f "$USB_CAMERA_FILE" ] || [ -f "$USB_CAMERA_LEGACY_FILE" ]; then
          error_msg "Entware is needed to use USB Camera Support, please uninstall it first!"
        elif [ -f "$BUILTIN_CAMERA_FILE" ] || [ -f "$BUILTIN_CAMERA_LEGACY_FILE" ]; then
          error_msg "Entware is needed to use Built-in Camera Fix, please uninstall it first!"
        else
          run "remove_entware" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      5)
        if [ ! -f "$KLIPPER_SHELL_FILE" ]; then
          error_msg "Klipper Gcode Shell Command is not installed!"
        elif [ -f "$BUZZER_FILE" ]; then
          error_msg "Klipper Gcode Shell Command is needed to use Buzzer Support, please uninstall it first!"
        elif [ -f "$CAMERA_SETTINGS_FILE" ]; then
          error_msg "Klipper Gcode Shell Command is needed to use Camera Settings Control, please uninstall it first!"
        elif [ -d "$GUPPY_SCREEN_FOLDER" ]; then
          error_msg "Klipper Gcode Shell Command is needed to use Guppy Screen, please uninstall it first!"
        elif [ -d "$IMP_SHAPERS_FOLDER" ]; then
          error_msg "Klipper Gcode Shell Command is needed to use Improved Shapers Calibrations, please uninstall it first!"
        elif [ -f "$GIT_BACKUP_FILE" ]; then
          error_msg "Klipper Gcode Shell Command is needed to use Git Backup, please uninstall it first!"
        elif [ -f "$USEFUL_MACROS_FILE" ]; then
          error_msg "Klipper Gcode Shell Command is needed to use Useful Macros, please uninstall it first!"
        else
          run "remove_gcode_shell_command" "remove_menu_ui_k1_2025_cfs_c"
        fi;;

      6)
        if [ ! -f "$GO2RTC_FILE" ]; then
          error_msg "Go2rtc is not installed!"
        else
          run "remove_go2rtc" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      7)
        if [ ! -f "$USB_CAMERA_FILE" ] && [ ! -f "$USB_CAMERA_LEGACY_FILE" ]; then
          error_msg "USB Camera Support is not installed!"
        else
          run "remove_usb_camera" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      8)
        if [ ! -f "$BUILTIN_CAMERA_FILE" ] && [ ! -f "$BUILTIN_CAMERA_LEGACY_FILE" ]; then
          error_msg "Built-in Camera Fix is not installed!"
        else
          run "remove_builtin_camera" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      9)
        if [ ! -f "$CAMERA_SETTINGS_FILE" ]; then
          error_msg "Camera Settings Control is not installed!"
        else
          run "remove_camera_settings_control" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      10)
        if [ ! -f "$TIMELAPSE_FILE" ]; then
          error_msg "Moonraker Timelapse is not installed!"
        else
          run "remove_moonraker_timelapse" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      11)
        clear
        if [ ! -f "$SHAPER_DEFS_FILE" ]; then
          error_msg "Restore Input Shapers is not installed!"
          echo
        else
          run "remove_restore_input_shapers" "remove_menu_ui_k1_2025_cfs_c"
        fi
        ;;
      12)
        clear
        if ! grep -q "^\[extended_gcode_params\]" "$PRINTER_CFG" 2>/dev/null; then
          error_msg "Extended Gcode Params is not active in printer.cfg!"
          echo
        else
          run "remove_extended_gcode_params" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      13)
        clear
        # 1. ANTI-UNLOCK: If LLL Plus is active in live mode, we immediately block any attempt to remove it!
        if grep -q "^\[include Helper-Script/cfs_lll_safety.cfg\]" "$PRINTER_CFG" 2>/dev/null; then
            error_msg "REMOVE LOCKED: Toolhead Filament Sensor (DXC / Extruder) is blocked!"
            echo -e "  Pin PD7 is currently actively used by FLY-LLL PLUS."
            echo -e "  Please remove the FLY-LLL PLUS Safety System (Option 16) first!"
            echo
        # 2. LIVE CHECK: Is the Toolhead sensor actually actively integrated?
        elif ! grep -q "^\[include Helper-Script/dxc_sensor.cfg\]" "$PRINTER_CFG" 2>/dev/null; then
            error_msg "Toolhead Filament Sensor (DXC / Extruder) is not active in printer.cfg!"
            echo
        else
            # Launches your new dxc_sensor.sh with dynamic backup restoration
            run "remove_dxc_sensor" "remove_menu_ui_k1_2025_cfs_c"
        fi
        ;;
      14)
        clear
        if ! grep -q -a -b -o "E-10 F120" "${KLIPPER_EXTRAS_FOLDER}/box_control.pyc" 2>/dev/null; then
          error_msg "CFS-C Universal Purge Speed Fix is not active in bytecode!"
          echo
        else
          run "remove_cfs_c_speed_fix" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      15)
        clear
        # LIVE-CHECK: If 40 is not active, the menu blocks removal
        if ! grep -q "extrude_length:[[:space:]]*40" "$BOX_CFG" 2>/dev/null; then
          error_msg "CFS-C Purge Volume Fix (Prime Tower) is not active!"
          echo
        else
          run "remove_cfs_c_purge_volume_fix" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      16)
        clear
#        disabled_feature
#        continue
        # 1. CHECK: Is the LLL Plus actually live and active?
        if ! grep -q "^\[include Helper-Script/cfs_lll_safety.cfg\]" "$PRINTER_CFG" 2>/dev/null; then
            error_msg "FLY-LLL Plus Safety & Auto-Switch (PD7) is not active in printer.cfg!"
            echo
        elif curl -s --max-time 2 "http://localhost:7126/printer/objects/query?filament_switch_sensor%20lll_plus_sensor" 2>/dev/null | grep -Eq '"filament_detected"[[:space:]]*:[[:space:]]*true'; then
            error_msg "REMOVE LOCKED: External filament is still inserted in FLY-LLL Plus (PD7)!"
            echo -e "  ${yellow}Please remove the external filament from the FLY-LLL Plus & extruder path first,${white}"
            echo -e "  ${yellow}otherwise reactivating nexusp / CFS-C could cause a filament collision!${white}"
            echo
        else
            title "[ REMOVE: FLY-LLL PLUS SAFETY & AUTO-SWITCH ]" "${yellow}"
            echo -e "  ${yellow}WARNING:${white} Uninstalling will immediately reactivate ${cyan}nexusp / CFS-C${white}."
            echo -e "  Please ensure ${red}NO filament${white} is inserted in the FLY-LLL Plus or external feed path!"
            echo
            printf "  Confirm external spool path is completely empty to continue [y/N]: "
            read -r confirm_lll_empty
            case "$confirm_lll_empty" in
              Y|y) ;;
              *)
                error_msg "Removal canceled! Please verify external filament path is empty first."
                echo
                continue
                ;;
            esac
            echo -e "  Removing configuration files & Nexusp Auto-Switch..."
            rm -f /usr/data/printer_data/config/Helper-Script/cfs_lll_safety.cfg
            rm -f /usr/data/printer_data/config/Helper-Script/lll-plus-nexusp-switch.cfg
            rm -f /usr/data/printer_data/config/Helper-Script/.lll_nexusp_guard_enabled
            sed -i '/cfs_lll_safety.cfg/d' /usr/data/printer_data/config/printer.cfg
            sed -i '/lll-plus-nexusp-switch.cfg/d' /usr/data/printer_data/config/printer.cfg
            remove_cfs_print_guard_if_unused
            if [ -f "/usr/data/helper-script/backups/CS56nexusp_service.orig" ]; then
              cp -f "/usr/data/helper-script/backups/CS56nexusp_service.orig" "/usr/apps/etc/init.d/CS56nexusp_service"
              chmod +x "/usr/apps/etc/init.d/CS56nexusp_service"
            fi
            ps -w | grep '/usr/apps/usr/bin/[n]exusp' >/dev/null 2>&1 || sh /usr/apps/etc/init.d/CS56nexusp_service start >/dev/null 2>&1 || true

            echo -e "Info: Restarting Klipper service..."
            restart_klipper
            remove_menu_ui_k1_2025_cfs_c
            ok_msg "FLY-LLL Plus Safety & Auto-Switch (PD7) has been removed!"
        fi;;
      17)
        if [ ! -f "$MOTOR_SOUND_TARGET_FILE" ]; then
          error_msg "Motor Sound Support is not installed!"
        else
          run "remove_motor_sound" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      18)
       if [ ! -f "$USEFUL_MACROS_FILE" ]; then
         error_msg "Useful Macros are not installed!"
       else
         run "remove_useful_macros" "remove_menu_ui_k1_2025_cfs_c"
       fi;;
      19)
        if [ ! -f "$GIT_BACKUP_FILE" ]; then
           error_msg "Git Backup is not installed!"
         else
           run "remove_git_backup" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      20)
        if [ ! -d "$CFS_MAT_EDITOR_DEST_FOLDER" ] && [ ! -d "/usr/data/k1c-db-bridge" ]; then
          error_msg "CFS-C Material Database Editor is not installed!"
        else
          run "remove_cfs_material_editor" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      21)
        if [ ! -f "${KLIPPER_EXTRAS_FOLDER}/can_cutter_stabilizer.py" ]; then
          error_msg "CFS-C CAN Buffer-Cutter Timeout Stabilizer is not installed!"
        else
          run "remove_can_cutter_stabilizer" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      22)
        clear
        disabled_feature
        continue;;
      23)
        if [ ! -d "$OCTOEVERYWHERE_FOLDER" ] && [ ! -f "${HS_CONFIG_FOLDER}/oe_remote.conf" ]; then
          error_msg "OctoEverywhere is not installed!"
        else
          run "remove_octoeverywhere" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      23a|23A)
        clear
        if [ ! -f "${HS_CONFIG_FOLDER}/oe_ram_guard.cfg" ]; then
          error_msg "OctoEverywhere RAM-Guard is not installed!"
          echo
        else
          run "remove_oe_ram_guard" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      24)
         if [ ! -d "$MOONRAKER_OBICO_FOLDER" ]; then
           error_msg "Moonraker Obico is not installed!"
         else
           run "remove_moonraker_obico" "remove_menu_ui_k1_2025_cfs_c"
         fi;;
      25)
        if [ ! -d "$GUPPYFLO_FOLDER" ]; then
          error_msg "GuppyFLO is not installed!"
        else
          run "remove_guppyflo" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      26)
        if [ ! -d "$MOBILERAKER_COMPANION_FOLDER" ]; then
          error_msg "Mobileraker Companion is not installed!"
        else
         run "remove_mobileraker_companion" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      27)
        if [ ! -d "$OCTOAPP_COMPANION_FOLDER" ]; then
          error_msg "OctoApp Companion is not installed!"
        else
          run "remove_octoapp_companion" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      28)
        if ! grep -q "\[simplyprint\]" "$MOONRAKER_CFG"; then
          error_msg "SimplyPrint is not installed!"
        else
          run "remove_simplyprint" "remove_menu_ui_k1_2025_cfs_c"
        fi;;
      B|b)
        clear; main_menu; break;;
      Q|q)
         clear; exit 0;;
      *)
        error_msg "Please select a correct choice!";;
    esac
  done
  remove_menu_k1_2025_cfs_c
}
