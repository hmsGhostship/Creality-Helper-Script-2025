#!/bin/sh

set -e


cfs_message() {
  top_line
  title 'CFS-C Multi-Material Suite Setup:' "${yellow}"
  inner_line
  hr
  echo -e " │ ${cyan}This patch installs the custom CFS-C panel interface directly  ${white}│"
  echo -e " │ ${cyan}into your installed web frontends (Mainsail / Fluidd) and      ${white}│"
  echo -e " │ ${cyan}injects the required 2025 Klipper hardware extension.          ${white}│"
  hr
  bottom_line
}

# Shared Klipper macros (external spool print + Map & Print mapping lock),
# used by the CFS-C panel and by the FLY-LLL Plus Safety System.
CFS_PRINT_GUARD_SRC="/usr/data/helper-script/files/cfs_mainsail/klipper/cfs_print_guard.cfg"
CFS_PRINT_GUARD_NAME="cfs_print_guard.cfg"
CFS_SLOT_MAP_GUARD_SRC="/usr/data/helper-script/files/cfs_mainsail/klipper/cfs_slot_map_guard.cfg"
CFS_SLOT_MAP_GUARD_NAME="cfs_slot_map_guard.cfg"

ensure_cfs_print_guard() {
  # Only with a CFS-C: without it BOX_ENABLE_CFS_PRINT / BOX_MODIFY_TN do not
  # exist and Klipper would refuse to rename them.
  [ "$model" = "K1_2025_CFS-C" ] || grep -q "box.cfg" "$PRINTER_CFG" 2>/dev/null || return 0
  mkdir -p "$HS_CONFIG_FOLDER"
  for _pair in "${CFS_PRINT_GUARD_SRC}:${CFS_PRINT_GUARD_NAME}" "${CFS_SLOT_MAP_GUARD_SRC}:${CFS_SLOT_MAP_GUARD_NAME}"; do
    _src="${_pair%%:*}"
    _name="${_pair##*:}"
    [ -f "$_src" ] || continue
    cp -f "$_src" "${HS_CONFIG_FOLDER}/${_name}"
    chmod 644 "${HS_CONFIG_FOLDER}/${_name}"
    if [ -f "$PRINTER_CFG" ] && ! grep -q "^\[include Helper-Script/${_name}\]" "$PRINTER_CFG"; then
      if grep -q "^[[:space:]]*#[[:space:]]*CreateDate:" "$PRINTER_CFG"; then
        sed -i "/^[[:space:]]*#[[:space:]]*CreateDate:.*/a [include Helper-Script/${_name}]" "$PRINTER_CFG"
      else
        sed -i "1a [include Helper-Script/${_name}]" "$PRINTER_CFG"
      fi
    fi
  done
  return 0
}

# Removes the shared macros only when neither the panel nor the FLY-LLL Plus
# Safety System still uses them.
remove_cfs_print_guard_if_unused() {
  [ -f "${HS_CONFIG_FOLDER}/.cfs_addon_mainsail" ] && return 0
  [ -f "${HS_CONFIG_FOLDER}/.cfs_addon_fluidd" ] && return 0
  grep -q "^\[include Helper-Script/cfs_lll_safety\.cfg\]" "$PRINTER_CFG" 2>/dev/null && return 0
  rm -f "${HS_CONFIG_FOLDER}/${CFS_PRINT_GUARD_NAME}" "${HS_CONFIG_FOLDER}/${CFS_SLOT_MAP_GUARD_NAME}"
  [ -f "$PRINTER_CFG" ] && sed -i "/^\[include Helper-Script\/cfs_print_guard\.cfg\]/d" "$PRINTER_CFG"
  [ -f "$PRINTER_CFG" ] && sed -i "/^\[include Helper-Script\/cfs_slot_map_guard\.cfg\]/d" "$PRINTER_CFG"
  return 0
}

