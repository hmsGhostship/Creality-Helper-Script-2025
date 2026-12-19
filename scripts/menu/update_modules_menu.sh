#!/bin/sh

# set -e disabled for safe module scanning

PENDING_UPDATES_FILE="/usr/data/printer_data/config/Helper-Script/.pending_module_updates"
PRESERVE_TMP="/tmp/hs_module_updater_preserve"

get_all_modules_list() {
  cat << 'MODS'
cfs_material_editor:CFS-C Material Database Editor (port 8088)
cfs_mainsail:CFS-C Dashboard Panel (Mainsail / Fluidd)
cfs_filament_guard:CFS-C Pre-Print Filament Guard
lll_nexusp_guard:FLY-LLL Plus Safety & Nexusp Guard
can_cutter_stabilizer:CFS-C CAN Buffer-Cutter Timeout Stabilizer
cfs_c_purge_speed_fix:CFS-C Universal Purge Speed Fix
cfs_c_purge_volume_fix:CFS-C Purge Volume Fix (Prime Tower)
dxc_sensor:Toolhead Filament Sensor (DXC / Extruder)
improved_shapers:Improved Input Shapers Calibration
restore_input_shapers:Restore Input Shapers
extended_gcode_params:Extended Gcode Params
calib_toolbox:Creality Calibration Toolbox
oe_ram_guard:OctoEverywhere RAM-Guard
vm_frag_guard:Kernel Wi-Fi DMA Fragmentation Guard
klipper_prio:Klipper CPU Priority Boost
web_addon_guard:Web Addon Guard Service
fans_control_macros:Fans Control Macros
useful_macros:Useful Macros
m600_support:M600 Filament Change Support
kamp:Klipper Adaptive Meshing & Purging (KAMP)
nozzle_cleaning_fan_control:Nozzle Cleaning Fan Control
camera_settings_control:Camera Settings Control
gcode_shell_command:Klipper Gcode Shell Command
console_filter:Web Console Filter
MODS
}

is_module_installed() {
  case "$1" in
    cfs_material_editor) [ -d "$CFS_MAT_EDITOR_DEST_FOLDER" ] || [ -f "$CFS_MAT_EDITOR_SVC" ] || [ -d "/usr/data/k1c-db-bridge" ] ;;
    cfs_mainsail) [ -f "${HS_CONFIG_FOLDER}/.cfs_addon_mainsail" ] || [ -f "${HS_CONFIG_FOLDER}/.cfs_addon_fluidd" ] || [ -f "${MAINSAIL_FOLDER}/k1c-cfs-panel.js" ] || [ -f "${FLUIDD_FOLDER}/k1c-cfs-panel.js" ] ;;
    cfs_filament_guard) [ -f "${KLIPPER_EXTRAS_FOLDER}/cfs_filament_guard.py" ] || grep -q "cfs_filament_guard" "$PRINTER_CFG" 2>/dev/null ;;
    lll_nexusp_guard) [ -f "${HS_CONFIG_FOLDER}/.lll_nexusp_guard_enabled" ] || grep -q "cfs_lll_safety.cfg" "$PRINTER_CFG" 2>/dev/null ;;
    can_cutter_stabilizer) [ -f "${KLIPPER_EXTRAS_FOLDER}/can_cutter_stabilizer.py" ] ;;
    cfs_c_purge_speed_fix) grep -q -a -b -o "E-10 F120" "${KLIPPER_EXTRAS_FOLDER}/box_control.pyc" 2>/dev/null ;;
    cfs_c_purge_volume_fix) grep -q "extrude_length:[[:space:]]*40" "$BOX_CFG" 2>/dev/null ;;
    dxc_sensor) grep -q "^\[include Helper-Script/dxc_sensor.cfg\]" "$PRINTER_CFG" 2>/dev/null ;;
    improved_shapers) [ -d "$IMP_SHAPERS_FOLDER" ] ;;
    restore_input_shapers) [ -f "$SHAPER_DEFS_FILE" ] ;;
    extended_gcode_params) [ -f "$EXTENDED_GCODE_PARAMS_FILE" ] ;;
    calib_toolbox) [ -d "${HS_CONFIG_FOLDER}/calib-toolbox" ] || grep -q "calib_toolbox" "$PRINTER_CFG" 2>/dev/null ;;
    oe_ram_guard) [ -f "${HS_CONFIG_FOLDER}/oe_ram_guard.cfg" ] ;;
    vm_frag_guard) [ -f "${INITD_FOLDER}/S10vm_frag_guard" ] ;;
    klipper_prio) [ -f "${INITD_FOLDER}/S99klipper_prio" ] ;;
    web_addon_guard) [ -f "${INITD_FOLDER}/S99web_addon_guard" ] ;;
    fans_control_macros) [ -f "$FAN_CONTROLS_FILE" ] ;;
    useful_macros) [ -f "$USEFUL_MACROS_FILE" ] ;;
    m600_support) [ -f "$M600_SUPPORT_FILE" ] ;;
    kamp) [ -d "$KAMP_FOLDER" ] ;;
    nozzle_cleaning_fan_control) [ -d "$NOZZLE_CLEANING_FOLDER" ] ;;
    camera_settings_control) [ -f "$CAMERA_SETTINGS_FILE" ] ;;
    gcode_shell_command) [ -f "$KLIPPER_SHELL_FILE" ] ;;
    console_filter) [ -f "${MAINSAIL_FOLDER}/k1c-console-filter.js" ] || [ -f "${FLUIDD_FOLDER}/k1c-console-filter.js" ] ;;
    *) return 1 ;;
  esac
}

