#!/bin/sh
CONF="/usr/data/printer_data/config/Helper-Script/oe_remote.conf"
[ -f "$CONF" ] || exit 0
. "$CONF"

ACT="${1:-status}"
WANT="${2:-}"
URL="http://${OE_REMOTE_IP}:${OE_REMOTE_PORT}"

if [ "$ACT" = "boot" ]; then
  if [ "$WANT" = "1" ]; then
    ACT="on"
  else
    ACT="off"
  fi
fi

case "$ACT" in
  on)
    RES=$(curl --max-time 8 "${URL}/on?token=${OE_REMOTE_TOKEN}" 2>/dev/null) ;;
  off)
    RES=$(curl --max-time 8 "${URL}/off?token=${OE_REMOTE_TOKEN}" 2>/dev/null) ;;
  *)
    RES=$(curl --max-time 5 "${URL}/status?token=${OE_REMOTE_TOKEN}" 2>/dev/null) ;;
esac

ST=0
echo "$RES" | grep -q '"on"' && ST=1
curl -X POST "http://localhost:7126/printer/gcode/script?script=_OE_SYNC%20STATE=${ST}" >/dev/null 2>&1 || true