apply_cfs_to_frontend() {
  local FRONTEND="$1"
  local TARGET_DIR="$2"

  if [ -f "${TARGET_DIR}/index.html" ]; then
    echo -e "Info: Installing CFS-C Panel into ${FRONTEND}..."
    cp -f "$CFS_WEB_UI_JS" "${TARGET_DIR}/k1c-cfs-panel.js"
    chmod 644 "${TARGET_DIR}/k1c-cfs-panel.js"
    for extra_js in k1c-cfs-i18n.js; do
      if [ -f "$(dirname "$CFS_WEB_UI_JS")/${extra_js}" ]; then
        cp -f "$(dirname "$CFS_WEB_UI_JS")/${extra_js}" "${TARGET_DIR}/${extra_js}"
        chmod 644 "${TARGET_DIR}/${extra_js}"
      fi
    done
    [ -f "$(dirname "$CFS_WEB_UI_JS")/k1c-cfs-map.js" ] && cp -f "$(dirname "$CFS_WEB_UI_JS")/k1c-cfs-map.js" "${TARGET_DIR}/k1c-cfs-map.js" && chmod 644 "${TARGET_DIR}/k1c-cfs-map.js"

    sed -i '/<!-- K1C_CFS_INJECT_START -->/,/<!-- K1C_CFS_INJECT_END -->/d' "${TARGET_DIR}/index.html"
    local LOADER_BLOCK='<!-- K1C_CFS_INJECT_START -->\n<script>\nwindow.K1C_CFS_WS_URL = "ws://" + window.location.hostname + ":9999";\nif (!window.__k1c_cfs_loader_loaded) {\n  window.__k1c_cfs_loader_loaded = true;\n  const script = document.createElement("script");\n  ["/k1c-cfs-i18n.js","/k1c-cfs-panel.js"].forEach(function(u){var s=document.createElement("script");s.src=u+"?ts="+Date.now();document.head.appendChild(s);});\n  document.head.appendChild(script);\n}\n</script>\n<!-- K1C_CFS_INJECT_END -->'
    sed -i "s|</head>|${LOADER_BLOCK}\n</head>|g" "${TARGET_DIR}/index.html"

    mkdir -p "$HS_CONFIG_FOLDER"
    touch "${HS_CONFIG_FOLDER}/.cfs_addon_${FRONTEND}"
    return 0
  fi
  return 1
}

install_cfs_integration() {
  cfs_message

  if [ ! -f "${MAINSAIL_FOLDER}/index.html" ] && [ ! -f "${FLUIDD_FOLDER}/index.html" ]; then
    error_msg "Neither Mainsail nor Fluidd is installed! Please install a web interface first."
    return 1
  fi

  local yn
  while true; do
    install_msg "CFS-C Dashboard Panel (Mainsail / Fluidd)" yn
    case "${yn}" in
      Y|y)
        echo "=== Starting installation of CFS-C Dashboard Panel ==="

        local has_ms=0 has_fl=0 inst_choice="1"
        [ -f "${MAINSAIL_FOLDER}/index.html" ] && has_ms=1
        [ -f "${FLUIDD_FOLDER}/index.html" ] && has_fl=1

        if [ "$has_ms" -eq 1 ] && [ "$has_fl" -eq 1 ]; then
          echo
          echo -e " ${white}Both Mainsail and Fluidd are installed:${white}"
          echo -e "   ${yellow}1)${white} Install into ${cyan}ALL${white} (Mainsail & Fluidd)"
          echo -e "   ${yellow}2)${white} Install into ${cyan}Mainsail${white} only"
          echo -e "   ${yellow}3)${white} Install into ${cyan}Fluidd${white} only"
          echo -e "   ${yellow}c)${white} Cancel"
          echo
          while true; do
            read -p " ${white}Select an option (${yellow}1${white}/${yellow}2${white}/${yellow}3${white}/${yellow}c${white}): ${yellow}" inst_choice </dev/tty
            echo -e "${white}"
            case "$inst_choice" in
              1|2|3) break;;
              C|c) error_msg "Installation canceled!"; return;;
              *) error_msg "Please select a correct choice!";;
            esac
          done
        fi

        if [ "$inst_choice" = "1" ] || [ "$inst_choice" = "2" ]; then
          apply_cfs_to_frontend "mainsail" "$MAINSAIL_FOLDER" || true
        fi
        if [ "$inst_choice" = "1" ] || [ "$inst_choice" = "3" ]; then
          apply_cfs_to_frontend "fluidd" "$FLUIDD_FOLDER" || true
        fi

        mkdir -p "$HS_CONFIG_FOLDER"
        if [ -f "$CFS_WEB_UI_SOURCE_JS" ]; then
          cp -f "$CFS_WEB_UI_SOURCE_JS" "$CFS_WEB_UI_TARGET_JS"
          chmod 644 "$CFS_WEB_UI_TARGET_JS"
        fi

        if [ -f "$CFS_WEB_UI_SOURCE_PY" ]; then
          cp -f "$CFS_WEB_UI_SOURCE_PY" "${KLIPPY_EXTRAS}/"
          chmod 644 "${KLIPPY_EXTRAS}/cfs_material_db.py"
        fi
        if [ -f "${PRINTER_CFG}" ] && ! grep -q "^\[cfs_material_db\]" "${PRINTER_CFG}"; then
          if grep -q "^#\*# <---------------------- SAVE_CONFIG ---------------------->" "${PRINTER_CFG}"; then
            sed -i "/^#\*# <---------------------- SAVE_CONFIG ---------------------->/i [cfs_material_db]\n" "${PRINTER_CFG}"
          else
            printf "\n[cfs_material_db]\n" >> "${PRINTER_CFG}"
          fi
        fi
        ensure_cfs_print_guard

        mkdir -p /usr/apps/etc/init.d
        cat << 'EOF' > /usr/apps/etc/init.d/S99web_addon_guard