get_module_paths() {
  case "$1" in
    cfs_material_editor) echo "scripts/cfs_material_editor.sh files/cfs-material-editor" ;;
    cfs_mainsail) echo "scripts/cfs_mainsail.sh files/cfs_mainsail" ;;
    cfs_filament_guard) echo "scripts/cfs_filament_guard.sh files/cfs_filament_guard" ;;
    lll_nexusp_guard) echo "scripts/lll_nexusp_guard.sh files/cfs-lll-plus-safety files/macros/lll-plus-nexusp-switch.cfg files/cfs_mainsail/klipper/cfs_print_guard.cfg" ;;
    cfs_c_purge_speed_fix) echo "scripts/cfs_c_purge_speed_fix.sh" ;;
    cfs_c_purge_volume_fix) echo "scripts/cfs_c_purge_volume_fix.sh" ;;
    dxc_sensor) echo "scripts/dxc_sensor.sh files/dxc-filament-sensor" ;;
    improved_shapers) echo "scripts/improved_shapers.sh files/improved-shapers" ;;
    restore_input_shapers) echo "scripts/restore_input_shapers.sh files/restore-input-shapers" ;;
    extended_gcode_params) echo "scripts/extended_gcode_params.sh files/extended-gcode-params" ;;
    calib_toolbox) echo "scripts/calib_toolbox.sh files/creality-calib-toolbox" ;;
    oe_ram_guard) echo "scripts/oe_ram_guard.sh files/oe-ram-guard" ;;
    vm_frag_guard) echo "scripts/vm_frag_guard.sh" ;;
    klipper_prio) echo "scripts/klipper_prio.sh" ;;
    web_addon_guard) echo "scripts/web_addon_guard.sh" ;;
    fans_control_macros) echo "scripts/fans_control_macros.sh files/macros/fans-control.cfg" ;;
    useful_macros) echo "scripts/useful_macros.sh files/macros/useful-macros.cfg files/macros/useful-macros-3v3.cfg" ;;
    m600_support) echo "scripts/m600_support.sh files/macros/M600-support.cfg" ;;
    kamp) echo "scripts/kamp.sh files/kamp" ;;
    nozzle_cleaning_fan_control) echo "scripts/nozzle_cleaning_fan_control.sh files/nozzle-cleaning-fan-control" ;;
    camera_settings_control) echo "scripts/camera_settings_control.sh files/camera-settings" ;;
    gcode_shell_command) echo "scripts/gcode_shell_command.sh files/gcode-shell-command" ;;
    console_filter) echo "scripts/console_filter.sh" ;;
    *) echo "" ;;
  esac
}

