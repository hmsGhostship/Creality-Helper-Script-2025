#!/bin/sh

set -e

function install_menu_ui_k1_2025() {
  CURRENT_MENU_UI="install_menu_ui_k1_2025"
  top_line
  title "• CREALITY $(script_title) •" "${blue}"
  title '[ INSTALL MENU ]' "${yellow}"
  inner_line
  hr
  subtitle '•ESSENTIALS:'
  menu_option ' 1' 'Install' 'Moonraker and Nginx'
  menu_option ' 2' 'Install' 'Fluidd (port 4408)'
  menu_option ' 3' 'Install' 'Mainsail (port 4409)'
  hr
  subtitle '•UTILITIES:'
  menu_option ' 4' 'Install' 'Entware'
  menu_option ' 5' 'Install' 'Klipper Gcode Shell Command'
  hr
  subtitle '•CAMERA:'
  menu_option ' 6' 'Install' 'Go2rtc'
  if [ "$(get_go2rtc_mode_k1_2025)" = "usb" ]; then
    unavailable_menu_option ' 7' 'Install' 'USB Camera Support' 'DISABLED: Go2rtc is using USB camera'
  else
    menu_option ' 7' 'Install' 'USB Camera Support'
  fi
  if [ "$(get_go2rtc_mode_k1_2025)" = "chassis" ]; then
    unavailable_menu_option ' 8' 'Install' 'Built-in Camera Fix' 'DISABLED: Go2rtc is using Built-in camera'
  else
    menu_option ' 8' 'Install' 'Built-in Camera Fix'
  fi
  if check_camera_capabilities_k1_2025; then
    menu_option ' 9' 'Install' 'Camera Settings Control'
  else
    unavailable_menu_option ' 9' 'Install' 'Camera Settings Control' 'DISABLED: No compatible hardware found'
  fi
  menu_option '10' 'Install' 'Moonraker Timelapse'
  hr
  subtitle '•IMPROVEMENTS:'
  menu_option '11' 'Install' 'Restore Input Shapers'
  menu_option '12' 'Install' 'Extended Gcode Params'
  menu_option '13' 'Install' 'Toolhead Filament Sensor (DXC / Extruder)'
# menu_option '14' 'Install' 'CFS-C Universal Purge Speed Fix'
# menu_option '15' 'Install' 'CFS-C Purge Volume Fix (Prime Tower)'
  menu_option '16' 'Install' 'FLY-LLL Plus Buffer Sensor (Toolhead Sensor Req.)'
  menu_option '17' 'Install' 'Motor Sound Support'
  menu_option '18' 'Install' 'Useful Macros'
  menu_option '19' 'Install' 'Git Backup'
  if nexusp_retired && ! nexusp_resurrected; then
  menu_option '20' 'Install' 'Fans Control Macros'
  menu_option '21' 'Install' 'Improved Shapers Calibrations'
  menu_option '22' 'Install' 'M600 Support'
  fi
  hr
  subtitle '•REMOTE ACCESS:'
  menu_option '23' 'Install' 'OctoEverywhere'
  if [ ! -f "${INITD_FOLDER}/S99octoeverywhere" ]; then
    unavailable_menu_option '23a' 'Show' 'OctoEverywhere Link Code' 'DISABLED: Module must be installed first'
  elif grep -q "plugin-account-link-status:<true>" "${PRINTER_DATA_FOLDER}/logs/octoeverywhere.log" 2>/dev/null || grep -Eq "^(private_key|account_id|user_id)[[:space:]]*=[[:space:]]*[^[:space:]]+" "${PRINTER_DATA_FOLDER}/config/octoeverywhere.conf" "${PRINTER_DATA_FOLDER}/config/octoeverywhere.config" "${PRINTER_DATA_FOLDER}/octoeverywhere-store/octoeverywhere.secrets" 2>/dev/null; then
    unavailable_menu_option '23a' 'Show' 'OctoEverywhere Link Code' 'DISABLED: Printer is already linked'
  else
    menu_option '23a' 'Show' 'OctoEverywhere [Show / renew link code]'
  fi
  if [ -f "${INITD_FOLDER}/S99octoeverywhere" ]; then
    menu_option '23b' 'Reset' 'OctoEverywhere Account Link [Unlink & Re-pair]'
  else
    unavailable_menu_option '23b' 'Reset' 'OctoEverywhere Account Link' 'DISABLED: Module must be installed first'
  fi
  if [ ! -f "${INITD_FOLDER}/S99octoeverywhere" ]; then
    unavailable_menu_option '23c' 'Install' 'OctoEverywhere RAM-Guard' 'DISABLED: OctoEverywhere must be installed first'
  elif [ -f "${HS_CONFIG_FOLDER}/oe_ram_guard.cfg" ]; then
    unavailable_menu_option '23c' 'Install' 'OctoEverywhere RAM-Guard' 'DISABLED: RAM-Guard is already installed'
  else
    menu_option '23c' 'Install' 'OctoEverywhere RAM-Guard [Low-RAM Protection]'
  fi
  menu_option '24' 'Install' 'Moonraker Obico'
  if [ -d "$MOONRAKER_OBICO_FOLDER" ] && [ -f "$KLIPPER_CONFIG_FOLDER/moonraker-obico.cfg" ]; then
    menu_option '24a' 'Repair' 'Moonraker Obico [Link Code neu generieren]'
  else
    unavailable_menu_option '24a' 'Repair' 'Moonraker Obico' 'DISABLED: Module must be installed first'
  fi
  menu_option '25' 'Install' 'GuppyFLO'
  menu_option '26' 'Install' 'Mobileraker Companion'
  menu_option '27' 'Install' 'OctoApp Companion'
  menu_option '28' 'Install' 'SimplyPrint'
  hr
  inner_line
  hr
  bottom_menu_option 'b' 'Back to [Main Menu]' "${yellow}"
  bottom_menu_option 'q' 'Exit' "${darkred}"
  hr
  version_line "$(get_script_version)"
  bottom_line
}