#!/bin/sh
case "$1" in
  start)
    sh /usr/data/helper-script/scripts/web_addon_guard.sh once
    (sh /usr/data/helper-script/scripts/web_addon_guard.sh loop) >/dev/null 2>&1 &
    ;;
  stop)
    pkill -f "web_addon_guard.sh loop" 2>/dev/null || true
    ;;
esac
EOF
        chmod +x /usr/apps/etc/init.d/S99web_addon_guard
        /usr/apps/etc/init.d/S99web_addon_guard start >/dev/null 2>&1 || true

        ok_msg "CFS-C Dashboard Panel installed successfully!"
        echo "Info: Restarting Klipper service..."
        restart_klipper
        if [ ! -f "/usr/data/cfs-material-editor/server.py" ] && [ ! -d "/usr/data/k1c-db-bridge" ] && type install_cfs_material_editor >/dev/null 2>&1; then
          echo ""
          read -p "Do you also want to install the CFS-C Material Database Editor (port 8088) for the Material DB button? [y/n]: " install_mdb
          case "$install_mdb" in
            Y|y) install_cfs_material_editor ;;
          esac
        fi
        return;;
      N|n)
        error_msg "Installation canceled!"
        return;;
      *)
        error_msg "Please select a correct choice!";;
    esac
  done
}