record_pending_module_updates() {
  local upstream_ref="$1"
  mkdir -p "${HS_CONFIG_FOLDER}"
  : > "$PENDING_UPDATES_FILE"

  local OLD_IFS="$IFS"
  IFS='
'
  for entry in $(get_all_modules_list); do
    [ -z "$entry" ] && continue
    mod_id="${entry%%:*}"

    if is_module_installed "$mod_id"; then
      changed=0
      paths=$(get_module_paths "$mod_id")
      if [ -n "$paths" ] && ! git -C "${HELPER_SCRIPT_FOLDER}" diff --quiet HEAD "$upstream_ref" -- $paths 2>/dev/null; then
        changed=1
      fi

      if [ "$changed" -eq 1 ]; then
        grep -qx "$mod_id" "$PENDING_UPDATES_FILE" 2>/dev/null || echo "$mod_id" >> "$PENDING_UPDATES_FILE"
      fi
    fi
  done
  IFS="$OLD_IFS"
}

get_pending_module_updates_count() {
  if [ ! -f "$PENDING_UPDATES_FILE" ]; then
    echo "0"
    return
  fi
  local count=0
  while IFS= read -r mod_id; do
    [ -z "$mod_id" ] && continue
    if is_module_installed "$mod_id"; then
      count=$((count + 1))
    fi
  done < "$PENDING_UPDATES_FILE"
  echo "$count"
}

backup_user_configs() {
  rm -rf "$PRESERVE_TMP"
  mkdir -p "$PRESERVE_TMP/cfs_mat" "$PRESERVE_TMP/hs_cfg" "$PRESERVE_TMP/creality_cfg"

  [ -f "/usr/data/cfs-material-editor/settings.json" ] && cp -af "/usr/data/cfs-material-editor/settings.json" "$PRESERVE_TMP/cfs_mat/"
  [ -f "/usr/data/cfs-material-editor/ext_spool_state.json" ] && cp -af "/usr/data/cfs-material-editor/ext_spool_state.json" "$PRESERVE_TMP/cfs_mat/"
  [ -f "/usr/data/creality/gui/config/material_database.json" ] && cp -af "/usr/data/creality/gui/config/material_database.json" "$PRESERVE_TMP/creality_cfg/"

  for f in cfs-overrides.json .lll_nexusp_guard_enabled .cfs_addon_mainsail .cfs_addon_fluidd oe_ram_guard.cfg camera-settings.cfg; do
    [ -f "${HS_CONFIG_FOLDER}/${f}" ] && cp -af "${HS_CONFIG_FOLDER}/${f}" "$PRESERVE_TMP/hs_cfg/"
  done
  # The loop's status is the last "[ -f ]" test: if that file is absent the
  # function would return 1 and helper.sh's "set -e" would silently exit.
  return 0
}

