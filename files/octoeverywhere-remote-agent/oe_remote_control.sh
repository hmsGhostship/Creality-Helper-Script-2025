#!/bin/sh
CONF="/usr/data/printer_data/config/Helper-Script/oe_remote.conf"
[ -f "$CONF" ] || exit 0
. "$CONF"

ACT="${1:-status}"
URL="http://${OE_REMOTE_IP}:${OE_REMOTE_PORT}"

case "$ACT" in
  on)
    RES=$(curl -fsS --max-time 8 "${URL}/on?token=${OE_REMOTE_TOKEN}" 2>/dev/null) ;;
  off)
    RES=$(curl -fsS --max-time 8 "${URL}/off?token=${OE_REMOTE_TOKEN}" 2>/dev/null) ;;
  *)
    RES=$(curl -fsS --max-time 5 "${URL}/status?token=${OE_REMOTE_TOKEN}" 2>/dev/null) ;;
esac

ST=0
echo "$RES" | grep -q '"on"' && ST=1
curl -fsS -X POST "http://localhost:7126/printer/gcode/script?script=_OE_SYNC%20STATE=${ST}%20CAN_START=1%20RAM=0" >/dev/null 2>&1 || true
