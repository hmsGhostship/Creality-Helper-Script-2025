#!/bin/sh
MIN_RAM_START=28
MIN_RAM_STOP=12
OE_SERVICE=$(ls /usr/apps/etc/init.d/*octo* /etc/init.d/*octo* 2>/dev/null | head -n 1)
GUARD_FLAG="/usr/data/oe-ram-guard/guard.enabled"
SYS_CFG="/usr/data/printer_data/config/octoeverywhere-system.cfg"
AVAIL_KB=$(awk '/MemAvailable/ {print $2}' /proc/meminfo)
AVAIL_MB=$((AVAIL_KB / 1024))
if [ -f "$GUARD_FLAG" ]; then GUARD_ENABLED="${2:-1}"; else GUARD_ENABLED=0; fi
get_oe_pids() { ps w | awk '/[m]oonraker_octoeverywhere/ {print $1}'; }
is_running() { [ -n "$(get_oe_pids)" ]; }
fix_sys_cfg() {
  if [ -f "$SYS_CFG" ] && ! grep -q "is_system_service:" "$SYS_CFG"; then
    sed -i '/^\[update_manager/,/^\[/ s/^[[:space:]]*octoeverywhere$/&\nis_system_service: False/' "$SYS_CFG" 2>/dev/null || true
  fi
}
stop_oe() { [ -n "$OE_SERVICE" ] && "$OE_SERVICE" stop >/dev/null 2>&1; PIDS=$(get_oe_pids); [ -n "$PIDS" ] && kill -9 $PIDS >/dev/null 2>&1; }
sync_klipper_state() {
  fix_sys_cfg
  if is_running; then STATE=1; else STATE=0; fi
  if [ "$GUARD_ENABLED" -eq 0 ] || [ "$AVAIL_MB" -ge "$MIN_RAM_START" ]; then CAN_START=1; else CAN_START=0; fi
  MR_PORT=$(awk -F':' '/^[[:space:]]*port[[:space:]]*:/ {gsub(/[[:space:]]/,"",$2); print $2; exit}' /usr/data/printer_data/config/moonraker.conf)
  [ -z "$MR_PORT" ] && MR_PORT=7125
  (sleep 1; curl -X POST -d "script=_OE_SYNC STATE=${STATE} CAN_START=${CAN_START} RAM=${AVAIL_MB}" "http://localhost:${MR_PORT}/printer/gcode/script" >/dev/null 2>&1) &
}
case "$1" in
  on)
    if is_running; then sync_klipper_state; exit 0; fi
    if [ "$GUARD_ENABLED" -eq 1 ] && [ "$AVAIL_MB" -lt "$MIN_RAM_START" ]; then sync_klipper_state; exit 0; fi
    [ -n "$OE_SERVICE" ] && "$OE_SERVICE" start now >/dev/null 2>&1
    sleep 2; sync_klipper_state ;;
  off)
    stop_oe; sleep 1; sync_klipper_state ;;
  boot)
    WANT_OE="${3:-1}"
    if [ "$WANT_OE" -eq 1 ]; then
      if [ "$GUARD_ENABLED" -eq 1 ] && [ "$AVAIL_MB" -lt "$MIN_RAM_START" ]; then stop_oe
      else is_running || { [ -n "$OE_SERVICE" ] && "$OE_SERVICE" start now >/dev/null 2>&1; }; sleep 2; fi
    else is_running && stop_oe; fi
    sync_klipper_state ;;
  guard)
    if [ "$GUARD_ENABLED" -eq 1 ] && is_running && [ "$AVAIL_MB" -lt "$MIN_RAM_STOP" ]; then stop_oe; fi
    sync_klipper_state ;;
  status)
    sync_klipper_state ;;
esac