restore_user_configs() {
  [ -d "$PRESERVE_TMP" ] || return 0

  if [ -d "/usr/data/cfs-material-editor" ]; then
    [ -f "$PRESERVE_TMP/cfs_mat/settings.json" ] && cp -af "$PRESERVE_TMP/cfs_mat/settings.json" "/usr/data/cfs-material-editor/"
    [ -f "$PRESERVE_TMP/cfs_mat/ext_spool_state.json" ] && cp -af "$PRESERVE_TMP/cfs_mat/ext_spool_state.json" "/usr/data/cfs-material-editor/"
  fi

  if [ -f "$PRESERVE_TMP/creality_cfg/material_database.json" ]; then
    mkdir -p "/usr/data/creality/gui/config"
    cp -af "$PRESERVE_TMP/creality_cfg/material_database.json" "/usr/data/creality/gui/config/"
  fi

  for f in cfs-overrides.json .lll_nexusp_guard_enabled .cfs_addon_mainsail .cfs_addon_fluidd oe_ram_guard.cfg camera-settings.cfg; do
    [ -f "$PRESERVE_TMP/hs_cfg/${f}" ] && cp -af "$PRESERVE_TMP/hs_cfg/${f}" "${HS_CONFIG_FOLDER}/"
  done

  rm -rf "$PRESERVE_TMP"
}

