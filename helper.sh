#!/bin/sh

set -e
# root's default umask on these printers is 0077: files written by git reset or cp
# would become root-only, and Klipper (running as "creality") could not read them.
umask 022
clear
trap 'echo -en "\033[m"' EXIT INT

HELPER_SCRIPT_FOLDER="$(dirname "$(readlink -f "$0")")"

# ESSENTIAL: Instantly load fundamental paths and structures
if [ -f "${HELPER_SCRIPT_FOLDER}/paths.sh" ]; then
  . "${HELPER_SCRIPT_FOLDER}/paths.sh"
else
  echo "Error: Critical paths.sh not found!" > /dev/stderr
  exit 1
fi

# == NEW: Define the detect_model function up here first ==
function detect_model() {
  if (command -v get_sn_mac.sh > /dev/null); then
    get_model=$( get_sn_mac.sh model 2>&1 || echo "")
    
    # Automatic CFS-C detection via printer.cfg
    if [ -z "$get_model" ] && get_sn_mac.sh model_str 2>&1 | grep -iq 'K1' && grep -q 'mb-料盒' /usr/data/printer_data/config/printer.cfg; then
      model="K1_2025_CFS-C"
    
    # Standard K1 2025 ohne CFS-C Eintrag
    elif [ -z "$get_model" ] && get_sn_mac.sh model_str 2>&1 | grep -iq 'K1'; then
      model="K1_2025"
    else
      echo "Unsupported model!" > /dev/stderr
    fi
  fi

  echo "Detected model: $model"
}

# == NOW call both functions ==
detect_model
set_paths

# == ONLY HERE follows the sourcing loop for scripts ==
for script in "${HELPER_SCRIPT_FOLDER}/scripts/"*.sh; do . "${script}"; done
ensure_factory_baseline
# ===================================================

function update_helper_script() {
  echo -e "${white}"
  cd "${HELPER_SCRIPT_FOLDER}"
  if [ -n "$(git status --porcelain 2>/dev/null)" ]; then
    error_msg "DEV-GUARD: Uncommitted local changes detected in ${HELPER_SCRIPT_FOLDER}!"
    echo -e "   ${yellow}Update aborted to protect your local work. Commit & push first!${white}"
    echo
    return 1
  fi
  echo -e "Info: Checking changed modules & updating Creality Helper Script..."
  upstream_ref=$(git rev-parse --abbrev-ref --symbolic-full-name @{u} 2>/dev/null || echo "origin/main")
  git -c http.sslVerify=false fetch --all --prune >/dev/null 2>&1 || true
  record_pending_module_updates "$upstream_ref" || true
  git reset --hard "$upstream_ref"
  ok_msg "Creality Helper Script has been updated!"
  pending_cnt=$(get_pending_module_updates_count)
  if [ "$pending_cnt" -gt 0 ]; then
    echo -e "   ${yellow}Note: ${pending_cnt} installed module(s) have updates ready in [8. Update Modules].${white}"
  fi
  echo -e "   ${green}Reloading script...${white}"
  sleep 1
  exec "${HELPER_SCRIPT_FOLDER}/helper.sh"
}

function update_available() {
  [[ ! -d "${HELPER_SCRIPT_FOLDER}/.git" ]] && return
  local remote current upstream_ref
  cd "${HELPER_SCRIPT_FOLDER}"
  upstream_ref=$(git rev-parse --abbrev-ref --symbolic-full-name @{u} 2>/dev/null || echo "origin/main")
  git -c http.sslVerify=false fetch --all --prune > /dev/null 2>&1 || return
  remote=$(git rev-parse --short=8 "$upstream_ref" 2>/dev/null || true)
  current=$(git rev-parse --short=8 HEAD 2>/dev/null || true)
  if [[ -n "$remote" && "${remote}" != "${current}" ]]; then
    echo "true"
  fi
}

function update_menu() {
  local update_available
  update_available="$(update_available)"
  if [[ "$update_available" == "true" ]]; then
    top_line
    title "A new script version is available!" "${green}"
    inner_line
    hr
    echo -e " │ ${cyan}It's recommended to keep script up to date. Updates usually    ${white}│"
    echo -e " │ ${cyan}contain bug fixes, important changes or new features.          ${white}│"
    echo -e " │ ${cyan}Please consider updating!                                      ${white}│"
    hr 
    echo -e " │ See changelog here: ${yellow}https://tinyurl.com/3sf3bzck               ${white}│"
    hr
    bottom_line
    local yn
    while true; do
      read -p " Do you want to update now? (${yellow}y${white}/${yellow}n${white}): ${yellow}" yn
      case "${yn}" in
        Y|y)
          run "update_helper_script"
          if [ ! -x "$HELPER_SCRIPT_FOLDER"/helper.sh ]; then
            chmod +x "$HELPER_SCRIPT_FOLDER"/helper.sh >/dev/null 2>&1
          fi
          break;;
        N|n)
          break;;
        *)
          error_msg "Please select a correct choice!";;
      esac
    done
  fi
}

for script in "${HELPER_SCRIPT_FOLDER}/scripts/menu/"*.sh; do . "${script}"; done

# Load ONLY the menu scripts relevant to the detected model
case "${model}" in
  "K1_2025")
    for script in "${HELPER_SCRIPT_FOLDER}/scripts/menu/K1_2025/"*.sh; do . "${script}"; done
    ;;
  "K1_2025_CFS-C")
    for script in "${HELPER_SCRIPT_FOLDER}/scripts/menu/K1_2025_CFS-C/"*.sh; do . "${script}"; done
    ;;
  *)
    echo "Warning: No specific menu loaded for model: ${model}"
    ;;
esac

#set_paths

if [ ! -L "$BIN_FOLDER"/helper ]; then
  ln -sf "$HELPER_SCRIPT_FOLDER"/helper.sh "$BIN_FOLDER"/helper > /dev/null 2>&1
fi
rm -rf /root/.cache

set_permissions
# Repairs an existing /opt/etc/opkg.conf still pointing at the retired feed
# host. Must not be able to fail the script -- this is the recovery tool.
migrate_entware_feed_host || true
update_menu
main_menu