function install_menu_k1_2025() {
  clear
  install_menu_ui_k1_2025
  local install_menu_opt
  while true; do
    read -p " ${white}Type your choice and validate with Enter: ${yellow}" install_menu_opt
    case "${install_menu_opt}" in
      1)
        if [ -d "$MOONRAKER_FOLDER" ]; then  
          error_msg "Moonraker and Nginx are already installed!"
        elif [ ! -f "$ENTWARE_FILE" ]; then
          error_msg "Entware is needed, please install it first!"
        else
          if [ "$(basename "$(which tar)")" != "/opt/bin" ]; then
            echo "Installing tar from opkg..."
            opkg install tar
          fi
          if [ -z "$(command -v "git")" ]; then
            echo "Installing git from opkg..."
            opkg install git git-http
          fi
          run "install_moonraker_nginx" "install_menu_ui_k1_2025"
        fi;;
      2)
        if [ -d "$FLUIDD_FOLDER" ]; then  
          error_msg "Fluidd is already installed!"
        elif [ ! -d "$MOONRAKER_FOLDER" ] && [ ! -d "$NGINX_FOLDER" ]; then
          error_msg "Moonraker and Nginx are needed, please install them first!"
        else
          run "install_fluidd" "install_menu_ui_k1_2025"
        fi;;
      3)
        if [ -d "$MAINSAIL_FOLDER" ]; then  
          error_msg "Mainsail is already installed!"
        elif [ ! -d "$MOONRAKER_FOLDER" ] && [ ! -d "$NGINX_FOLDER" ]; then
          error_msg "Moonraker and Nginx are needed, please install them first!"
        else
          run "install_mainsail" "install_menu_ui_k1_2025"
        fi;;
      4)
        if [ -f "$ENTWARE_FILE" ]; then
          error_msg "Entware is already installed!"
        else
          run "install_entware" "install_menu_ui_k1_2025"
        fi;;
      5)
        if [ -f "$KLIPPER_SHELL_FILE" ]; then
          error_msg "Klipper Gcode Shell Command is already installed!"
        else
          run "install_gcode_shell_command" "install_menu_ui_k1_2025"
        fi;;
      6)
        if [ -f "$GO2RTC_FILE" ]; then
          error_msg "Go2rtc is already installed!"
        else
          run "install_go2rtc" "install_menu_ui_k1_2025"
        fi;;
      7)
        if [ -f "$USB_CAMERA_FILE" ]; then
          error_msg "Camera USB Support is already installed!"
        elif [ "$(get_go2rtc_mode_k1_2025)" = "usb" ]; then
          error_msg "Go2rtc is already using the USB camera! Please remove Go2rtc first."
        elif [ ! -f "$ENTWARE_FILE" ]; then
          error_msg "Entware is needed, please install it first!"
        elif [ ! -d "$MOONRAKER_FOLDER" ] || [ ! -d "$NGINX_FOLDER" ]; then
          error_msg "Moonraker and Nginx are needed, please install them first!"
        elif ! v4l2-ctl --list-devices | grep -A1 usb | sed 's/^[[:space:]]*//g' | grep '^/dev' | grep -vq '^/dev/video0$'; then
          error_msg "No third party USB camera found!"
        else
          run "install_usb_camera" "install_menu_ui_k1_2025"
        fi;;
      8)
        if [ -f "$BUILTIN_CAMERA_FILE" ]; then
          error_msg "Built-in Camera Fix is already installed!"
        elif [ "$(get_go2rtc_mode_k1_2025)" = "chassis" ]; then
          error_msg "Go2rtc is already using the Built-in camera! Please remove Go2rtc first."
        elif [ ! -f "$ENTWARE_FILE" ]; then
          error_msg "Entware is needed, please install it first!"
        elif [ ! -d "$MOONRAKER_FOLDER" ] || [ ! -d "$NGINX_FOLDER" ]; then
          error_msg "Moonraker and Nginx are needed, please install them first!"
        else
          run "install_builtin_camera" "install_menu_ui_k1_2025"
        fi;;
      9)
        if ! check_camera_capabilities_k1_2025; then
          error_msg "No compatible camera hardware found!"
        elif [ -f "$CAMERA_SETTINGS_FILE" ]; then
          error_msg "Camera Settings Control is already installed!"
        elif [ ! -f "$KLIPPER_SHELL_FILE" ]; then
          error_msg "Klipper Gcode Shell Command is needed, please install it first!"
        else
          run "install_camera_settings_control" "install_menu_ui_k1_2025"
        fi;;
      10)
        if [ -f "$TIMELAPSE_FILE" ]; then
          error_msg "Moonraker Timelapse is already installed!"
        elif [ ! -f "$ENTWARE_FILE" ]; then
          error_msg "Entware is needed, please install it first!"
        elif [ ! -d "$MOONRAKER_FOLDER" ] || [ ! -d "$NGINX_FOLDER" ]; then
          error_msg "Moonraker and Nginx are needed, please install them first!"
        else
          run "install_moonraker_timelapse" "install_menu_ui_k1_2025"
        fi;;
      11)
        clear
        if [ -f "$SHAPER_DEFS_FILE" ]; then
          error_msg "Restore Input Shapers is already installed!"
          echo
        else
          run "install_restore_input_shapers" "install_menu_ui_k1_2025"
        fi;;
      12)
        clear
        if grep -q "^\[extended_gcode_params\]" "$PRINTER_CFG" 2>/dev/null; then
          error_msg "Extended Gcode Params is already active in printer.cfg!"
          echo
        else
          run "install_extended_gcode_params" "install_menu_ui_k1_2025"
        fi;;
      13)
        clear
        if grep -q "^\[include Helper-Script/dxc_sensor.cfg\]" "$PRINTER_CFG" 2>/dev/null; then
          error_msg "Toolhead Filament Sensor (DXC / Extruder) is already active in printer.cfg!"
          echo
        else
          run "install_dxc_sensor" "install_menu_ui_k1_2025"
        fi;;
      14)
        clear
        disabled_feature
        continue
        if grep -q -a -b -o "E-10 F120" "${KLIPPER_EXTRAS_FOLDER}/box_control.pyc" 2>/dev/null; then
          error_msg "CFS-C Universal Purge Speed Fix is already active in bytecode!"
          echo
        else
          run "install_cfs_c_speed_fix" "install_menu_ui_k1_2025"
        fi;;
      15)
        clear
        disabled_feature
        continue
        # LIVE-CHECK: Verify the active value of 40 directly within the menu, based on the actual box.cfg file.
        if grep -q "extrude_length:[[:space:]]*40" "$BOX_CFG" 2>/dev/null; then
          error_msg "CFS-C Purge Volume Fix (Prime Tower) is already active!"
          echo
        else
          run "install_cfs_c_purge_volume_fix" "install_menu_ui_k1_2025"
        fi;;
      16)
        clear
        disabled_feature
        continue
        # THE INTELLIGENT TEST LOCK: Keeps a fixed watch on the live status of the Toolhead sensor!
        if ! grep -q "^\[include Helper-Script/dxc_sensor.cfg\]" "$PRINTER_CFG" 2>/dev/null; then
            error_msg "INSTALL LOCKED: Toolhead Filament Sensor (DXC / Extruder) is not active!"
            echo -e "  The original filament sensor currently still occupies pin PD7."
            echo -e "  Please install the Toolhead Filament Sensor (DXC / Extruder) (Option 13) first!"
            echo
        # DUAL INSTALLATION PROTECTION
        elif grep -q "^\[include Helper-Script/lll_plus_sensor_nocfs.cfg\]" "$PRINTER_CFG" 2>/dev/null; then
            error_msg "FLY-LLL Plus Safety System & Nexusp Auto-Switch is already active in printer.cfg!"
            echo
        # NATIVE INSTALL & RESTART
        else
            title "[ INSTALL: FLY-LLL PLUS BUFFER RUNOUT SENSOR ]" "${yellow}"
            echo -e "  ${yellow}HARDWARE WIRING NOTICE (Toolhead Sensor + FLY-LLL Plus):${white}"
            echo -e "  1. Connect toolhead pin ${cyan}PD7${white} to the ${cyan}Signal / Out${white} pin of the FLY-LLL Plus sensor."
            echo -e "  2. ${red}COMMON GROUND REQUIRED:${white} The FLY-LLL Plus power supply and printer"
            echo -e "     mainboard/toolhead ${cyan}GND (-)${white} MUST share the same ground potential!"
            echo
            echo -e "  Copying configuration files..."
            cp /usr/data/helper-script/files/cfs-lll-plus-safety/lll_plus_sensor_nocfs.cfg /usr/data/printer_data/config/Helper-Script/

            if ! grep -q "lll_plus_sensor_nocfs.cfg" "$PRINTER_CFG" 2>/dev/null; then
                echo -e "\n[include Helper-Script/lll_plus_sensor_nocfs.cfg]" >> "$PRINTER_CFG"
            fi

            echo
            echo -e "  ${green}✅ FLY-LLL PLUS successfully installed!${white}"
            echo -e "  Restarting Klipper service automatically..."
            echo
            run "restart_klipper" "install_menu_ui_k1_2025"
        fi;;
      17)
        if [ -f "$MOTOR_SOUND_TARGET_FILE" ]; then
          error_msg "Motor sound Support is already installed!"
        else
          run "install_motor_sound" "install_menu_ui_k1_2025"
        fi;;
      18)
        if [ -f "$USEFUL_MACROS_FILE" ]; then
          error_msg "Useful Macros are already installed!"
        elif [ ! -f "$KLIPPER_SHELL_FILE" ]; then
          error_msg "Klipper Gcode Shell Command is needed, please install it first!"
        else
          run "install_useful_macros" "install_menu_ui_k1_2025"
        fi;;
      19)
        if [ -f "$GIT_BACKUP_FILE" ]; then
          error_msg "Git Backup is already installed!"
        elif [ ! -f "$ENTWARE_FILE" ]; then
          error_msg "Entware is needed, please install it first!"
        elif [ ! -f "$KLIPPER_SHELL_FILE" ]; then
          error_msg "Klipper Gcode Shell Command is needed, please install it first!"
        else
          # Simply launches the menu file
          run "install_git_backup" "install_menu_ui_k1_2025"
        fi;;
      20)
        clear
        if [ -f "$FAN_CONTROLS_FILE" ]; then
          error_msg "Fans Control Macros are already installed!"
        else
          run "install_fans_control_macros" "install_menu_ui_k1_2025"
        fi;;
      21)
        clear
        # C13 check: Uses global variable from paths.sh
        if [ -d "$IMP_SHAPERS_FOLDER" ]; then
          error_msg "Improved Shapers Calibrations (C13 Edition) are already installed!"
          echo
        elif [ -d "$GUPPY_SCREEN_FOLDER" ]; then
          error_msg "Guppy Screen already has these features!"
          echo
        else
          # Starts the cleaned, read-only-safe C13 installation routine
          run "install_improved_shapers" "install_menu_ui_k1_2025"
        fi;;
      22)
        clear
        if [ -f "$M600_SUPPORT_FILE" ]; then
          error_msg "M600 Support is already installed!"
        else
          run "install_m600_support" "install_menu_ui_k1_2025"
        fi;;
      23)
        if [ ! -d "$MOONRAKER_FOLDER" ]; then
          error_msg "Moonraker and Nginx are needed, please install them first!"
        elif [ ! -d "$FLUIDD_FOLDER" ] && [ ! -d "$MAINSAIL_FOLDER" ]; then
          error_msg "Fluidd or Mainsail is needed, please install one of them first!"
        elif [ ! -f "$ENTWARE_FILE" ]; then
          error_msg "Entware is needed, please install it first!"
        else
          run "install_octoeverywhere" "install_menu_ui_k1_2025"
          echo -e "\n${yellow} Press Enter to return to the menu...${white}" && read -r _
        fi;;
      23a|23A)
        clear
        if [ -f "${INITD_FOLDER}/S99octoeverywhere" ]; then
          run "show_octoeverywhere_link" "install_menu_ui_k1_2025"
        else
          error_msg "OctoEverywhere is not installed yet!"
          echo
        fi
        ;;
      23b|23B)
        clear
        if [ -f "${INITD_FOLDER}/S99octoeverywhere" ]; then
          run "reset_octoeverywhere_link" "install_menu_ui_k1_2025"
        else
          error_msg "OctoEverywhere is not installed yet!"
          echo
        fi;;
      23c|23C)
        clear
        if [ ! -f "${INITD_FOLDER}/S99octoeverywhere" ]; then
          error_msg "OctoEverywhere must be installed first!"
          echo
        elif [ -f "${HS_CONFIG_FOLDER}/oe_ram_guard.cfg" ]; then
          error_msg "OctoEverywhere RAM-Guard is already installed!"
          echo
        else
          run "install_oe_ram_guard" "install_menu_ui_k1_2025"
        fi;;
      24)
        clear
        if [ -d "$MOONRAKER_OBICO_FOLDER" ] && [ -f "$KLIPPER_CONFIG_FOLDER/moonraker-obico.cfg" ]; then
         error_msg "Moonraker Obico is already installed!"
        elif [ ! -d "$MOONRAKER_FOLDER" ]; then
          error_msg "Moonraker and Nginx are needed, please install them first!"
        elif [ ! -d "$FLUIDD_FOLDER" ] && [ ! -d "$MAINSAIL_FOLDER" ]; then
          error_msg "Fluidd or Mainsail is needed, please install one of them first!"
        elif [ ! -f "$ENTWARE_FILE" ]; then
          error_msg "Entware is needed, please install it first!"
        else
          run "install_moonraker_obico" "install_menu_ui_k1_2025"
        fi;;
      24a|24A)
        clear
        if [ -d "$MOONRAKER_OBICO_FOLDER" ] && [ -f "$KLIPPER_CONFIG_FOLDER/moonraker-obico.cfg" ]; then
          run "repair_pairing_moonraker_obico" "install_menu_ui_k1_2025"
        else
          error_msg "RE-PAIRING LOCKED: Moonraker Obico is currently not installed!"
          echo
        fi;;
      25)
        if [ ! -d "$MOONRAKER_FOLDER" ] && [ ! -d "$NGINX_FOLDER" ]; then
          error_msg "Moonraker and Nginx are needed, please install them first!"
        else
          run "install_guppyflo" "install_menu_ui_k1_2025"
        fi;;
      26)
        if [ -d "$MOBILERAKER_COMPANION_FOLDER" ]; then
          error_msg "Mobileraker Companion is already installed!"
        elif [ ! -d "$MOONRAKER_FOLDER" ]; then
          error_msg "Moonraker and Nginx are needed, please install them first!"
        elif [ ! -d "$FLUIDD_FOLDER" ] && [ ! -d "$MAINSAIL_FOLDER" ]; then
          error_msg "Fluidd or Mainsail is needed, please install one of them first!"
        elif [ ! -f "$ENTWARE_FILE" ]; then
          error_msg "Entware is needed, please install it first!"
        else
          run "install_mobileraker_companion" "install_menu_ui_k1_2025"
          echo -e "\n${yellow} Press Enter to return to the menu...${white}" && read -r _
        fi;;
      27)
        if [ -d "$OCTOAPP_COMPANION_FOLDER" ]; then
          error_msg "OctoApp Companion is already installed!"
        elif [ ! -d "$MOONRAKER_FOLDER" ]; then
          error_msg "Moonraker and Nginx are needed, please install them first!"
        elif [ ! -d "$FLUIDD_FOLDER" ] && [ ! -d "$MAINSAIL_FOLDER" ]; then
          error_msg "Fluidd or Mainsail is needed, please install one of them first!"
        elif [ ! -f "$ENTWARE_FILE" ]; then
          error_msg "Entware is needed, please install it first!"
        else
          run "install_octoapp_companion" "install_menu_ui_k1_2025"
        fi;;
      28)
        if grep -q "\[simplyprint\]" "$MOONRAKER_CFG"; then
          error_msg "SimplyPrint is already installed!"
        elif [ ! -d "$MOONRAKER_FOLDER" ]; then
         error_msg "Moonraker and Nginx are needed, please install them first!"
        elif [ ! -d "$FLUIDD_FOLDER" ] && [ ! -d "$MAINSAIL_FOLDER" ]; then
          error_msg "Fluidd or Mainsail is needed, please install one of them first!"
        else
          run "install_simplyprint" "install_menu_ui_k1_2025"
        fi;;
      B|b)
        clear; main_menu; break;;
      Q|q)
         clear; exit 0;;
      *)
        error_msg "Please select a correct choice!";;
    esac
  done
  install_menu_k1_2025
}