install_single_module_update() {
  local mod="$1"
  local need_klipper_restart=0

  backup_user_configs

  case "$mod" in
    cfs_material_editor)
      if [ -d "/usr/data/k1c-db-bridge" ]; then
        cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/bridge.py" "/usr/data/k1c-db-bridge/bridge.py"
        chmod 755 "/usr/data/k1c-db-bridge/bridge.py"
        [ -x "/usr/apps/etc/init.d/S99k1c_db_bridge" ] && "/usr/apps/etc/init.d/S99k1c_db_bridge" restart >/dev/null 2>&1 || true
        return 0
      fi
      mkdir -p "$CFS_MAT_EDITOR_DEST_FOLDER"
      cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/server.py" "$CFS_MAT_EDITOR_DEST_FOLDER/server.py"
      cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/index.html" "$CFS_MAT_EDITOR_DEST_FOLDER/index.html"
      cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/i18n.js" "$CFS_MAT_EDITOR_DEST_FOLDER/i18n.js" 2>/dev/null || true
      cp -f "$CFS_MAT_EDITOR_SOURCE_FOLDER/Send_Filament_to_K1C.bat" "$CFS_MAT_EDITOR_DEST_FOLDER/Send_Filament_to_K1C.bat" 2>/dev/null || true
      chmod 755 "$CFS_MAT_EDITOR_DEST_FOLDER/server.py"
      restore_user_configs
      [ -x "$CFS_MAT_EDITOR_SVC" ] && "$CFS_MAT_EDITOR_SVC" restart >/dev/null 2>&1 || true
      ok_msg "CFS-C Material Editor updated (user settings preserved)!"
      ;;
    cfs_mainsail)
      cp -f "$CFS_WEB_UI_SOURCE_PY" "${KLIPPY_EXTRAS}/cfs_material_db.py"
      [ ! -f "$CFS_WEB_UI_TARGET_JS" ] && cp -f "$CFS_WEB_UI_SOURCE_JS" "$CFS_WEB_UI_TARGET_JS"
      [ -f "${HS_CONFIG_FOLDER}/.cfs_addon_mainsail" ] && apply_cfs_to_frontend "mainsail" "$MAINSAIL_FOLDER" || true
      [ -f "${HS_CONFIG_FOLDER}/.cfs_addon_fluidd" ] && apply_cfs_to_frontend "fluidd" "$FLUIDD_FOLDER" || true
      ensure_cfs_print_guard
      restore_user_configs
      [ -x "${INITD_FOLDER}/S99web_addon_guard" ] && "${INITD_FOLDER}/S99web_addon_guard" restart >/dev/null 2>&1 || true
      need_klipper_restart=1
      ok_msg "CFS-C Dashboard Panel updated!"
      ;;
    can_cutter_stabilizer)
      apply_can_cutter_stabilizer_files
      need_klipper_restart=1
      ok_msg "CFS-C CAN Buffer-Cutter Timeout Stabilizer updated!"
      ;;
    lll_nexusp_guard)
      cp -f "${HS_FILES}/cfs-lll-plus-safety/cfs_lll_safety.cfg" "${HS_CONFIG_FOLDER}/"
      [ -f "${HS_CONFIG_FOLDER}/lll-plus-nexusp-switch.cfg" ] && cp -f "${HS_FILES}/macros/lll-plus-nexusp-switch.cfg" "${HS_CONFIG_FOLDER}/"
      # The BOX_ENABLE_CFS_PRINT / BOX_MODIFY_TN overrides moved to the shared guard.
      ensure_cfs_print_guard
      restore_user_configs
      need_klipper_restart=1
      ok_msg "FLY-LLL Plus Safety & Nexusp Guard updated!"
      ;;
    cfs_filament_guard)
      yes y | install_cfs_filament_guard >/dev/null 2>&1 || true
      restore_user_configs
      need_klipper_restart=1
      ok_msg "CFS-C Filament Guard updated!"
      ;;
    cfs_c_purge_speed_fix)
      yes y | install_cfs_c_speed_fix >/dev/null 2>&1 || true
      restore_user_configs
      need_klipper_restart=1
      ok_msg "CFS-C Purge Speed Fix updated!"
      ;;
    cfs_c_purge_volume_fix)
      yes y | install_cfs_c_purge_volume_fix >/dev/null 2>&1 || true
      restore_user_configs
      need_klipper_restart=1
      ok_msg "CFS-C Purge Volume Fix updated!"
      ;;
    dxc_sensor)
      yes y | install_dxc_sensor >/dev/null 2>&1 || true
      restore_user_configs
      need_klipper_restart=1
      ok_msg "DXC Filament Sensor updated!"
      ;;
    improved_shapers)
      yes y | install_improved_shapers >/dev/null 2>&1 || true
      restore_user_configs
      need_klipper_restart=1
      ok_msg "Improved Shapers updated!"
      ;;
    restore_input_shapers)
      cp -f "$RESTORE_SHAPERS_URL" "$SHAPER_DEFS_FILE"
      restore_user_configs
      need_klipper_restart=1
      ok_msg "Restore Input Shapers updated!"
      ;;
    extended_gcode_params)
      cp -f "$EXTENDED_GCODE_PARAMS_URL" "$EXTENDED_GCODE_PARAMS_FILE"
      restore_user_configs
      need_klipper_restart=1
      ok_msg "Extended Gcode Params updated!"
      ;;
    calib_toolbox)
      yes y | install_calib_toolbox >/dev/null 2>&1 || true
      restore_user_configs
      need_klipper_restart=1
      ok_msg "Calibration Toolbox updated!"
      ;;
    oe_ram_guard)
      yes y | install_oe_ram_guard >/dev/null 2>&1 || true
      restore_user_configs
      ok_msg "OctoEverywhere RAM-Guard updated!"
      ;;
    vm_frag_guard)
      yes y | install_vm_frag_guard >/dev/null 2>&1 || true
      restore_user_configs
      ok_msg "Wi-Fi DMA Fragmentation Guard updated!"
      ;;
    klipper_prio)
      yes y | install_klipper_prio >/dev/null 2>&1 || true
      restore_user_configs
      ok_msg "Klipper CPU Priority Boost updated!"
      ;;
    web_addon_guard)
      yes y | install_web_addon_guard >/dev/null 2>&1 || true
      restore_user_configs
      ok_msg "Web Addon Guard updated!"
      ;;
    fans_control_macros)
      cp -f "$FAN_CONTROLS_URL" "$FAN_CONTROLS_FILE"
      restore_user_configs
      need_klipper_restart=1
      ok_msg "Fans Control Macros updated!"
      ;;
    useful_macros)
      yes y | install_useful_macros >/dev/null 2>&1 || true
      restore_user_configs
      need_klipper_restart=1
      ok_msg "Useful Macros updated!"
      ;;
    m600_support)
      cp -f "$M600_SUPPORT_URL" "$M600_SUPPORT_FILE"
      restore_user_configs
      need_klipper_restart=1
      ok_msg "M600 Support updated!"
      ;;
    kamp)
      cp -rf "${KAMP_URL}/." "$KAMP_FOLDER/"
      restore_user_configs
      need_klipper_restart=1
      ok_msg "KAMP updated!"
      ;;
    nozzle_cleaning_fan_control)
      cp -f "$NOZZLE_CLEANING_URL1" "${NOZZLE_CLEANING_FOLDER}/__init__.py"
      cp -f "$NOZZLE_CLEANING_URL2" "${NOZZLE_CLEANING_FOLDER}/prtouch_v2_fan.pyc"
      cp -f "$NOZZLE_CLEANING_URL3" "${HS_CONFIG_FOLDER}/nozzle-cleaning-fan-control.cfg"
      restore_user_configs
      need_klipper_restart=1
      ok_msg "Nozzle Cleaning Fan Control updated!"
      ;;
    camera_settings_control)
      cp -f "$CAMERA_SETTINGS_K1_2025_URL" "$CAMERA_SETTINGS_FILE"
      restore_user_configs
      need_klipper_restart=1
      ok_msg "Camera Settings Control updated!"
      ;;
    gcode_shell_command)
      cp -f "$KLIPPER_SHELL_URL" "$KLIPPER_SHELL_FILE"
      restore_user_configs
      need_klipper_restart=1
      ok_msg "Klipper Gcode Shell Command updated!"
      ;;
    console_filter)
      yes y | install_console_filter >/dev/null 2>&1 || true
      restore_user_configs
      ok_msg "Console Filter updated!"
      ;;
  esac

  if [ -f "$PENDING_UPDATES_FILE" ]; then
    grep -vx "$mod" "$PENDING_UPDATES_FILE" > "${PENDING_UPDATES_FILE}.tmp" 2>/dev/null || true
    mv -f "${PENDING_UPDATES_FILE}.tmp" "$PENDING_UPDATES_FILE"
  fi

  if [ "$need_klipper_restart" -eq 1 ]; then
    echo -e " ${cyan}Info: Restarting Klipper service...${white}"
    restart_klipper
  fi
}

