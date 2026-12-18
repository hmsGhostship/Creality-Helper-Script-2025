#!/bin/sh

function is_k1c_webrtc_cam_active() {
  [ -f "$MOONRAKER_CFG" ] && grep -A 6 "^\[webcam chassis\]" "$MOONRAKER_CFG" 2>/dev/null | grep -q "service:[[:space:]]*iframe"
}

function apply_k1c_webrtc_cam_frontend() {
  local target="${1:-all}"
  local src="${HS_FILES}/k1c-webrtc-cam/k1c-cam-fit.js"
  [ ! -f "$src" ] && return 0

  if [ "$target" = "all" ] || [ "$target" = "mainsail" ]; then
    if [ -d "$MAINSAIL_FOLDER" ] && [ -f "$MAINSAIL_FOLDER/index.html" ]; then
      cp -f "$src" "$MAINSAIL_FOLDER/k1c-cam-fit.js"
      grep -q "k1c-cam-fit.js" "$MAINSAIL_FOLDER/index.html" || sed -i 's|</body>|<script src="k1c-cam-fit.js"></script></body>|' "$MAINSAIL_FOLDER/index.html"
    fi
  fi

  if [ "$target" = "all" ] || [ "$target" = "fluidd" ]; then
    if [ -d "$FLUIDD_FOLDER" ] && [ -f "$FLUIDD_FOLDER/index.html" ]; then
      cp -f "$src" "$FLUIDD_FOLDER/k1c-cam-fit.js"
      grep -q "k1c-cam-fit.js" "$FLUIDD_FOLDER/index.html" || sed -i 's|</body>|<script src="k1c-cam-fit.js"></script></body>|' "$FLUIDD_FOLDER/index.html"
    fi
  fi
}

function configure_k1c_webrtc_cam() {
  if [ "$model" != "K1_2025" ] && [ "$model" != "K1_2025_CFS-C" ]; then
    return 0
  fi

  # Skip if legacy MJPEG Built-in Camera Fix is explicitly installed on port 8080
  if [ -f "$BUILTIN_CAMERA_FILE" ] || [ -f "$BUILTIN_CAMERA_LEGACY_FILE" ]; then
    echo -e "Info: Built-in MJPEG Camera Fix detected, keeping MJPEG configuration..."
    return 0
  fi

  echo -e "Info: Configuring native K1C WebRTC camera (port 8000) for Fluidd/Mainsail..."

  local nginx_cfg="${NGINX_FOLDER}/nginx/nginx.conf"
  if [ -f "$nginx_cfg" ]; then
    python3 - "$nginx_cfg" << 'PY'
import sys
path = sys.argv[1]
with open(path, "r", encoding="utf-8") as f:
    src = f.read()

# Point mjpgstreamer1 upstream to Creality's native WebRTC port 8000
src = src.replace("server 127.0.0.1:8080;", "server 127.0.0.1:8000;")

# Add /call/ proxy location for WebRTC SDP signaling if missing
if "location /call/" not in src and "        location /webcam/ {" in src:
    src = src.replace(
        "        location /webcam/ {",
        "        location /call/ {\n            proxy_pass http://mjpgstreamer1/call/;\n        }\n\n        location /webcam/ {"
    )

with open(path, "w", encoding="utf-8") as f:
    f.write(src)
PY
  fi

  if [ -f "$MOONRAKER_CFG" ]; then
    python3 - "$MOONRAKER_CFG" << 'PY'
import re, sys
path = sys.argv[1]
with open(path, "r", encoding="utf-8") as f:
    txt = f.read()

txt = re.sub(r"\n?\[webcam chassis\][^\[]*", "\n", txt)
txt = re.sub(r"\n?\[webcam K1C_Cam\][^\[]*", "\n", txt).rstrip()
txt += "\n\n[webcam chassis]\nenabled: True\nlocation: printer\nservice: iframe\nstream_url: /webcam/\nsnapshot_url: /webcam/\naspect_ratio: 16:9\n"

with open(path, "w", encoding="utf-8") as f:
    f.write(txt)
PY
  fi

  apply_k1c_webrtc_cam_frontend "all"
}

function disable_k1c_webrtc_cam() {
  if [ -f "$MOONRAKER_CFG" ]; then
    python3 - "$MOONRAKER_CFG" << 'PY'
import re, sys
path = sys.argv[1]
with open(path, "r", encoding="utf-8") as f:
    txt = f.read()
txt = re.sub(r"\n?\[webcam chassis\][^\[]*", "\n", txt).rstrip() + "\n"
with open(path, "w", encoding="utf-8") as f:
    f.write(txt)
PY
  fi
  for dir in "$MAINSAIL_FOLDER" "$FLUIDD_FOLDER"; do
    if [ -d "$dir" ]; then
      rm -f "$dir/k1c-cam-fit.js"
      [ -f "$dir/index.html" ] && sed -i 's|<script src="k1c-cam-fit.js"></script>||g' "$dir/index.html"
    fi
  done
}