remove_cfs_integration() {
  cfs_message

  local has_mainsail=0
  local has_fluidd=0
  [ -f "${MAINSAIL_FOLDER}/k1c-cfs-panel.js" ] || [ -f "${HS_CONFIG_FOLDER}/.cfs_addon_mainsail" ] && has_mainsail=1
  [ -f "${FLUIDD_FOLDER}/k1c-cfs-panel.js" ] || [ -f "${HS_CONFIG_FOLDER}/.cfs_addon_fluidd" ] && has_fluidd=1

  if [ "$has_mainsail" -eq 0 ] && [ "$has_fluidd" -eq 0 ]; then
    error_msg "CFS-C Dashboard Panel is not installed in Mainsail or Fluidd!"
    return 1
  fi

  local choice=""
  if [ "$has_mainsail" -eq 1 ] && [ "$has_fluidd" -eq 1 ]; then
    echo -e " ${white}The CFS-C Dashboard Panel is installed in both interfaces:${white}"
    echo -e "   ${yellow}1)${white} Remove from ${cyan}ALL${white} (Mainsail & Fluidd)"
    echo -e "   ${yellow}2)${white} Remove from ${cyan}Mainsail${white} only"
    echo -e "   ${yellow}3)${white} Remove from ${cyan}Fluidd${white} only"
    echo -e "   ${yellow}c)${white} Cancel"
    echo
    while true; do
      read -p " ${white}Select an option (${yellow}1${white}/${yellow}2${white}/${yellow}3${white}/${yellow}c${white}): ${yellow}" choice
      echo -e "${white}"
      case "$choice" in
        1|2|3) break;;
        C|c) error_msg "Deletion canceled!"; return;;
        *) error_msg "Please select a correct choice!";;
      esac
    done
  else
    local yn
    while true; do
      remove_msg "CFS-C Dashboard Panel" yn
      case "${yn}" in
        Y|y) choice="1"; break;;
        N|n) error_msg "Deletion canceled!"; return;;
        *) error_msg "Please select a correct choice!";;
      esac
    done
  fi

  echo "=== Starting removal of CFS-C Dashboard Panel ==="

  if [ "$choice" = "1" ] || [ "$choice" = "2" ]; then
    if [ -f "${MAINSAIL_FOLDER}/index.html" ]; then
      sed -i '/<!-- K1C_CFS_INJECT_START -->/,/<!-- K1C_CFS_INJECT_END -->/d' "${MAINSAIL_FOLDER}/index.html"
    fi
    rm -f "${MAINSAIL_FOLDER}/k1c-cfs-panel.js" "${MAINSAIL_FOLDER}/k1c-cfs-map.js"
    [ ! -f "${MAINSAIL_FOLDER}/k1c-console-filter.js" ] && rm -f "${MAINSAIL_FOLDER}/k1c-cfs-i18n.js"
    rm -f "${HS_CONFIG_FOLDER}/.cfs_addon_mainsail"
    echo -e "Info: Removed CFS-C Addon from Mainsail."
  fi

  if [ "$choice" = "1" ] || [ "$choice" = "3" ]; then
    if [ -f "${FLUIDD_FOLDER}/index.html" ]; then
      sed -i '/<!-- K1C_CFS_INJECT_START -->/,/<!-- K1C_CFS_INJECT_END -->/d' "${FLUIDD_FOLDER}/index.html"
    fi
    rm -f "${FLUIDD_FOLDER}/k1c-cfs-panel.js" "${FLUIDD_FOLDER}/k1c-cfs-map.js"
    [ ! -f "${FLUIDD_FOLDER}/k1c-console-filter.js" ] && rm -f "${FLUIDD_FOLDER}/k1c-cfs-i18n.js"
    rm -f "${HS_CONFIG_FOLDER}/.cfs_addon_fluidd"
    echo -e "Info: Removed CFS-C Addon from Fluidd."
  fi

  # Remove shared Klipper backend files only if NO frontend still uses the addon
  if [ ! -f "${HS_CONFIG_FOLDER}/.cfs_addon_mainsail" ] && [ ! -f "${HS_CONFIG_FOLDER}/.cfs_addon_fluidd" ]; then
    /usr/apps/etc/init.d/S99web_addon_guard stop >/dev/null 2>&1 || true
    rm -f /usr/apps/etc/init.d/S99web_addon_guard
    rm -f "$CFS_WEB_UI_TARGET_JS"
    rm -f "${KLIPPY_EXTRAS}/cfs_material_db.py"
    [ -f "${PRINTER_CFG}" ] && sed -i "/^\[cfs_material_db\]$/d" "${PRINTER_CFG}"
    remove_cfs_print_guard_if_unused
    echo -e "Info: Removed shared Klipper CFS-C backend files."
  else
    echo -e "Info: Keeping shared Klipper backend active for the remaining web interface."
  fi

  ok_msg "CFS-C Dashboard Panel removal completed!"
  echo "Info: Restarting Klipper service..."
  restart_klipper
}

reapply_cfs_frontend_patch() {
  local FRONTEND="$1"
  local TARGET_DIR=""
  [ "$FRONTEND" = "mainsail" ] && TARGET_DIR="$MAINSAIL_FOLDER"
  [ "$FRONTEND" = "fluidd" ] && TARGET_DIR="$FLUIDD_FOLDER"

  if [ -n "$TARGET_DIR" ] && [ -f "${HS_CONFIG_FOLDER}/.cfs_addon_${FRONTEND}" ]; then
    apply_cfs_to_frontend "$FRONTEND" "$TARGET_DIR" || true
  fi
}