# Vergleicht installierte Dateien auf dem Drucker direkt mit den Repo-Dateien
scan_installed_vs_repo() {
  mkdir -p "${HS_CONFIG_FOLDER}"
  : > "$PENDING_UPDATES_FILE"
  local found=0

  check_diff_file() {
    local mod="$1" src="$2" dst="$3"
    if [ -f "$src" ] && [ -f "$dst" ] && ! cmp -s "$src" "$dst" 2>/dev/null; then
      grep -qx "$mod" "$PENDING_UPDATES_FILE" 2>/dev/null || echo "$mod" >> "$PENDING_UPDATES_FILE"
      found=$((found + 1))
    fi
  }

  # Shared guard macros: missing (not installed yet) or different -> update.
  check_print_guard() {
    local mod="$1"
    [ -f "$CFS_PRINT_GUARD_SRC" ] || return 0
    [ "$model" = "K1_2025_CFS-C" ] || grep -q "box.cfg" "$PRINTER_CFG" 2>/dev/null || return 0
    if [ ! -f "${HS_CONFIG_FOLDER}/${CFS_PRINT_GUARD_NAME}" ] || ! cmp -s "$CFS_PRINT_GUARD_SRC" "${HS_CONFIG_FOLDER}/${CFS_PRINT_GUARD_NAME}" 2>/dev/null; then
      grep -qx "$mod" "$PENDING_UPDATES_FILE" 2>/dev/null || echo "$mod" >> "$PENDING_UPDATES_FILE"
      found=$((found + 1))
    fi
  }

  if is_module_installed "cfs_material_editor"; then
    if [ -d "/usr/data/k1c-db-bridge" ]; then
      check_diff_file "cfs_material_editor" "$CFS_MAT_EDITOR_SOURCE_FOLDER/bridge.py" "/usr/data/k1c-db-bridge/bridge.py"
    else
    check_diff_file "cfs_material_editor" "$CFS_MAT_EDITOR_SOURCE_FOLDER/server.py" "$CFS_MAT_EDITOR_DEST_FOLDER/server.py"
    check_diff_file "cfs_material_editor" "$CFS_MAT_EDITOR_SOURCE_FOLDER/index.html" "$CFS_MAT_EDITOR_DEST_FOLDER/index.html"
    check_diff_file "cfs_material_editor" "$CFS_MAT_EDITOR_SOURCE_FOLDER/i18n.js" "$CFS_MAT_EDITOR_DEST_FOLDER/i18n.js"
    fi
  fi

  if is_module_installed "cfs_mainsail"; then
    check_diff_file "cfs_mainsail" "$CFS_WEB_UI_SOURCE_PY" "${KLIPPY_EXTRAS}/cfs_material_db.py"
    # Compare every file apply_cfs_to_frontend installs, not only the panel:
    # a change limited to the Map & Print dialog or the translations was missed.
    for web_dir in "$MAINSAIL_FOLDER" "$FLUIDD_FOLDER"; do
      [ -f "${web_dir}/k1c-cfs-panel.js" ] || continue
      for web_js in k1c-cfs-panel.js k1c-cfs-i18n.js k1c-cfs-map.js; do
        check_diff_file "cfs_mainsail" "$(dirname "$CFS_WEB_UI_JS")/${web_js}" "${web_dir}/${web_js}"
      done
    done
    check_print_guard "cfs_mainsail"
  fi

  if is_module_installed "can_cutter_stabilizer"; then
    check_diff_file "can_cutter_stabilizer" "${HS_FILES}/can-cutter-stabilizer/can_cutter_stabilizer.py" "${KLIPPER_EXTRAS_FOLDER}/can_cutter_stabilizer.py"
  fi

  if is_module_installed "lll_nexusp_guard"; then
    check_diff_file "lll_nexusp_guard" "${HS_FILES}/cfs-lll-plus-safety/cfs_lll_safety.cfg" "${HS_CONFIG_FOLDER}/cfs_lll_safety.cfg"
    check_diff_file "lll_nexusp_guard" "${HS_FILES}/macros/lll-plus-nexusp-switch.cfg" "${HS_CONFIG_FOLDER}/lll-plus-nexusp-switch.cfg"
    check_print_guard "lll_nexusp_guard"
  fi

  is_module_installed "restore_input_shapers" && check_diff_file "restore_input_shapers" "$RESTORE_SHAPERS_URL" "$SHAPER_DEFS_FILE"
  is_module_installed "extended_gcode_params" && check_diff_file "extended_gcode_params" "$EXTENDED_GCODE_PARAMS_URL" "$EXTENDED_GCODE_PARAMS_FILE"
  is_module_installed "fans_control_macros" && check_diff_file "fans_control_macros" "$FAN_CONTROLS_URL" "$FAN_CONTROLS_FILE"
  is_module_installed "m600_support" && check_diff_file "m600_support" "$M600_SUPPORT_URL" "$M600_SUPPORT_FILE"
  # User-preserved config file: is_module_installed "camera_settings_control" && check_diff_file "camera_settings_control" "$CAMERA_SETTINGS_K1_2025_URL" "$CAMERA_SETTINGS_FILE"
  is_module_installed "gcode_shell_command" && check_diff_file "gcode_shell_command" "$KLIPPER_SHELL_URL" "$KLIPPER_SHELL_FILE"

  echo "$found"
}

function update_modules_menu() {
  [ -f "$PENDING_UPDATES_FILE" ] || scan_installed_vs_repo >/dev/null 2>&1 || true
  while true; do
    clear
    top_line
    title "• CREALITY $(script_title) •" "${blue}"
    title '[ UPDATE MODULES MENU ]' "${yellow}"
    inner_line
    echo -e " │ ${cyan}Only installed modules with new repository changes are shown.  ${white}│"
    echo -e " │ ${cyan}User settings & material_database.json remain untouched.       ${white}│"
    hr

    local idx=0
    local menu_map=""

    if [ -f "$PENDING_UPDATES_FILE" ]; then
      local OLD_IFS="$IFS"
      IFS='
'
      for entry in $(get_all_modules_list); do
        [ -z "$entry" ] && continue
        mod_id="${entry%%:*}"
        mod_name="${entry#*:}"

        if grep -qx "$mod_id" "$PENDING_UPDATES_FILE" 2>/dev/null && is_module_installed "$mod_id"; then
          idx=$((idx + 1))
          menu_map="${menu_map}${idx}:${mod_id}:${mod_name}
"
          main_menu_option "$idx" "Update" "$mod_name"
        fi
      done
      IFS="$OLD_IFS"
    fi

    if [ "$idx" -eq 0 ]; then
      echo -e " │  ${green}All installed modules are up to date! No pending updates.     ${white}│"
    fi

    hr
    inner_line
    hr
    if [ "$idx" -gt 0 ]; then
      bottom_menu_option 'a' 'Update ALL pending modules' "${green}"
    fi
    bottom_menu_option 'r' 'Re-scan installed files vs. repo' "${cyan}"
    bottom_menu_option 'b' 'Back to [Main Menu]' "${yellow}"
    bottom_menu_option 'q' 'Exit' "${darkred}"
    hr
    version_line "$(get_script_version)"
    bottom_line

    read -p " ${white}Select module number to update (or a/r/b/q): ${yellow}" mod_opt
    case "${mod_opt}" in
      A|a)
        if [ "$idx" -eq 0 ]; then
          error_msg "No pending module updates available!"
          continue
        fi
        echo -e "\n ${cyan}Updating all ${idx} pending module(s)...${white}"
        OLD_IFS="$IFS"
        IFS='
'
        for line in $menu_map; do
          [ -z "$line" ] && continue
          m_id=$(echo "$line" | cut -d: -f2)
          m_nm=$(echo "$line" | cut -d: -f3-)
          echo -e "\n ${yellow}>>> Updating: ${m_nm}${white}"
          install_single_module_update "$m_id"
        done
        IFS="$OLD_IFS"
        scan_installed_vs_repo >/dev/null 2>&1 || true
        ok_msg "All pending modules updated!"
        sleep 1
        continue
        ;;
      R|r)
        echo -e "\n ${cyan}Scanning installed module files against repository...${white}"
        found_cnt=$(scan_installed_vs_repo)
        ok_msg "Scan completed! Found ${found_cnt} file difference(s)."
        sleep 1
        continue
        ;;
      B|b)
        clear
        return 0
        ;;
      Q|q)
        clear
        exit 0
        ;;
      *)
        if [ "$idx" -eq 0 ]; then
          error_msg "No pending module updates available!"
          continue
        fi
        selected_line=$(echo "$menu_map" | awk -F: -v n="$mod_opt" '$1 == n {print $0}')
        if [ -z "$selected_line" ]; then
          error_msg "Please select a valid module number (1-${idx})!"
          continue
        fi
        sel_id=$(echo "$selected_line" | cut -d: -f2)
        sel_name=$(echo "$selected_line" | cut -d: -f3-)

        echo
        read -p " ${white}Install update for ${cyan}${sel_name}${white}? (${yellow}y${white}/${yellow}n${white}): ${yellow}" yn
        case "$yn" in
          Y|y)
            install_single_module_update "$sel_id"
            echo -e "\n${yellow} Press Enter to continue...${white}" && read -r _
            ;;
          *)
            info_msg "Update skipped."
            sleep 1
            ;;
        esac
        ;;
    esac
  done
}
