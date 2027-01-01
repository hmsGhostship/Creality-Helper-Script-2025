(function () {
  "use strict";

  if (window.__k1c_cfs_panel_loaded) return;
  window.__k1c_cfs_panel_loaded = true;

  const POLL_MS = 3000;
  const HEARTBEAT_MS = 10000;
  const RETRY_MS = 1200;
  const FLOAT_AFTER_MS = 20000;
  const ACTION_FALLBACK_MS = 90000;
  const SLOT_LETTERS = ["A", "B", "C", "D"];
  const WS_URL = String(window.K1C_CFS_WS_URL || ("ws://" + window.location.hostname + ":9999")).replace(/\/$/, "");
  const MATERIAL_TYPES = ["PLA", "PETG", "ABS", "ASA", "BVOH", "HIPS", "PA", "PA-CF", "PC", "PET", "PET-CF", "PETG-CF", "PLA-CF", "PP", "PPS", "PPS-CF", "PVA", "TPU", "OTHER"];
  const MATERIAL_PRESETS = {
    PLA: { db_id: "00001", rfid: "00001", vendor: "Generic", name: "Generic PLA", temp_min: "190", temp_max: "240", pressure: "0.04" },
    "PLA-SILK": { db_id: "00002", rfid: "00005", vendor: "Generic", name: "Generic PLA-Silk", temp_min: "190", temp_max: "240", pressure: "0.052" },
    PETG: { db_id: "00003", rfid: "00013", vendor: "Generic", name: "Generic PETG", temp_min: "220", temp_max: "270", pressure: "0.08" },
    ABS: { db_id: "00004", rfid: "00003", vendor: "Generic", name: "Generic ABS", temp_min: "240", temp_max: "280", pressure: "0.06" },
    ASA: { db_id: "00007", rfid: "00004", vendor: "Generic", name: "Generic ASA", temp_min: "240", temp_max: "280", pressure: "0.044" },
    BVOH: { db_id: "00010", rfid: "00007", vendor: "Generic", name: "Generic BVOH", temp_min: "200", temp_max: "220", pressure: "0.02" },
    HIPS: { db_id: "00012", rfid: "00010", vendor: "Generic", name: "Generic HIPS", temp_min: "220", temp_max: "250", pressure: "0.02" },
    PA: { db_id: "00008", rfid: "00012", vendor: "Generic", name: "Generic PA", temp_min: "240", temp_max: "260", pressure: "0.01" },
    "PA-CF": { db_id: "00009", rfid: "00008", vendor: "Generic", name: "Generic PA-CF", temp_min: "260", temp_max: "300", pressure: "0.01" },
    PC: { db_id: "00021", rfid: "00009", vendor: "Generic", name: "Generic PC", temp_min: "250", temp_max: "270", pressure: "0.05" },
    PET: { db_id: "00020", rfid: "00021", vendor: "Generic", name: "Generic PET", temp_min: "250", temp_max: "270", pressure: "0.02" },
    "PET-CF": { db_id: "00013", rfid: "00020", vendor: "Generic", name: "Generic PET-CF", temp_min: "280", temp_max: "320", pressure: "0.02" },
    "PETG-CF": { db_id: "00014", rfid: "00003", vendor: "Generic", name: "Generic PETG-CF", temp_min: "240", temp_max: "260", pressure: "0.02" },
    "PLA-CF": { db_id: "00006", rfid: "00001", vendor: "Generic", name: "Generic PLA-CF", temp_min: "190", temp_max: "240", pressure: "0.03" },
    "PA6-CF": { db_id: "00015", rfid: "", vendor: "Generic", name: "Generic PA6-CF", temp_min: "280", temp_max: "300", pressure: "0.02" },
    "PAHT-CF": { db_id: "00016", rfid: "", vendor: "Generic", name: "Generic PAHT-CF", temp_min: "300", temp_max: "320", pressure: "0.02" },
    PP: { db_id: "00019", rfid: "00006", vendor: "Generic", name: "Generic PP", temp_min: "220", temp_max: "260", pressure: "0.02" },
    PPS: { db_id: "00017", rfid: "00019", vendor: "Generic", name: "Generic PPS", temp_min: "320", temp_max: "350", pressure: "0.02" },
    "PPS-CF": { db_id: "00018", rfid: "00017", vendor: "Generic", name: "Generic PPS-CF", temp_min: "300", temp_max: "350", pressure: "0.02" },
    PVA: { db_id: "00011", rfid: "00005", vendor: "Generic", name: "Generic PVA", temp_min: "215", temp_max: "225", pressure: "0.02" },
    TPU: { db_id: "00005", rfid: "00011", vendor: "Generic", name: "Generic TPU", temp_min: "210", temp_max: "240", pressure: "0.02" },
    OTHER: { db_id: "", rfid: "", vendor: "Generic", name: "Generic Material", temp_min: "200", temp_max: "240", pressure: "0.04" },
  };
  const MATERIAL_NAME_OPTIONS = {
    PLA: ["Generic PLA", "Generic PLA-Silk"],
  };

  const CARD_ID = "k1c-cfs-card";
  const ROOT_ID = "k1c-cfs-panel";
  const FLOAT_ID = "k1c-cfs-float";
  const MODAL_ID = "k1c-cfs-modal";
  const STYLE_ID = "k1c-cfs-panel-style";

  let root = null;
  let gridEl = null;
  let humidityLabelEl = null;
  let tempLabelEl = null;
  let timer = null;
  let heartbeatTimer = null;
  let observer = null;
  let floatTimer = null;
  let ws = null;
  let reconnectTimer = null;
  let latestSlots = [];
  let hasCfsBox = false;
  let clusterModules = { cfs_enabled: true, ext_spool_enabled: true, lll_plus_enabled: true, spoolman_enabled: true };
  function modOn(v) { return v !== false && v !== "false" && v !== 0 && v !== "0"; }
  let lllSensorInstalled = null;
  let lllFilamentDetected = false;
  let extFilamentDetected = false;
  let nexuspPaused = false;
  let activeLoadedCfsSlot = "";
  let klipperMacroBusy = false;
  let latestConnected = false;
  let latestHumidity = null;
  let latestTemp = null;
  let latestFeedState = null;
  let latestFeedStateAt = 0;
  let previousFeedState = null;
  let selectedSlot = "";
  let savingSlot = "";
  let actionSlot = "";
  let pendingAction = null;
  let feedBtnEl = null;
  let retractBtnEl = null;
  let configBtnEl = null;
  let dbBtnEl = null;

  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      "#" + CARD_ID + "{overflow:hidden}",
      "#" + CARD_ID + " .k1c-cfs-card-body{padding:20px 18px 18px}",
      "#" + ROOT_ID + "{font-family:inherit;color:inherit}",
      "#" + ROOT_ID + " *{box-sizing:border-box;font-family:inherit}",
      ".k1c-cfs-shell{display:flex;flex-direction:column;gap:16px;padding:0;background:transparent;border:none;border-radius:0;box-shadow:none}",
      ".k1c-cfs-badge{display:flex;align-items:center;gap:8px;background:#242424;color:#ececec;padding:9px 16px;border-radius:8px;font-size:12px;font-weight:700;border:none;line-height:1}",
      ".k1c-cfs-badge svg{width:15px;height:15px;fill:currentColor;opacity:.95}",
      ".k1c-cfs-badge.humidity{color:#77a7ff;background:#232323;box-shadow:inset 0 1px 0 rgba(255,255,255,.02)}",
      ".k1c-cfs-badge.temperature{color:#f7b955;background:#232323;box-shadow:inset 0 1px 0 rgba(255,255,255,.02)}",
      ".k1c-cfs-holder-wrap{display:flex;justify-content:center;margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.08)}.k1c-cfs-holder-wrap .k1c-cfs-item{width:min(280px,100%)}.k1c-cfs-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}",
      ".k1c-cfs-item{position:relative;background:#242424;border:1px solid #3a3a3a;border-radius:8px;padding:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;cursor:pointer;transition:background .2s ease,border-color .2s ease}",
      ".k1c-cfs-item:hover{background:#2e2e2e}",
      ".k1c-cfs-item.active{background:#2a2a2a;border-color:var(--spool-color,#666)}",
      ".k1c-cfs-item.empty{background:#202020;border-color:#2d2d2d;opacity:.58}",
      ".k1c-cfs-item.empty:hover{background:#202020}",
      ".k1c-cfs-item.empty .k1c-cfs-spool{background:#4b5563;box-shadow:inset 0 0 0 3px rgba(255,255,255,.06),inset 0 0 10px rgba(0,0,0,.55)}",
      ".k1c-cfs-item.empty .k1c-cfs-spool::after{background:#202020}",
      ".k1c-cfs-item.empty .k1c-cfs-channel,.k1c-cfs-item.empty .k1c-cfs-type,.k1c-cfs-item.empty .k1c-cfs-edit-inline{color:#7b7b7b}",
      ".k1c-cfs-item.empty .k1c-cfs-edit-inline:hover{background:transparent;color:#7b7b7b}",
      ".k1c-cfs-loaded-dot{position:absolute;top:6px;right:6px;width:7px;height:7px;border-radius:50%;background:#22c55e;box-shadow:0 0 5px #22c55e;z-index:2}",
      ".k1c-cfs-loading-dot{position:absolute;top:4px;right:4px;width:11px;height:11px;border-radius:50%;background:#60a5fa;box-shadow:0 0 0 rgba(96,165,250,.45);animation:k1c-cfs-pulse 1s ease-in-out infinite;z-index:2}",
      "@keyframes k1c-cfs-pulse{0%{transform:scale(.75);opacity:.65;box-shadow:0 0 0 0 rgba(96,165,250,.45)}70%{transform:scale(1);opacity:1;box-shadow:0 0 0 6px rgba(96,165,250,0)}100%{transform:scale(.75);opacity:.65;box-shadow:0 0 0 0 rgba(96,165,250,0)}}",
      ".k1c-cfs-main{display:flex;align-items:center;gap:12px;min-width:0}",
      ".k1c-cfs-spool{width:44px;height:44px;border-radius:50%;background:var(--spool-color,#94a3b8);display:flex;align-items:center;justify-content:center;position:relative;flex-shrink:0;box-shadow:inset 0 0 0 3px rgba(255,255,255,.15),inset 0 0 10px rgba(0,0,0,.6),0 0 8px rgba(0,0,0,.3)}",
      ".k1c-cfs-spool::after{content:'';width:12px;height:12px;border-radius:50%;background:#1c1c1c;box-shadow:inset 0 2px 4px rgba(0,0,0,.8)}",
      ".k1c-cfs-info{display:flex;flex-direction:column;min-width:0}",
      ".k1c-cfs-channel{font-size:11px;color:#9e9e9e;font-weight:700;letter-spacing:.05em;text-transform:uppercase}",
      ".k1c-cfs-type{font-size:19px;font-weight:700;color:#ececec;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".k1c-cfs-edit-inline{background:transparent;border:1px solid transparent;color:#9e9e9e;width:36px;height:36px;border-radius:6px;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .2s ease}",
      ".k1c-cfs-edit-inline:hover{background:#3a3a3a;color:#ececec}",
      ".k1c-cfs-edit-inline svg,.k1c-cfs-action svg{width:18px;height:18px;fill:currentColor}",
      ".k1c-cfs-controls{display:flex;flex-direction:column;gap:12px;padding-top:12px;border-top:1px solid #3a3a3a}",
      ".k1c-cfs-controls-row{display:flex;gap:12px}",
      ".k1c-cfs-controls-row .k1c-cfs-action{flex:1 1 0}",
      ".k1c-cfs-action{background:#2a2a2a;color:#ececec;border:1px solid #3a3a3a;padding:12px 14px;border-radius:8px;font-size:13px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;transition:all .2s ease}",
      ".k1c-cfs-action:hover:not(:disabled){background:#333;border-color:#555}",
      ".k1c-cfs-action:disabled{opacity:.35;cursor:not-allowed}",
      ".k1c-cfs-action-loading{display:inline-flex;align-items:center;gap:8px}",
      ".k1c-cfs-action-loading-dot{width:9px;height:9px;border-radius:50%;background:#60a5fa;box-shadow:0 0 0 rgba(96,165,250,.45);animation:k1c-cfs-pulse 1s ease-in-out infinite;flex-shrink:0}",
      "#" + MODAL_ID + "{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(18,18,18,.72);z-index:10001;overflow:auto}",
      ".k1c-cfs-modal-card{width:min(680px,calc(100vw - 32px));max-height:calc(100vh - 48px);background:#1e1e1e;color:#ececec;border:1px solid rgba(255,255,255,.08);border-radius:8px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 48px rgba(0,0,0,.45)}",
      ".k1c-cfs-modal-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:18px 20px;border-bottom:1px solid rgba(255,255,255,.08);background:#1f1f1f}",
      ".k1c-cfs-modal-title{font-size:16px;font-weight:600;color:#ececec}",
      ".k1c-cfs-color-wrap{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px}",
      ".k1c-cfs-color-avatar{width:80px;height:80px;border-radius:50%;position:relative;overflow:hidden;border:3px solid #2a2a2a;box-shadow:0 4px 15px rgba(0,0,0,.4),inset 0 0 10px rgba(0,0,0,.3);transition:transform .2s ease,border-color .2s ease}",
      ".k1c-cfs-color-avatar:hover{transform:scale(1.05);border-color:#555}",
      ".k1c-cfs-color-avatar input[type='color']{position:absolute;top:-50%;left:-50%;width:200%;height:200%;opacity:0;cursor:pointer;z-index:10}",
      ".k1c-cfs-color-overlay{position:absolute;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .2s ease;pointer-events:none;z-index:5}",
      ".k1c-cfs-color-avatar:hover .k1c-cfs-color-overlay{opacity:1}",
      ".k1c-cfs-color-overlay svg{width:28px;height:28px;fill:#fff}",
      ".k1c-cfs-color-label{font-size:12px;color:#9e9e9e;font-weight:600;letter-spacing:.05em}",
      ".k1c-cfs-modal-body{display:flex;flex-direction:column;padding:0 20px 8px;overflow:auto;min-height:0}",
      ".k1c-cfs-edit-grid{display:flex;flex-direction:column;gap:0}",
      ".k1c-cfs-field{display:grid;grid-template-columns:minmax(120px,180px) 1fr;align-items:center;gap:16px;padding:14px 0;border-bottom:1px solid rgba(255,255,255,.08)}",
      ".k1c-cfs-field.wide{grid-template-columns:minmax(120px,180px) 1fr}",
      ".k1c-cfs-field label{font-size:14px;color:#d0d0d0;font-weight:500}",
      ".k1c-cfs-field select,.k1c-cfs-field input{width:100%;appearance:none;border:1px solid rgba(255,255,255,.08);background:#121212;color:#ececec;border-radius:6px;padding:10px 12px;font-size:14px;outline:none}",
      ".k1c-cfs-field select option{background:#121212;color:#ececec}",
      ".k1c-cfs-field select:focus,.k1c-cfs-field input:focus{border-color:#6b6b6b}",
      ".k1c-cfs-modal-actions{display:flex;justify-content:flex-end;gap:12px;padding:16px 20px 18px;border-top:1px solid rgba(255,255,255,.08);background:#1f1f1f}",
      ".k1c-cfs-save-btn,.k1c-cfs-cancel-btn{appearance:none;border:1px solid rgba(255,255,255,.08);background:#2b2b2b;color:#ececec;border-radius:6px;padding:8px 16px;font-size:14px;font-weight:500;cursor:pointer;transition:all .2s ease}",
      ".k1c-cfs-save-btn:hover,.k1c-cfs-cancel-btn:hover{background:#343434;border-color:rgba(255,255,255,.16)}",
      ".k1c-cfs-save-btn{background:#2d5f3d;border-color:#3a7a4f;color:#f5fff8}",
      ".k1c-cfs-save-btn:hover{background:#367148;border-color:#4b9462}",
      "#" + FLOAT_ID + "{position:fixed;right:18px;bottom:18px;width:min(520px,calc(100vw - 24px));z-index:9999}",
      "#" + FLOAT_ID + " ." + CARD_ID + "-shell{box-shadow:0 20px 48px rgba(0,0,0,.36)}",
      "@media (max-width:640px){.k1c-cfs-controls-row{flex-direction:column}.k1c-cfs-field,.k1c-cfs-field.wide{grid-template-columns:1fr;gap:10px}}",
    ].join("");
    document.head.appendChild(style);
  }

  function createSvgPath(path) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", path);
    svg.appendChild(p);
    return svg;
  }

  function normalizeColor(value) {
    const raw = String(value || "").trim();
    return raw || "#94a3b8";
  }

  function normalizeColorHex(value) {
    const rawValue = String(value || "").trim().toLowerCase();
    if (!rawValue) return "";
    let raw = rawValue;
    if (raw.startsWith("0x")) raw = raw.slice(2);
    if (raw.startsWith("#")) raw = raw.slice(1);
    raw = raw.replace(/[^0-9a-f]/g, "");
    if (!raw) return "";
    if (raw.length === 7 && raw.charAt(0) === "0") raw = raw.slice(1);
    else if (raw.length === 8) raw = raw.slice(2);
    else if (raw.length > 8) raw = raw.slice(-6);
    if (raw.length !== 6) return "";
    return "#" + raw;
  }

  function printerColorValue(value) {
    const color = normalizeColorHex(value);
    if (!color) return "";
    return "#0" + color.slice(1);
  }

  function normalizeTemperatureValue(value) {
    if (value === null || value === undefined || value === "") return null;
    const temp = Number(value);
    if (!Number.isFinite(temp) || temp < 0) return null;
    return Math.round(temp * 100) / 100;
  }

  function presetMaterialType(presetKey) {
    return presetKey === "PLA-SILK" ? "PLA" : String(presetKey || "").trim().toUpperCase();
  }

  function normalizePresetKey(type, vendor, name) {
    return [
      String(type || "").trim().toUpperCase(),
      String(vendor || "").trim().toLowerCase(),
      String(name || "").trim().toLowerCase(),
    ].join("|");
  }

  function inferMaterialDbId(type, vendor, name) {
    const key = normalizePresetKey(type, vendor, name);
    let matchedId = "";
    Object.keys(MATERIAL_PRESETS).some(function (presetType) {
      const preset = MATERIAL_PRESETS[presetType];
      if (normalizePresetKey(presetMaterialType(presetType), preset.vendor, preset.name) !== key) return false;
      matchedId = String(preset.db_id || "");
      return true;
    });
    return matchedId;
  }

  let DB_PRESETS_BY_TYPE = null;
  let DB_ALLOW_CF = false;
  let DB_ALLOW_GLOW = false;
  let DB_ALLOW_SOFT = false;
  let DB_EDITOR_AVAILABLE = false;

  function isMaterialAllowedForSlot(materialType, isHolder) {
    if (isHolder) return true;
    const t = String(materialType || "").trim().toUpperCase();
    if (!DB_ALLOW_CF && (/-(CF|GF)\b|CARBON|GLASS/.test(t))) return false;
    if (!DB_ALLOW_GLOW && t.indexOf("GLOW") !== -1) return false;
    if (!DB_ALLOW_SOFT && (t.indexOf("TPU 85A") !== -1 || t.indexOf("TPU85A") !== -1 || /\bTPE\b/.test(t))) return false;
    return true;
  }
  window.__k1c_reload_mat_db = function loadLiveMaterialDb() {
    var url = "http://" + window.location.hostname + ":8088/api/materials";
    fetch(url).then(function (r) { return r.json(); }).then(function (data) {
      if (!data || !data.ok || !Array.isArray(data.items)) return;
      DB_ALLOW_CF = !!(data.settings && data.settings.allow_cf);
      DB_ALLOW_GLOW = !!(data.settings && data.settings.allow_glow);
      DB_ALLOW_SOFT = !!(data.settings && data.settings.allow_soft);
      var grouped = {};
      data.items.forEach(function (it) {
        var t = String(it.type || "").trim().toUpperCase();
        if (!t) return;
        if (!grouped[t]) grouped[t] = [];
        var noz = parseInt(it.nozzle_temp, 10) || 215;
        grouped[t].push({
          db_id: String(it.id || ""),
          rfid: String(it.id || ""),
          vendor: String(it.brand || "Generic"),
          name: String(it.name || ""),
          display: (it.brand ? (it.brand + " - " + it.name) : it.name) + (it.custom ? " [Custom]" : ""),
          temp_min: String(Math.max(170, noz - 15)),
          temp_max: String(noz + 15),
          custom: !!it.custom
        });
      });
      Object.keys(grouped).forEach(function (k) {
        grouped[k].sort(function (a, b) {
          if (a.custom !== b.custom) return a.custom ? -1 : 1;
          return a.display.localeCompare(b.display);
        });
      });
      DB_PRESETS_BY_TYPE = grouped;
      DB_EDITOR_AVAILABLE = true;
      if (dbBtnEl) dbBtnEl.style.display = (hasCfsBox && DB_EDITOR_AVAILABLE) ? "" : "none";
    }).catch(function () { DB_EDITOR_AVAILABLE = false; if (dbBtnEl) dbBtnEl.style.display = "none"; });
  };
  window.__k1c_reload_mat_db();

  function listPresetsForType(type) {
    const normalizedType = String(type || "").trim().toUpperCase();
    if (DB_PRESETS_BY_TYPE && DB_PRESETS_BY_TYPE[normalizedType] && DB_PRESETS_BY_TYPE[normalizedType].length) {
      return DB_PRESETS_BY_TYPE[normalizedType];
    }
    return Object.keys(MATERIAL_PRESETS).filter(function (presetKey) {
      return presetMaterialType(presetKey) === normalizedType;
    }).map(function (presetKey) {
      return MATERIAL_PRESETS[presetKey];
    });
  }

  function findPresetByTypeAndName(type, name) {
    const normalizedName = String(name || "").trim().toLowerCase();
    const list = listPresetsForType(type);
    return list.find(function (p) {
      return String(p.name || "").trim().toLowerCase() === normalizedName || String(p.display || "").trim().toLowerCase() === normalizedName;
    }) || null;
  }

  function materialStatus(stateValue, present) {
    if (!present || stateValue === 0) return "empty";
    if (stateValue === 2) return "rfid";
    if (stateValue === 1) return "manual";
    return "loaded";
  }

  function emptySlot(label) {
    return {
      slot: label,
      box_id: 1,
      material_index: SLOT_LETTERS.indexOf(label.slice(-1)),
      state: 0,
      status: "empty",
      present: false,
      selected: false,
      rfid: "",
      type: "",
      name: "",
      vendor: "",
      manufacturer: "",
      material_db_id: "",
      color: "#d7dce4",
      temp_min: null,
      temp_max: null,
      used_material_length: null,
      raw: {},
    };
  }

  function coerceTemperatureFields(material) {
    let tempMin = material.minTemp;
    let tempMax = material.maxTemp;
    if (tempMin === undefined || tempMin === null) tempMin = material.nozzleTempMin;
    if (tempMax === undefined || tempMax === null) tempMax = material.nozzleTempMax;
    if (tempMin === undefined || tempMin === null) tempMin = material.minPrintTemp;
    if (tempMax === undefined || tempMax === null) tempMax = material.maxPrintTemp;
    return [tempMin, tempMax];
  }

  function extractSlots(payload) {
    const defaults = {};
    SLOT_LETTERS.forEach(function (letter) {
      defaults["1" + letter] = emptySlot("1" + letter);
    });

    const boxsInfo = payload && payload.boxsInfo ? payload.boxsInfo : {};
    const materialBoxes = Array.isArray(boxsInfo.materialBoxs) ? boxsInfo.materialBoxs : [];
    const firstCfsBox = materialBoxes.find(function (box) {
      return box && typeof box === "object" && box.type === 0;
    });

    if (firstCfsBox && typeof firstCfsBox === "object") {
      hasCfsBox = true;
    }
    if (!firstCfsBox || typeof firstCfsBox !== "object") {
      return {
        slots: SLOT_LETTERS.map(function (letter) { return defaults["1" + letter]; }),
        humidity: null,
        temp: null,
      };
    }

    const boxId = Number.isInteger(firstCfsBox.id) ? firstCfsBox.id : 1;

    (firstCfsBox.materials || []).forEach(function (material) {
      if (!material || typeof material !== "object") return;
      const materialIndex = material.id;
      if (!Number.isInteger(materialIndex) || materialIndex < 0 || materialIndex > 3) return;
      
      const label = String(boxId) + SLOT_LETTERS[materialIndex];
      const rawState = Number(material.state || 0);
      let name = String(material.name || "").trim();
      let vendor = String(material.vendor || "").trim();
      let materialType = String(material.type || "").trim().toUpperCase();
      const rfid = String(material.rfid || "").trim();
      
      // FIX: When rawState === 1 (Manual), a spool is physically loaded!
      const hardwareDetected = rawState === 1;
      
      const rfidMissing = ["", "0", "00", "000", "0000", "00000", "000000"].indexOf(rfid) >= 0;
      const emptyManualSignature = rawState === 1 && rfidMissing && !name && !vendor &&
        ["", "-", "OTHER", "N/A", "NA", "NONE"].indexOf(materialType) >= 0;
      
      let stateValue = emptyManualSignature ? 0 : rawState;
      
      // A spool is present if a valid state exists OR hardware presence is reported
      let present = stateValue > 0 || hardwareDetected;
      
      // Applies when a spool is present without an assigned filament type (e.g. Slot 1D)
      if (hardwareDetected && (stateValue === 0 || materialType === "" || materialType === "-1" || materialType === "NONE")) {
          ensureK1cDbLoaded();
          var midChk = String(material.material_id || rfid || "").trim();
          var hit = (Array.isArray(window.__k1cCachedDbList) && /^[0-9]{5}$/.test(midChk))
            ? window.__k1cCachedDbList.find(function(it){ var b = (it && it.base) ? it.base : it; return b && String(b.id || "").trim() === midChk; })
            : null;
          if (hit) {
            var hb = hit.base || hit;
            materialType = String(hb.meterialType || hb.materialType || hb.type || "ABS").trim();
            name = String(hb.name || "").trim();
            vendor = String(hb.brand || vendor || "").trim();
            stateValue = 1;
            present = true;
          } else {
            materialType = "UNASSIGNED";
            name = "Please assign in Screen";
            stateValue = 1; // Zwingt das UI in den aktiven Status
            present = true;
          }
      }

      const color = present ? normalizeColorHex(material.color) : "";
      const temps = coerceTemperatureFields(material);
      
      defaults[label] = {
        slot: label,
        box_id: boxId,
        material_index: materialIndex,
        state: stateValue,
        status: materialStatus(stateValue, present),
        present: present,
        selected: Number(material.selected || 0) === 1,
        rfid: rfid,
        type: materialType,
        name: name,
        vendor: vendor,
        manufacturer: String(material.vendor || "").trim(),
        material_db_id: inferMaterialDbId(materialType, vendor, name),
        color: color || "#d7dce4",
        temp_min: normalizeTemperatureValue(temps),
        temp_max: normalizeTemperatureValue(temps),
        used_material_length: normalizeTemperatureValue(material.usedMaterialLength),
        raw: material,
      };
    });

    const holderBox = materialBoxes.find(function (box) {
      return box && typeof box === "object" && box.type === 1;
    });
    const rawHolderMat = (holderBox && Array.isArray(holderBox.materials) && holderBox.materials[0]) ? holderBox.materials[0] : {};
    const holderMat = rawHolderMat;
    if (holderBox && Array.isArray(holderBox.materials) && holderBox.materials[0] && (!holderMat.type || String(holderMat.type).trim() === "" || String(holderMat.type).trim().toUpperCase() === "NONE")) {
      try { window.localStorage.removeItem("k1c_cfs_holder_cache"); } catch (e) {}
    }
    if (holderMat && holderMat.type && String(holderMat.type).trim() !== "" && String(holderMat.type).trim().toUpperCase() !== "NONE") {
      try {
        window.localStorage.setItem("k1c_cfs_holder_cache", JSON.stringify({
          type: String(holderMat.type || "").trim().toUpperCase(),
          name: String(holderMat.name || "").trim(),
          vendor: String(holderMat.vendor || "").trim(),
          color: normalizeColorHex(holderMat.color),
          rfid: String(holderMat.rfid || "").trim(),
          auto_rfid: true
        }));
      } catch (e) {}
    }
    let cachedHolder = null;
    try { cachedHolder = JSON.parse(window.localStorage.getItem("k1c_cfs_holder_cache") || "null"); } catch (e) {}
    let hTypeRaw = String(holderMat.type || (cachedHolder && cachedHolder.type) || "").trim().toUpperCase();
    let hNameRaw = String(holderMat.name || (cachedHolder && cachedHolder.name) || "").trim();
    const hVendorRaw = String(holderMat.vendor || (cachedHolder && cachedHolder.vendor) || "").trim();
    if (hTypeRaw && hTypeRaw !== "NONE" && hTypeRaw !== "-1") {
      if (!hNameRaw && /\s|\+/.test(hTypeRaw)) {
        hNameRaw = String(holderMat.type || (cachedHolder && cachedHolder.type) || "").trim();
      }
      const mBase = hTypeRaw.match(/\b(PLA-CF|PETG-CF|PA-CF|PA6-CF|ABS-CF|ASA-CF|PET-CF|PPS-CF|PLA-SILK|PLA|PETG|ABS|ASA|TPU|PA|PC|PET|HIPS|PP|PVA|BVOH|PPS)\b/);
      if (mBase) hTypeRaw = mBase[1];
    }
    const hHasMat = hTypeRaw !== "" && hTypeRaw !== "NONE" && hTypeRaw !== "-1";
    const hColor = hHasMat ? normalizeColorHex(holderMat.color || (cachedHolder && cachedHolder.color)) : "";
    const hTemps = coerceTemperatureFields(holderMat);
    const hStaged = !!(cachedHolder && Number(cachedHolder.spool_id) !== 0 && hHasMat);
    const hPresent = lllSensorInstalled ? (lllFilamentDetected || hStaged) : (nexuspPaused && !anyCfsSelected && (extFilamentDetected || hStaged));
    const anyCfsSelected = SLOT_LETTERS.some(function (l) {
      const d = defaults[String(boxId) + l] || defaults["1" + l];
      return d && d.selected;
    });
    const hLoaded = lllSensorInstalled
      ? !!(lllFilamentDetected && extFilamentDetected && !anyCfsSelected && !activeLoadedCfsSlot)
      : !!(nexuspPaused && !anyCfsSelected && !activeLoadedCfsSlot && extFilamentDetected);
    const holderSlot = {
      slot: "EXT",
      display_label: "Spool Holder",
      is_holder: true,
      box_id: holderBox && Number.isInteger(holderBox.id) ? holderBox.id : 0,
      material_index: 0,
      state: hPresent ? 1 : 0,
      status: hPresent ? (hHasMat ? "Ready" : "Loaded") : "Empty",
      present: hPresent,
      selected: hLoaded || Number(holderMat.selected || 0) === 1,
      rfid: String(holderMat.rfid || ""),
      type: hPresent ? (hHasMat ? hTypeRaw : "External") : "Empty",
      name: hHasMat ? hNameRaw : "",
      vendor: hVendorRaw,
      manufacturer: hVendorRaw,
      material_db_id: hHasMat ? inferMaterialDbId(hTypeRaw, hVendorRaw, hNameRaw) : "",
      color: (hPresent && hColor) ? hColor : "#64748b",
      temp_min: normalizeTemperatureValue(hTemps),
      temp_max: normalizeTemperatureValue(hTemps),
      used_material_length: 0,
      raw: holderMat,
    };

    return {
      slots: [holderSlot].concat(SLOT_LETTERS.map(function (letter) {
        return defaults[String(boxId) + letter] || defaults["1" + letter];
      })),
      humidity: firstCfsBox.humidity,
      temp: firstCfsBox.temp,
    };
  }


  function sendJson(payload) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(payload));
    return true;
  }

  async function runKlipperCommand(script) {
    const response = await fetch("/printer/gcode/script", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ script: String(script || "").trim() }),
      credentials: "same-origin",
    });
    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }
    return response.json().catch(function () { return null; });
  }

  async function queryKlipperObject(query) {
    const response = await fetch("/printer/objects/query?" + String(query || ""), {
      method: "GET",
      credentials: "same-origin",
    });
    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }
    return response.json();
  }

  function requestBoxsInfo() {
    return sendJson({ method: "get", params: { boxsInfo: 1 } });
  }

  // Spool Holder material saved in the panel, until the printer reports it.
  // With the FLY-LLL Plus in external spool mode nexusp is stopped and the
  // update may not be applied: it is sent again until boxsInfo matches.
  const HOLDER_SYNC_KEY = "k1c_cfs_holder_sync";
  let holderSyncLastTry = 0;

  function sendHolderMaterial(modifyMaterial, savedAt) {
    try {
      window.localStorage.setItem(HOLDER_SYNC_KEY, JSON.stringify({ savedAt: savedAt || Date.now(), material: modifyMaterial }));
    } catch (e) {}
    holderSyncLastTry = Date.now();
    return sendJson({ method: "set", params: { modifyMaterial: modifyMaterial } });
  }

  function syncHolderIfPending(info) {
    let entry = null;
    try { entry = JSON.parse(window.localStorage.getItem(HOLDER_SYNC_KEY) || "null"); } catch (e) {}
    const pending = entry && entry.material;
    if (!pending) return;
    if (Date.now() - Number(entry.savedAt || 0) > 24 * 3600 * 1000) {   // give up after a day
      try { window.localStorage.removeItem(HOLDER_SYNC_KEY); } catch (e) {}
      return;
    }
    const boxes = info && Array.isArray(info.materialBoxs) ? info.materialBoxs : [];
    const hBox = boxes.find(function (b) { return b && b.type === 1; });
    const hMat = hBox && Array.isArray(hBox.materials) ? hBox.materials[0] : null;
    if (!hMat) return;
    const colorKey = function (c) { return String(c || "").replace(/^#0?/, "").toLowerCase().slice(-6); };
    const same = String(hMat.type || "").trim().toUpperCase() === String(pending.type || "").trim().toUpperCase()
      && colorKey(hMat.color) === colorKey(pending.color);
    if (same) {
      try { window.localStorage.removeItem(HOLDER_SYNC_KEY); } catch (e) {}
      return;
    }
    if (Date.now() - holderSyncLastTry < 15000) return;
    if (sendHolderMaterial(pending, entry.savedAt)) window.setTimeout(requestBoxsInfo, 500);
  }

  function connectWs() {
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
    try {
      ws = new WebSocket(WS_URL);
    } catch (error) {
      latestConnected = false;
      render(latestSlots, latestConnected);
      return;
    }

    ws.onopen = function () {
      latestConnected = !!(ws && ws.readyState === WebSocket.OPEN);
      sendJson({ ModeCode: "heart_beat" });
      requestBoxsInfo();
      render(latestSlots, latestConnected);
    };

    ws.onmessage = function (event) {
      const message = event.data;
      let parsed = null;
      try {
        parsed = JSON.parse(message);
      } catch (error) {
        parsed = null;
      }

      if (typeof message === "string" && message.indexOf("heart_beat") >= 0) {
        if (ws && ws.readyState === WebSocket.OPEN) ws.send("ok");
        return;
      }
      if (message === "ok") return;

      if (parsed && typeof parsed === "object") {
        if (Object.prototype.hasOwnProperty.call(parsed, "feedState")) {
          previousFeedState = latestFeedState;
          latestFeedState = parsed.feedState;
          latestFeedStateAt = Date.now();
          if (!pendingAction && previousFeedState !== latestFeedState) {
            startExternalActionFromFeedState(latestFeedState);
          }
        }
        if (Object.prototype.hasOwnProperty.call(parsed, "boxsInfo")) { window.__lastBoxsInfo = parsed.boxsInfo;
          const extracted = extractSlots(parsed);
          latestHumidity = extracted.humidity;
          latestTemp = extracted.temp;
          latestSlots = extracted.slots;
          latestConnected = true;
          render(latestSlots, latestConnected);
          syncHolderIfPending(parsed.boxsInfo);
        }
      }
    };


    ws.onerror = function () {
      latestConnected = false;
      render(latestSlots, latestConnected);
    };

    ws.onclose = function () {
      latestConnected = false;
      render(latestSlots, latestConnected);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      reconnectTimer = window.setTimeout(function () {
        reconnectTimer = null;
        connectWs();
      }, RETRY_MS);
    };
  }

  function createField(labelText, inputEl) {
    const wrap = document.createElement("div");
    wrap.className = "k1c-cfs-field";
    const label = document.createElement("label");
    label.textContent = labelText;
    wrap.appendChild(label);
    wrap.appendChild(inputEl);
    return wrap;
  }

  function isDashboardRoute() {
    const path = String(window.location.pathname || "").replace(/\/+$/, "");
    const hash = String(window.location.hash || "").replace(/\?.*$/, "").replace(/\/+$/, "");
    return (!path || path === "/") && (!hash || hash === "#" || hash === "#/" || hash === "#!");
  }

  function detectFrontend() {
    if (document.querySelector(".collapsable-card")) return "fluidd";
    return "mainsail";
  }

  function unmountPanel() {
    const card = document.getElementById(CARD_ID);
    if (card) card.remove();
    const floatWrap = document.getElementById(FLOAT_ID);
    if (floatWrap) floatWrap.remove();
    closeModal();
  }

  function updateStatus() {}

  function updateHumidity(humidity, temp) {
    if (!humidityLabelEl) return;
    if (humidity === null || humidity === undefined || humidity === "") return;
    const humidityValue = Math.round(Number(humidity));
    if (temp === null || temp === undefined || temp === "") return;
    const tempValue = Math.round(Number(temp));
    humidityLabelEl.textContent = humidityValue + "%";
    if (tempLabelEl) {
      tempLabelEl.textContent = tempValue + "C";
    }
    if (humidityLabelEl.parentElement) {
      humidityLabelEl.parentElement.title = "Humidity " + humidityValue + "%";
    }
    if (tempLabelEl && tempLabelEl.parentElement) {
      tempLabelEl.parentElement.title = "Temp " + tempValue + "C";
    }
  }

  function startExternalActionFromFeedState(feedState) {
    if (pendingAction) return;
    if (typeof feedState !== "number" || feedState <= 0) return;

    const currentLoadedSlot = latestSlots.find(function (slot) { return slot.selected; });
    const previousSelectedSlot = currentLoadedSlot ? currentLoadedSlot.slot : "";

    if (feedState >= 111 && feedState <= 113) {
      pendingAction = {
        type: "retract",
        kind: "retract",
        targetSlot: "",
        previousSelectedSlot: previousSelectedSlot,
        startedAt: Date.now(),
        source: "machine",
      };
      actionSlot = previousSelectedSlot || "__machine__";
      render(latestSlots, latestConnected);
      return;
    }

    if (feedState >= 1 && feedState <= 3) {
      pendingAction = {
        type: "feed",
        kind: "holder_machine",
        targetSlot: "EXT",
        previousSelectedSlot: previousSelectedSlot || "EXT",
        startedAt: Date.now(),
        source: "machine",
      };
      actionSlot = "EXT";
      render(latestSlots, latestConnected);
      return;
    }

    if (feedState >= 102 && feedState <= 107) {
      pendingAction = {
        type: "feed",
        kind: previousSelectedSlot ? "switch" : "feed",
        targetSlot: "",
        previousSelectedSlot: previousSelectedSlot,
        startedAt: Date.now(),
        source: "machine",
      };
      actionSlot = "__machine__";
      render(latestSlots, latestConnected);
    }
  }

  function closeModal() {
    const modal = document.getElementById(MODAL_ID);
    if (modal) modal.remove();
  }

  async function runSlotAction(slot, action, buttonEl) {
    if (!slot || !action || actionSlot) return;
    if (slot.is_holder) {
      actionSlot = slot.slot;
      if (buttonEl) buttonEl.disabled = true;
      render(latestSlots, latestConnected);
      try {
        const matKey = String(slot.type || "").trim().toUpperCase();
        const preset = findPresetByTypeAndName(slot.type, slot.name) || MATERIAL_PRESETS[matKey] || null;
        let purgeTemp = 0;
        try {
          const pData = await queryKlipperObject("cfs_material_db=purge_temps");
          const pTemps = (pData && pData.result && pData.result.status && pData.result.status.cfs_material_db && pData.result.status.cfs_material_db.purge_temps) || {};
          purgeTemp = Number(pTemps[matKey] || pTemps[String(slot.type || "").trim()] || 0) || 0;
        } catch (e) {}
        const targetTemp = purgeTemp || Number(slot.temp_max || slot.temp_min || (preset && preset.temp_max) || 240) || 240;
        if (action === "feed") {
          try {
            const st0 = await queryKlipperObject("filament_switch_sensor%20filament_sensor");
            const ext0 = st0 && st0.result && st0.result.status && st0.result.status["filament_switch_sensor filament_sensor"] && st0.result.status["filament_switch_sensor filament_sensor"].filament_detected;
            if (!ext0) {
              pendingAction = {
                type: "feed",
                kind: "lll_push",
                source: "holder",
                targetSlot: slot.slot,
                previousSelectedSlot: slot.slot,
                startedAt: Date.now(),
              };
              actionSlot = slot.slot;
              render(latestSlots, latestConnected);
              await runKlipperCommand('SET_FILAMENT_SENSOR SENSOR=filament_sensor ENABLE=1\nRESPOND MSG="Spool Holder: Pushing filament from FLY-LLL Plus to extruder..."\nRUN_SHELL_COMMAND CMD=lll_push_cmd');
              const fStart = Date.now();
              while (Date.now() - fStart < 25000) {
                await new Promise(r => setTimeout(r, 400));
                const st1 = await queryKlipperObject("filament_switch_sensor%20filament_sensor");
                const ext1 = st1 && st1.result && st1.result.status && st1.result.status["filament_switch_sensor filament_sensor"] && st1.result.status["filament_switch_sensor filament_sensor"].filament_detected;
                if (ext1) break;
              }
            }
          } catch (e) {}
          pendingAction = {
            type: "feed",
            kind: "feed",
            source: "holder",
            targetSlot: slot.slot,
            previousSelectedSlot: slot.slot,
            startedAt: Date.now(),
          };
          actionSlot = slot.slot;
          render(latestSlots, latestConnected);
          const gcode = [
            "RESPOND MSG=\"Spool Holder: Heating nozzle to " + targetTemp + "C & extruding 85mm...\"",
            "M109 S" + targetTemp,
            "M83",
            "G1 E85 F240",
            "M400",
            "G92 E0",
            "RESPOND MSG=\"Spool Holder: Feed / purge complete.\""
          ].join("\n");
          await runKlipperCommand(gcode);
        } else if (action === "retract") {
          const stRet0 = await queryKlipperObject("filament_switch_sensor%20filament_sensor&filament_switch_sensor%20lll_plus_sensor");
          const extRet0 = !!(stRet0 && stRet0.result && stRet0.result.status && stRet0.result.status["filament_switch_sensor filament_sensor"] && stRet0.result.status["filament_switch_sensor filament_sensor"].filament_detected);
          const lllRet0 = !!(stRet0 && stRet0.result && stRet0.result.status && stRet0.result.status["filament_switch_sensor lll_plus_sensor"] && stRet0.result.status["filament_switch_sensor lll_plus_sensor"].filament_detected);
          if (!extRet0 && !lllRet0) {
            await runKlipperCommand('RESPOND MSG="Spool Holder: Ejecting parked filament from FLY-LLL Plus..."');
            await fetch(location.protocol + "//" + location.hostname + ":8088/api/lll_cmd?cmd=retract", { method: "POST" }).catch(function () {});
            return;
          }
          pendingAction = {
            type: "retract",
            kind: "retract",
            source: "holder",
            targetSlot: slot.slot,
            previousSelectedSlot: slot.slot,
            startedAt: Date.now(),
          };
          actionSlot = slot.slot;
          render(latestSlots, latestConnected);
          const gcode = [
            "RESPOND MSG=\"Spool Holder: Heating nozzle to " + targetTemp + "C & retracting from extruder...\"",
            "M109 S" + targetTemp,
            "M83",
            "G1 E5 F200",
            "G1 E-85 F600",
            "M400",
            "G92 E0",
            "M104 S0",
            "M400",
            "RESPOND MSG=\"Spool Holder: Retracted from extruder!\""
          ].join("\n");
          await runKlipperCommand(gcode);
          // Warten, bis Klipper (M109 + G1 E-85 + M400) wirklich fertig ist (max. 180s)
          const waitStart = Date.now();
          await new Promise(r => setTimeout(r, 1500));
          while (Date.now() - waitStart < 180000) {
            try {
              const st = await queryKlipperObject("idle_timeout&filament_switch_sensor%20filament_sensor");
              const idle = st && st.result && st.result.status && st.result.status.idle_timeout && st.result.status.idle_timeout.state;
              const filDet = st && st.result && st.result.status && st.result.status["filament_switch_sensor filament_sensor"] && st.result.status["filament_switch_sensor filament_sensor"].filament_detected;
              if (idle !== "Printing" && filDet === false) break;
              if (idle === "Ready" || idle === "Idle") break;
            } catch (e) {}
            await new Promise(r => setTimeout(r, 600));
          }
          // Erst jetzt den FLY-LLL Plus bis hinter [SW2-LLL-OUT / PD7] zurückziehen und in der Kachel anzeigen
          pendingAction = {
            type: "retract",
            kind: "lll_retract",
            source: "holder",
            targetSlot: slot.slot,
            previousSelectedSlot: slot.slot,
            startedAt: Date.now(),
          };
          actionSlot = slot.slot;
          render(latestSlots, latestConnected);
          await runKlipperCommand('RESPOND MSG="Spool Holder: Retracting filament behind [SW2-LLL-OUT / PD7]..."\nRUN_SHELL_COMMAND CMD=lll_clear_outlet_cmd');
          const rStart = Date.now();
          while (Date.now() - rStart < 25000) {
            await new Promise(r => setTimeout(r, 400));
            try {
              const stR = await queryKlipperObject("filament_switch_sensor%20lll_plus_sensor");
              const lllR = stR && stR.result && stR.result.status && stR.result.status["filament_switch_sensor lll_plus_sensor"] && stR.result.status["filament_switch_sensor lll_plus_sensor"].filament_detected;
              if (lllR === false) break;
            } catch (e) {}
          }
        }
      } catch (error) {
        window.alert("Spool Holder " + action + " failed: " + (error.message || String(error)));
      } finally {
        selectedSlot = slot.slot;
        cfsIsMoving = false;
        pendingAction = null;
        actionSlot = "";
        latestFeedState = 0;
        latestFeedStateAt = Date.now();
        render(latestSlots, latestConnected);
      }
      return;
    }
    const currentSelectedSlot = latestSlots.find(function (item) { return item.selected; });
    const previousSelectedSlot = currentSelectedSlot ? currentSelectedSlot.slot : "";
    const actionKind = action === "retract"
      ? "retract"
      : (previousSelectedSlot && previousSelectedSlot !== slot.slot ? "switch" : "feed");
    pendingAction = {
      type: action,
      kind: actionKind,
      targetSlot: slot.slot,
      previousSelectedSlot: previousSelectedSlot,
      startedAt: Date.now(),
    };
    actionSlot = slot.slot;
    if (buttonEl) buttonEl.disabled = true;
    try {
      const payload = {
        method: "set",
        params: {
          feedInOrOut: {
            boxId: typeof slot.box_id === "number" ? slot.box_id : 1,
            materialId: slot.material_index,
            isFeed: action === "feed" ? 1 : 0,
          },
        },
      };
      var slotType = String((slot && slot.type) || "").trim().toUpperCase();
      if (!slot.is_holder && slotType && !isMaterialAllowedForSlot(slotType, false)) {
        window.alert(slotType + " ist in den Material-Editor-Settings nicht für das CFS-C freigegeben (nur externer Spulenhalter).");
        return;
      }
      if (slot.is_holder) {
        try {
          window.localStorage.setItem("k1c_cfs_holder_cache", JSON.stringify({
            type: slotType, vendor: String((slot && slot.vendor) || "").trim(),
            name: String((slot && slot.name) || "").trim(), color: String((slot && slot.color) || "").trim()
          }));
        } catch (e) {}
      }
      if (!sendJson(payload)) {
        if (slot.is_holder) { closeModal(); return; }
        throw new Error("WebSocket not connected");
      }
      window.setTimeout(requestBoxsInfo, 300);
    } catch (error) {
      window.alert("Failed to run " + action + " on " + slot.slot + ": " + (error.message || String(error)));
      actionSlot = "";
      pendingAction = null;
    } finally {
      render(latestSlots, latestConnected);
    }
  }

  async function saveSlot(slot, draft, saveButton) {
    if (savingSlot) return;
    savingSlot = slot.slot;
    saveButton.disabled = true;
    saveButton.textContent = window.__k1cI18n ? __k1cI18n.t("saving") : "Saving";
    try {
      const normalizedType = String(draft.type || "").trim().toUpperCase();
      // Spool Holder: always saved locally (the panel shows this copy, and nexusp
      // is stopped in FLY-LLL Plus external spool mode); also sent to nexusp
      // when it is running, so the printer screen shows the same material.
      if (slot.is_holder) {
        try {
          window.localStorage.setItem("k1c_cfs_holder_cache", JSON.stringify({
            manual: true, spool_id: 0,
            type: normalizedType,
            vendor: String(draft.vendor || "").trim(),
            name: String(draft.name || "").trim(),
            color: String(draft.color || "").trim()
          }));
        } catch (e) {}
        try {
          const hVendor = String(draft.vendor || "").trim().toLowerCase();
          const hPreset = listPresetsForType(normalizedType).find(function (p) {
            return String(p.name || "").trim().toLowerCase() === String(draft.name || "").trim().toLowerCase() &&
                   (!hVendor || String(p.vendor || "").trim().toLowerCase() === hVendor);
          }) || findPresetByTypeAndName(normalizedType, draft.name) || MATERIAL_PRESETS[normalizedType] || null;
          // Kept until the printer reports it (see syncHolderIfPending).
          const hSent = sendHolderMaterial({
            boxId: typeof slot.box_id === "number" ? slot.box_id : 0,
            id: 0,
            rfid: hPreset && hPreset.rfid ? hPreset.rfid : String((slot.raw && slot.raw.rfid) || ""),
            type: normalizedType,
            vendor: String(draft.vendor || "").trim(),
            name: String(draft.name || "").trim(),
            color: printerColorValue(String(draft.color || "").trim()),
            minTemp: normalizeTemperatureValue(hPreset ? hPreset.temp_min : draft.temp_min),
            maxTemp: normalizeTemperatureValue(hPreset ? hPreset.temp_max : draft.temp_max),
            pressure: hPreset && hPreset.pressure ? hPreset.pressure : String((slot.raw && slot.raw.pressure) || ""),
          });
          if (hSent) window.setTimeout(requestBoxsInfo, 350);
        } catch (e) {}
        closeModal();
        render(latestSlots.filter(function (x) { return !x.is_holder; }), latestConnected);
        return;
      }
            const normalizedVendor = String(draft.vendor || "").trim().toLowerCase();
      const preset = listPresetsForType(normalizedType).find(function (p) {
        return String(p.name || "").trim().toLowerCase() === String(draft.name || "").trim().toLowerCase() &&
               (!normalizedVendor || String(p.vendor || "").trim().toLowerCase() === normalizedVendor);
      }) || findPresetByTypeAndName(normalizedType, draft.name) || MATERIAL_PRESETS[normalizedType] || null;
      const resolvedMinTemp = preset ? preset.temp_min : draft.temp_min;
      const resolvedMaxTemp = preset ? preset.temp_max : draft.temp_max;
      const resolvedRfid = preset && preset.rfid ? preset.rfid : String((slot.raw && slot.raw.rfid) || slot.rfid || "");
      const resolvedPressure = preset && preset.pressure ? preset.pressure : String((slot.raw && slot.raw.pressure) || "");
      const payload = {
        method: "set",
        params: {
          modifyMaterial: {
            boxId: typeof slot.box_id === "number" ? slot.box_id : 1,
            id: slot.material_index,
            rfid: resolvedRfid,
            type: normalizedType,
            vendor: String(draft.vendor || "").trim(),
            name: String(draft.name || "").trim(),
            color: printerColorValue(String(draft.color || "").trim()),
            minTemp: normalizeTemperatureValue(resolvedMinTemp),
            maxTemp: normalizeTemperatureValue(resolvedMaxTemp),
            pressure: resolvedPressure,
          },
        },
      };
      if (!sendJson(payload)) throw new Error("WebSocket not connected");
      closeModal();
      window.setTimeout(requestBoxsInfo, 350);
    } catch (error) {
      window.alert("Failed to save " + slot.slot + ": " + (error.message || String(error)));
    } finally {
      savingSlot = "";
      saveButton.disabled = false;
      saveButton.textContent = window.__k1cI18n ? __k1cI18n.t("save") : "Save";
    }
  }

  async function openMaterialConfigModal() {
    closeModal();

    const modal = document.createElement("div");
    modal.id = MODAL_ID;

    const card = document.createElement("div");
    card.className = "k1c-cfs-modal-card";
    const body = document.createElement("div");
    body.className = "k1c-cfs-modal-body";

    const head = document.createElement("div");
    head.className = "k1c-cfs-modal-head";
    const title = document.createElement("div");
    title.className = "k1c-cfs-modal-title";
    title.textContent = window.__k1cI18n ? __k1cI18n.t("purge_config") : "Purge Config";
    head.appendChild(title);
    card.appendChild(head);

    function tempInput(value) {
      const input = document.createElement("input");
      input.type = "number";
      input.min = "0";
      input.step = "1";
      input.value = value == null ? "" : String(value);
      return input;
    }

    const purgeMaterials = [
      { type: "PLA", id: "00001", commandKey: "PLA", statusKey: "pla", def: 220 },
      { type: "PLA-Silk", id: "00002", commandKey: "PLA_SILK", statusKey: "pla_silk", def: 220 },
      { type: "PETG", id: "00003", commandKey: "PETG", statusKey: "petg", def: 245 },
      { type: "ABS", id: "00004", commandKey: "ABS", statusKey: "abs", def: 260 },
      { type: "TPU", id: "00005", commandKey: "TPU", statusKey: "tpu", def: 225 },
      { type: "PLA-CF", id: "00006", commandKey: "PLA_CF", statusKey: "pla_cf", def: 225 },
      { type: "ASA", id: "00007", commandKey: "ASA", statusKey: "asa", def: 260 },
      { type: "PA", id: "00008", commandKey: "PA", statusKey: "pa", def: 260 },
      { type: "PA-CF", id: "00009", commandKey: "PA_CF", statusKey: "pa_cf", def: 280 },
      { type: "BVOH", id: "00010", commandKey: "BVOH", statusKey: "bvoh", def: 215 },
      { type: "PVA", id: "00011", commandKey: "PVA", statusKey: "pva", def: 215 },
      { type: "HIPS", id: "00012", commandKey: "HIPS", statusKey: "hips", def: 240 },
      { type: "PET-CF", id: "00013", commandKey: "PET_CF", statusKey: "pet_cf", def: 290 },
      { type: "PETG-CF", id: "00014", commandKey: "PETG_CF", statusKey: "petg_cf", def: 255 },
      { type: "PA6-CF", id: "00015", commandKey: "PA6_CF", statusKey: "pa6_cf", def: 290 },
      { type: "PAHT-CF", id: "00016", commandKey: "PAHT_CF", statusKey: "paht_cf", def: 300 },
      { type: "PPS", id: "00017", commandKey: "PPS", statusKey: "pps", def: 320 },
      { type: "PPS-CF", id: "00018", commandKey: "PPS_CF", statusKey: "pps_cf", def: 320 },
      { type: "PP", id: "00019", commandKey: "PP", statusKey: "pp", def: 240 },
      { type: "PET", id: "00020", commandKey: "PET", statusKey: "pet", def: 255 },
      { type: "PC", id: "00021", commandKey: "PC", statusKey: "pc", def: 270 },
    ];

    const grid = document.createElement("div");
    grid.className = "k1c-cfs-edit-grid";
    const purgeInputs = {};

    purgeMaterials.forEach(function (entry) {
      const input = tempInput("");
      purgeInputs[entry.type] = input;
      grid.appendChild(createField(entry.type, input));
    });

    body.appendChild(grid);
    card.appendChild(body);

    const actions = document.createElement("div");
    actions.className = "k1c-cfs-modal-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "k1c-cfs-cancel-btn";
    cancel.textContent = window.__k1cI18n ? __k1cI18n.t("cancel") : "Cancel";
    cancel.onclick = closeModal;

    const save = document.createElement("button");
    save.type = "button";
    save.className = "k1c-cfs-save-btn";
    save.textContent = window.__k1cI18n ? __k1cI18n.t("save") : "Save";
    save.onclick = async function () {
      save.disabled = true;
      save.textContent = window.__k1cI18n ? __k1cI18n.t("saving") : "Saving";
      try {
        var commandParts = ["CFS_SET_MATERIAL_DB_TEMPS"];
        for (var i = 0; i < purgeMaterials.length; i += 1) {
          var entry = purgeMaterials[i];
          var value = String((purgeInputs[entry.type] && purgeInputs[entry.type].value) || "").trim();
          if (!value) continue;
          commandParts.push(entry.commandKey + "=" + value);
        }
        if (commandParts.length === 1) throw new Error("No values to save");
        await runKlipperCommand(commandParts.join(" "));
        closeModal();
      } catch (error) {
        window.alert("Failed to save material config: " + (error.message || String(error)));
      } finally {
        save.disabled = false;
        save.textContent = window.__k1cI18n ? __k1cI18n.t("save") : "Save";
      }
    };

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "k1c-cfs-cancel-btn";
    resetBtn.textContent = "Load Defaults";
    resetBtn.onclick = function () {
      purgeMaterials.forEach(function (entry) { if (purgeInputs[entry.type]) purgeInputs[entry.type].value = String(entry.def); });
    };
    actions.appendChild(resetBtn);
    if (rfidReadOnly) {
      colorInput.disabled = true;
      colorOverlay.style.display = "none";
      select.disabled = true;
      vendorSelect.disabled = true;
      nameSelect.disabled = true;
      save.style.display = "none";
    }
    actions.appendChild(cancel);
    if (!rfidReadOnly) actions.appendChild(save);
    card.appendChild(actions);

    modal.appendChild(card);
    modal.addEventListener("click", function (event) {
      if (event.target === modal) closeModal();
    });
    document.body.appendChild(modal);

    try {
      const data = await queryKlipperObject("cfs_material_db=purge_temps");
      const status = data && data.result && data.result.status && data.result.status.cfs_material_db;
      const temps = status && status.purge_temps ? status.purge_temps : {};
      purgeMaterials.forEach(function (entry) {
        var input = purgeInputs[entry.type];
        if (!input) return;
        var v = temps[entry.statusKey]; input.value = (v == null || v === "" || Number(v) <= 0) ? String(entry.def) : String(v);
      });
    } catch (error) {
      closeModal();
      window.alert("Failed to load material config: " + (error.message || String(error)));
    }
  }

  function openMaterialDbModal() {
    closeModal();
    const modal = document.createElement("div");
    modal.id = MODAL_ID;
    const card = document.createElement("div");
    card.className = "k1c-cfs-modal-card";
    card.style.width = "min(1280px, 95vw)";
    card.style.maxWidth = "95vw";
    card.style.height = "88vh";
    card.style.display = "flex";
    card.style.flexDirection = "column";
    const head = document.createElement("div");
    head.className = "k1c-cfs-modal-head";
    const title = document.createElement("div");
    title.className = "k1c-cfs-modal-title";
    title.textContent = "Material Database Editor";
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "k1c-cfs-cancel-btn";
    closeBtn.textContent = window.__k1cI18n ? __k1cI18n.t("close") : "Close";
    const onDone = function () {
      closeModal();
      if (typeof window.__k1c_reload_mat_db === "function") window.__k1c_reload_mat_db();
    };
    closeBtn.onclick = onDone;
    head.appendChild(title);
    head.appendChild(closeBtn);
    card.appendChild(head);
    const frame = document.createElement("iframe");
    frame.src = "http://" + window.location.hostname + ":8088/";
    frame.style.width = "100%";
    frame.style.flex = "1";
    frame.style.border = "none";
    frame.style.background = "#121212";
    card.appendChild(frame);
    modal.appendChild(card);
    modal.addEventListener("click", function (event) {
      if (event.target === modal) onDone();
    });
    document.body.appendChild(modal);
  }

  let latestBoxInfoList = [];
  window.__k1cSmSlots = window.__k1cSmSlots || [];
  // color_box/box_info entry (Moonraker database) for a CFS slot, or null.
  function boxInfoForSlot(slot) {
    var idx = (slot.material_index != null && slot.material_index !== "" && !isNaN(Number(slot.material_index)) && Number(slot.material_index) >= 0) ? Number(slot.material_index) : -1;
    if (idx < 0 || idx >= latestBoxInfoList.length) {
      var sm = String(slot.slot || slot.id || "").match(/([A-D])$/i);
      if (sm) idx = "ABCD".indexOf(sm[1].toUpperCase());
    }
    return (Array.isArray(latestBoxInfoList) && idx >= 0 && idx < latestBoxInfoList.length) ? latestBoxInfoList[idx] : null;
  }

  // A real RFID spool: not editable or RFID vendor set, and a length read from the tag.
  function boxInfoHasRfid(bi) {
    return !!bi && (Number(bi.editable) === 0 || !!String(bi.vender || "").trim()) && Number(bi.total_len || 0) > 0;
  }

  function computeSlotRemaining(slot) {
    if (!slot || !slot.present) return null;
    var bi = boxInfoForSlot(slot);
    if (boxInfoHasRfid(bi)) {
      var raw = slot.raw || {};
      var totalLen = Number(bi.total_len || raw.total_len || raw.totalMaterialLength || 0);
      var usedLen = Number(slot.used_material_length || raw.usedMaterialLength || 0);
      var pct = bi.percent != null ? Number(bi.percent) : (raw.percent != null ? Number(raw.percent) : null);
      if (totalLen > 0 && usedLen > 0) {
        pct = Math.max(0, Math.min(100, Math.round(((totalLen - usedLen) / totalLen) * 100)));
      }
      if (pct != null && !isNaN(pct) && pct > 0) {
        pct = Math.max(0, Math.min(100, Math.round(pct)));
        var totalMeters = totalLen > 5000 ? (totalLen / 1000.0) : totalLen;
        var estTotalGrams = Math.round(totalMeters * 2.98);
        var grams = estTotalGrams > 0 ? Math.max(0, Math.round(estTotalGrams * (pct / 100.0))) : null;
        var remMeters = totalMeters > 0 ? Math.round(totalMeters * (pct / 100.0)) : null;
        return { pct: pct, grams: grams, meters: remMeters, totalMeters: Math.round(totalMeters), hasRfid: true, source: "RFID" };
      }
    }

    // Fallback: Füllstand aus Spoolman-Zuordnung (auto oder manuell) anzeigen
    var slotCode = String(slot.slot || "").toUpperCase();
    var smSlot = (window.__k1cSmSlots || []).find(function (x) { return String(x.slot || "").toUpperCase() === slotCode; });
    if (smSlot && smSlot.remaining_weight != null && !isNaN(Number(smSlot.remaining_weight))) {
      var remG = Math.max(0, Math.round(Number(smSlot.remaining_weight)));
      var initG = Number(smSlot.initial_weight || 1000);
      if (initG <= 0) initG = 1000;
      var smPct = Math.max(0, Math.min(100, Math.round((remG / initG) * 100)));
      return { pct: smPct, grams: remG, meters: null, totalMeters: null, hasRfid: false, source: "SM" };
    }
    if (slot && slot.is_holder && Number(slot.remaining_weight) > 0) {
      var hRemG = Math.max(0, Math.round(Number(slot.remaining_weight)));
      var hPct = Math.max(0, Math.min(100, Math.round((hRemG / 1000) * 100)));
      var hSrc = (Number(slot.spool_id) > 0) ? ("SM #" + Number(slot.spool_id)) : "RFID";
      return { pct: hPct, grams: hRemG, meters: null, totalMeters: null, hasRfid: true, source: hSrc };
    }
    return null;
  }


  function isHexTagStr(s) {
    return /^[0-9A-Fa-f]{16,}$/.test(String(s || "").trim());
  }

  function ensureK1cDbLoaded() {
    if (window.__k1cDbLoading || Array.isArray(window.__k1cCachedDbList)) return;
    window.__k1cDbLoading = true;
    var base = window.location.protocol + "//" + window.location.hostname;
    fetch(base + ":8088/api/materials", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .catch(function () { return fetch(base + ":8089/api/materials", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }); })
      .then(function (d) {
        var lst = (d && Array.isArray(d.items)) ? d.items : [];
        if (lst.length) {
          window.__k1cCachedDbList = lst;
          if (typeof render === "function" && Array.isArray(latestSlots)) render(latestSlots, latestConnected);
        }
      }).catch(function () { window.__k1cDbLoading = false; });
  }

  function resolveSlotBrandAndName(slot) {
    if (!slot || !slot.present) return "";
    ensureK1cDbLoaded();
    var raw = slot.raw || {};
    var bi = boxInfoForSlot(slot) || {};
    var candIds = [slot.material_id, bi.material_type, raw.material_id, raw.materialType, slot.rfid, bi.name, slot.name];
    var matId = "";
    for (var i = 0; i < candIds.length; i++) {
      var v = String(candIds[i] || "").trim();
      if (/^[0-9]{5}$/.test(v)) { matId = v; break; }
      if (v.length >= 17 && isHexTagStr(v)) { matId = v.substring(12, 17); break; }
    }
    var brand = String(slot.brand || bi.vender || bi.vendor || raw.brand || raw.vender || raw.vendor || "").trim();
    var name  = String(slot.material_name || slot.name || bi.name || bi.filament_name || raw.material_name || raw.name || "").trim();
    if (isHexTagStr(brand) || /^[0-9]{5}$/.test(brand)) brand = "";
    if (isHexTagStr(name)  || /^[0-9]{5}$/.test(name))  name = "";

    if ((!brand || !name) && /^[0-9]{5}$/.test(matId) && Array.isArray(window.__k1cCachedDbList)) {
      var found = window.__k1cCachedDbList.find(function (it) {
        if (!it) return false;
        var idVal = (it.base && it.base.id != null) ? it.base.id : it.id;
        return String(idVal || "").trim() === matId;
      });
      if (found) {
        var bObj = found.base || found;
        if (!brand) brand = String(bObj.brand || "").trim();
        if (!name)  name  = String(bObj.name || "").trim();
      }
    }
    if (brand && name) {
      return name.toLowerCase().indexOf(brand.toLowerCase()) === 0 ? name : (brand + " · " + name);
    }
    return brand || name || "";
  }

  function isSlotRfid(slot) {
    if (!slot || !slot.present) return false;
    if (slot.is_holder) {
      var r = String(slot.rfid == null ? "" : slot.rfid).trim().toLowerCase();
      return r !== "" && r !== "0" && r !== "false" && r !== "none" && r !== "null";
    }
    // For CFS slots, slot.rfid holds the material code (e.g. "01001"), set on any
    // manually assigned spool: it does not mean an RFID tag was read.
    return false;
  }

  function openEditModal(slot) {
    closeModal();
    const rfidReadOnly = isSlotRfid(slot);

    const modal = document.createElement("div");
    modal.id = MODAL_ID;

    const card = document.createElement("div");
    card.className = "k1c-cfs-modal-card";
    modal.appendChild(card);
    const body = document.createElement("div");
    body.className = "k1c-cfs-modal-body";

    const head = document.createElement("div");
    head.className = "k1c-cfs-modal-head";
    const title = document.createElement("div");
    title.className = "k1c-cfs-modal-title";
    title.textContent = rfidReadOnly ? (slot.slot + " · RFID (Nur Ansicht)") : (slot.slot + " " + (window.__k1cI18n ? __k1cI18n.t("edit_material") : "Edit Material"));
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "k1c-cfs-cancel-btn";
    closeBtn.textContent = window.__k1cI18n ? __k1cI18n.t("close") : "Close";
    closeBtn.onclick = closeModal;
    head.appendChild(title);
    head.appendChild(closeBtn);
    card.appendChild(head);

    const colorWrap = document.createElement("div");
    colorWrap.className = "k1c-cfs-color-wrap";
    const colorAvatar = document.createElement("div");
    colorAvatar.className = "k1c-cfs-color-avatar";
    colorAvatar.style.backgroundColor = normalizeColor(slot.color);
    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.value = normalizeColor(slot.color);
    const colorOverlay = document.createElement("div");
    colorOverlay.className = "k1c-cfs-color-overlay";
    colorOverlay.appendChild(createSvgPath("M3 17.2v4.5h4.5l11-11.1-4.5-4.5L3 17.2zm18.7-10.3c.4-.4.4-1 0-1.4l-3.1-3.1c-.4-.4-1-.4-1.4 0l-2.2 2.2 4.5 4.5 2.2-2.2z"));
    colorInput.addEventListener("input", function () {
      colorAvatar.style.backgroundColor = colorInput.value;
    });
    colorAvatar.appendChild(colorInput);
    colorAvatar.appendChild(colorOverlay);
    const colorLabel = document.createElement("span");
    colorLabel.className = "k1c-cfs-color-label";
    colorLabel.textContent = window.__k1cI18n ? __k1cI18n.t("color") : "COLOR";
    colorWrap.appendChild(colorAvatar);
    colorWrap.appendChild(colorLabel);
    body.appendChild(colorWrap);

    const select = document.createElement("select");
    MATERIAL_TYPES.filter(function (m) { return isMaterialAllowedForSlot(m, !!slot.is_holder); }).forEach(function (material) {
      const option = document.createElement("option");
      option.value = material;
      option.textContent = material;
      if ((slot.type || "PLA") === material) option.selected = true;
      select.appendChild(option);
    });

    const vendorSelect = document.createElement("select");
    const nameSelect = document.createElement("select");

    const tempMinInput = document.createElement("input");
    tempMinInput.type = "number";
    tempMinInput.min = "0";
    tempMinInput.step = "1";
    tempMinInput.value = slot.temp_min == null ? "" : String(slot.temp_min);
    tempMinInput.disabled = true;

    const tempMaxInput = document.createElement("input");
    tempMaxInput.type = "number";
    tempMaxInput.min = "0";
    tempMaxInput.step = "1";
    tempMaxInput.value = slot.temp_max == null ? "" : String(slot.temp_max);
    tempMaxInput.disabled = true;

    let materialDbId = String(slot.material_db_id || inferMaterialDbId(slot.type, slot.vendor, slot.name) || "");

    function syncVendorOptions(materialType, preferredVendor) {
      const presets = listPresetsForType(materialType);
      const vendors = [];
      presets.forEach(function (p) {
        const v = String(p.vendor || "Generic").trim();
        if (v && !vendors.some(function (x) { return x.toLowerCase() === v.toLowerCase(); })) {
          vendors.push(v);
        }
      });
      const pref = String(preferredVendor || "").trim();
      if (pref && !vendors.some(function (x) { return x.toLowerCase() === pref.toLowerCase(); })) {
        vendors.unshift(pref);
      }
      if (!vendors.length) vendors.push("Generic");
      vendorSelect.innerHTML = "";
      vendors.forEach(function (v) {
        const option = document.createElement("option");
        option.value = v;
        option.textContent = v;
        if (pref && v.toLowerCase() === pref.toLowerCase()) option.selected = true;
        vendorSelect.appendChild(option);
      });
      if (!vendorSelect.value && vendors[0]) vendorSelect.value = vendors[0];
    }

    function syncNameOptions(materialType, vendor, preferredName) {
      const allPresets = listPresetsForType(materialType);
      const vLow = String(vendor || "").trim().toLowerCase();
      let presets = allPresets.filter(function (p) {
        return String(p.vendor || "").trim().toLowerCase() === vLow;
      });
      if (!presets.length) presets = allPresets;
      const currentName = String(preferredName || "").trim();
      nameSelect.innerHTML = "";
      presets.forEach(function (preset) {
        const option = document.createElement("option");
        option.value = preset.name;
        option.textContent = preset.name + (preset.custom ? " [Custom]" : "");
        if (currentName && currentName.toLowerCase() === String(preset.name || "").trim().toLowerCase()) {
          option.selected = true;
        }
        nameSelect.appendChild(option);
      });
      if (!nameSelect.value && presets[0]) nameSelect.value = presets[0].name;
    }

    function applyPreset(materialType, preferredVendor, preferredName) {
      syncVendorOptions(materialType, preferredVendor);
      syncNameOptions(materialType, vendorSelect.value, preferredName);
      const vLow = String(vendorSelect.value || "").trim().toLowerCase();
      const nLow = String(nameSelect.value || "").trim().toLowerCase();
      const allPresets = listPresetsForType(materialType);
      const preset = allPresets.find(function (p) {
        return String(p.vendor || "").trim().toLowerCase() === vLow &&
               String(p.name || "").trim().toLowerCase() === nLow;
      }) || findPresetByTypeAndName(materialType, nameSelect.value) || allPresets[0];
      if (!preset) return;
      materialDbId = String(preset.db_id || "");
      tempMinInput.value = preset.temp_min;
      tempMaxInput.value = preset.temp_max;
    }

    select.addEventListener("change", function () {
      applyPreset(select.value, vendorSelect.value, "");
    });

    vendorSelect.addEventListener("change", function () {
      applyPreset(select.value, vendorSelect.value, "");
    });

    nameSelect.addEventListener("change", function () {
      applyPreset(select.value, vendorSelect.value, nameSelect.value);
    });

    applyPreset(select.value, slot.vendor || "", slot.name || "");

    const grid = document.createElement("div");
    grid.className = "k1c-cfs-edit-grid";
    grid.appendChild(createField("Type", select));
    grid.appendChild(createField("Vendor", vendorSelect));
    const nameField = createField("Name", nameSelect);
    nameField.classList.add("wide");
    grid.appendChild(nameField);
    grid.appendChild(createField("Min Temp", tempMinInput));
    grid.appendChild(createField("Max Temp", tempMaxInput));
    var remInfo = computeSlotRemaining(slot);
    if (remInfo) {
      const remBox = document.createElement("div");
      remBox.style.cssText = "display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border-radius:8px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);";
      const bar = document.createElement("div");
      bar.style.cssText = "flex:1;height:10px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden;";
      const fill = document.createElement("div");
      fill.style.cssText = "height:100%;border-radius:999px;width:" + remInfo.pct + "%;background:" + (remInfo.pct <= 15 ? "#ff6b6b" : normalizeColor(slot.color)) + ";";
      bar.appendChild(fill);
      const lbl = document.createElement("span");
      lbl.style.cssText = "font-size:13px;font-weight:600;color:#e2e8f0;white-space:nowrap;";
      var pfx = remInfo.source ? (remInfo.source + " · ") : (remInfo.hasRfid ? "RFID · " : "");
      lbl.textContent = pfx + remInfo.pct + "%" + (remInfo.grams != null ? " (" + (remInfo.source === "SM" ? "" : "~") + remInfo.grams + "g)" : "");
      remBox.appendChild(bar);
      remBox.appendChild(lbl);
      const remField = createField("Remaining", remBox);
      remField.classList.add("wide");
      grid.appendChild(remField);
    } else if (slot && slot.present) {
      const noRemBox = document.createElement("div");
      noRemBox.style.cssText = "width:100%;padding:9px 12px;border-radius:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);font-size:12px;color:#94a3b8;";
      var isDe = (window.__k1cI18n && __k1cI18n.getLang && __k1cI18n.getLang() === "de") || (document.documentElement.lang || "").toLowerCase().indexOf("de") === 0;
      noRemBox.textContent = isDe ? "Manuelle Spule (keine Gewichtsdaten)" : "Manual spool (no weight data)";
      const remField = createField("Remaining", noRemBox);
      remField.classList.add("wide");
      grid.appendChild(remField);
    }
    body.appendChild(grid);
    card.appendChild(body);

    const actions = document.createElement("div");
    actions.className = "k1c-cfs-modal-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "k1c-cfs-cancel-btn";
    cancel.textContent = window.__k1cI18n ? __k1cI18n.t("cancel") : "Cancel";
    cancel.onclick = closeModal;
    const save = document.createElement("button");
    save.type = "button";
    save.className = "k1c-cfs-save-btn";
    save.textContent = window.__k1cI18n ? __k1cI18n.t("save") : "Save";
    save.onclick = function () {
      saveSlot(
        slot,
        {
          material_db_id: materialDbId || inferMaterialDbId(select.value, vendorSelect.value, nameSelect.value),
          type: select.value,
          vendor: vendorSelect.value,
          name: nameSelect.value,
          temp_min: tempMinInput.value,
          temp_max: tempMaxInput.value,
          color: colorInput.value,
        },
        save
      );
    };
    if (rfidReadOnly) {
      colorInput.disabled = true;
      colorOverlay.style.display = "none";
      select.disabled = true;
      vendorSelect.disabled = true;
      nameSelect.disabled = true;
      save.style.display = "none";
      cancel.style.display = "none";
    }
    actions.appendChild(cancel);
    if (!rfidReadOnly) actions.appendChild(save);
    card.appendChild(actions);

    modal.addEventListener("click", function (event) {
      if (event.target === modal) closeModal();
    });

    document.body.appendChild(modal);
  }

  function buildRoot() {
    root = document.createElement("div");
    root.id = ROOT_ID;

    const shell = document.createElement("div");
    shell.className = "k1c-cfs-shell";
    root.appendChild(shell);

    gridEl = document.createElement("div");
    gridEl.className = "k1c-cfs-grid";
    shell.appendChild(gridEl);

    const holderWrap = document.createElement("div");
    holderWrap.id = "k1c-cfs-holder-wrap";
    holderWrap.className = "k1c-cfs-holder-wrap";
    shell.appendChild(holderWrap);

    const controls = document.createElement("div");
    controls.className = "k1c-cfs-controls";
    const controlsRow = document.createElement("div");
    controlsRow.className = "k1c-cfs-controls-row";

    const feedBtn = document.createElement("button");
    feedBtn.type = "button";
    feedBtn.className = "k1c-cfs-action";
    feedBtn.disabled = true;
    feedBtn.appendChild(createSvgPath("M11 4v11.2l-3.6-3.6-1.4 1.4 6 6 6-6-1.4-1.4-3.6 3.6V4h-2z"));
    const feedText = document.createElement("span");
    feedText.textContent = window.__k1cI18n ? __k1cI18n.t("feed") : "Extrude";
    feedBtn.appendChild(feedText);
    feedBtn.onclick = function () {
      const slot = latestSlots.find(function (item) { return item.slot === selectedSlot; });
      if (!slot) return;
      const action = slot.selected ? "feed" : "feed";
      runSlotAction(slot, action, feedBtn);
    };
    feedBtnEl = feedBtn;

    const configBtn = document.createElement("button");
    configBtn.type = "button";
    configBtn.className = "k1c-cfs-action";
    configBtn.appendChild(createSvgPath("M19.4 13a7.8 7.8 0 0 0 .1-1 7.8 7.8 0 0 0-.1-1l2.1-1.6-2-3.4-2.5 1a7.2 7.2 0 0 0-1.7-1l-.4-2.7h-4l-.4 2.7a7.2 7.2 0 0 0-1.7 1l-2.5-1-2 3.4L4.6 11a7.8 7.8 0 0 0-.1 1 7.8 7.8 0 0 0 .1 1l-2.1 1.6 2 3.4 2.5-1a7.2 7.2 0 0 0 1.7 1l.4 2.7h4l.4-2.7a7.2 7.2 0 0 0 1.7-1l2.5 1 2-3.4-2.1-1.6zM12 15.5A3.5 3.5 0 1 1 12 8a3.5 3.5 0 0 1 0 7.5z"));
    const configText = document.createElement("span");
    configText.textContent = window.__k1cI18n ? __k1cI18n.t("purge_settings") : "Purge Settings";
    configBtn.appendChild(configText);
    configBtn.title = "Config";
    configBtn.onclick = function () {
      openMaterialConfigModal();
    };
    configBtnEl = configBtn;

    const retractBtn = document.createElement("button");
    retractBtn.type = "button";
    retractBtn.className = "k1c-cfs-action";
    retractBtn.disabled = true;
    retractBtn.appendChild(createSvgPath("M13 20V8.8l3.6 3.6 1.4-1.4-6-6-6 6 1.4 1.4 3.6-3.6V20h2z"));
    const retractText = document.createElement("span");
    retractText.textContent = window.__k1cI18n ? __k1cI18n.t("retract") : "Retract";
    retractBtn.appendChild(retractText);
    retractBtn.onclick = function () {
      const slot = latestSlots.find(function (item) { return item.slot === selectedSlot; });
      if (!slot) return;
      runSlotAction(slot, "retract", retractBtn);
    };
    retractBtnEl = retractBtn;

    controlsRow.appendChild(feedBtn);
    controlsRow.appendChild(retractBtn);
    controls.appendChild(controlsRow);
    const dbBtn = document.createElement("button");
    dbBtn.type = "button";
    dbBtn.className = "k1c-cfs-action";
    dbBtn.appendChild(createSvgPath("M12 3C7.58 3 4 4.79 4 7v10c0 2.21 3.58 4 8 4s8-1.79 8-4V7c0-2.21-3.58-4-8-4zm0 2c3.87 0 6 .9 6 2s-2.13 2-6 2-6-.9-6-2 2.13-2 6-2zm0 14c-3.87 0-6-.9-6-2v-2.23c1.61.78 3.72 1.23 6 1.23s4.39-.45 6-1.23V17c0 1.1-2.13 2-6 2zm0-5c-3.87 0-6-.9-6-2V9.77C7.61 10.55 9.72 11 12 11s4.39-.45 6-1.23V12c0 1.1-2.13 2-6 2z"));
    const dbText = document.createElement("span");
    dbText.textContent = window.__k1cI18n ? __k1cI18n.t("material_db") : "Material DB";
    dbBtn.appendChild(dbText);
    dbBtn.title = "Open Material Database Editor";
    dbBtn.onclick = function () { openMaterialDbModal(); };

    var SG_DICT = {
    en:{sg_btn:"Shaper",sg_title:"Input Shaper Resonance Graphs (X / Y)",sg_ref:"Refresh",sg_x:"X-Axis (resonances_x.svg)",sg_y:"Y-Axis (resonances_y.svg)",sg_dl:"Download SVG ⬇",sg_empty_x:"No resonances_x.svg yet — run INPUT_SHAPER_CALIBRATE first.",sg_empty_y:"No resonances_y.svg yet — run INPUT_SHAPER_CALIBRATE first.",sg_load_x:"Loading resonances_x.svg...",sg_load_y:"Loading resonances_y.svg..."},
    de:{sg_btn:"Shaper",sg_title:"Input Shaper Resonanz-Graphen (X / Y)",sg_ref:"Aktualisieren",sg_x:"X-Achse (resonances_x.svg)",sg_y:"Y-Achse (resonances_y.svg)",sg_dl:"Download SVG ⬇",sg_empty_x:"Noch kein resonances_x.svg vorhanden — erst INPUT_SHAPER_CALIBRATE ausführen.",sg_empty_y:"Noch kein resonances_y.svg vorhanden — erst INPUT_SHAPER_CALIBRATE ausführen.",sg_load_x:"Lade resonances_x.svg...",sg_load_y:"Lade resonances_y.svg..."},
    fr:{sg_btn:"Shaper",sg_title:"Graphiques de résonance Input Shaper (X / Y)",sg_ref:"Actualiser",sg_x:"Axe X (resonances_x.svg)",sg_y:"Axe Y (resonances_y.svg)",sg_dl:"Télécharger SVG ⬇",sg_empty_x:"Aucun resonances_x.svg — lancez d'abord INPUT_SHAPER_CALIBRATE.",sg_empty_y:"Aucun resonances_y.svg — lancez d'abord INPUT_SHAPER_CALIBRATE.",sg_load_x:"Chargement de resonances_x.svg...",sg_load_y:"Chargement de resonances_y.svg..."},
    es:{sg_btn:"Shaper",sg_title:"Gráficos de resonancia Input Shaper (X / Y)",sg_ref:"Actualizar",sg_x:"Eje X (resonances_x.svg)",sg_y:"Eje Y (resonances_y.svg)",sg_dl:"Descargar SVG ⬇",sg_empty_x:"Aún no hay resonances_x.svg — ejecute primero INPUT_SHAPER_CALIBRATE.",sg_empty_y:"Aún no hay resonances_y.svg — ejecute primero INPUT_SHAPER_CALIBRATE.",sg_load_x:"Cargando resonances_x.svg...",sg_load_y:"Cargando resonances_y.svg..."},
    it:{sg_btn:"Shaper",sg_title:"Grafici di risonanza Input Shaper (X / Y)",sg_ref:"Aggiorna",sg_x:"Asse X (resonances_x.svg)",sg_y:"Asse Y (resonances_y.svg)",sg_dl:"Scarica SVG ⬇",sg_empty_x:"Nessun resonances_x.svg — esegui prima INPUT_SHAPER_CALIBRATE.",sg_empty_y:"Nessun resonances_y.svg — esegui prima INPUT_SHAPER_CALIBRATE.",sg_load_x:"Caricamento resonances_x.svg...",sg_load_y:"Caricamento resonances_y.svg..."},
    nl:{sg_btn:"Shaper",sg_title:"Input Shaper resonantiegrafieken (X / Y)",sg_ref:"Vernieuwen",sg_x:"X-as (resonances_x.svg)",sg_y:"Y-as (resonances_y.svg)",sg_dl:"SVG downloaden ⬇",sg_empty_x:"Nog geen resonances_x.svg — voer eerst INPUT_SHAPER_CALIBRATE uit.",sg_empty_y:"Nog geen resonances_y.svg — voer eerst INPUT_SHAPER_CALIBRATE uit.",sg_load_x:"resonances_x.svg laden...",sg_load_y:"resonances_y.svg laden..."},
    pl:{sg_btn:"Shaper",sg_title:"Wykresy rezonansu Input Shaper (X / Y)",sg_ref:"Odśwież",sg_x:"Oś X (resonances_x.svg)",sg_y:"Oś Y (resonances_y.svg)",sg_dl:"Pobierz SVG ⬇",sg_empty_x:"Brak resonances_x.svg — uruchom najpierw INPUT_SHAPER_CALIBRATE.",sg_empty_y:"Brak resonances_y.svg — uruchom najpierw INPUT_SHAPER_CALIBRATE.",sg_load_x:"Ładowanie resonances_x.svg...",sg_load_y:"Ładowanie resonances_y.svg..."},
    pt:{sg_btn:"Shaper",sg_title:"Gráficos de ressonância Input Shaper (X / Y)",sg_ref:"Atualizar",sg_x:"Eixo X (resonances_x.svg)",sg_y:"Eixo Y (resonances_y.svg)",sg_dl:"Baixar SVG ⬇",sg_empty_x:"Ainda sem resonances_x.svg — execute INPUT_SHAPER_CALIBRATE primeiro.",sg_empty_y:"Ainda sem resonances_y.svg — execute INPUT_SHAPER_CALIBRATE primeiro.",sg_load_x:"Carregando resonances_x.svg...",sg_load_y:"Carregando resonances_y.svg..."},
    ru:{sg_btn:"Shaper",sg_title:"Графики резонанса Input Shaper (X / Y)",sg_ref:"Обновить",sg_x:"Ось X (resonances_x.svg)",sg_y:"Ось Y (resonances_y.svg)",sg_dl:"Скачать SVG ⬇",sg_empty_x:"Файл resonances_x.svg отсутствует — сначала выполните INPUT_SHAPER_CALIBRATE.",sg_empty_y:"Файл resonances_y.svg отсутствует — сначала выполните INPUT_SHAPER_CALIBRATE.",sg_load_x:"Загрузка resonances_x.svg...",sg_load_y:"Загрузка resonances_y.svg..."},
    zh:{sg_btn:"Shaper",sg_title:"Input Shaper 共振频谱图 (X / Y)",sg_ref:"刷新",sg_x:"X 轴 (resonances_x.svg)",sg_y:"Y 轴 (resonances_y.svg)",sg_dl:"下载 SVG ⬇",sg_empty_x:"尚无 resonances_x.svg — 请先运行 INPUT_SHAPER_CALIBRATE。",sg_empty_y:"尚无 resonances_y.svg — 请先运行 INPUT_SHAPER_CALIBRATE。",sg_load_x:"正在加载 resonances_x.svg...",sg_load_y:"正在加载 resonances_y.svg..."},
    ja:{sg_btn:"Shaper",sg_title:"Input Shaper 共振グラフ (X / Y)",sg_ref:"更新",sg_x:"X軸 (resonances_x.svg)",sg_y:"Y軸 (resonances_y.svg)",sg_dl:"SVG ダウンロード ⬇",sg_empty_x:"resonances_x.svg がありません — 先に INPUT_SHAPER_CALIBRATE を実行してください。",sg_empty_y:"resonances_y.svg がありません — 先に INPUT_SHAPER_CALIBRATE を実行してください。",sg_load_x:"resonances_x.svg を読み込み中...",sg_load_y:"resonances_y.svg を読み込み中..."},
    ko:{sg_btn:"Shaper",sg_title:"Input Shaper 공진 그래프 (X / Y)",sg_ref:"새로고침",sg_x:"X축 (resonances_x.svg)",sg_y:"Y축 (resonances_y.svg)",sg_dl:"SVG 다운로드 ⬇",sg_empty_x:"resonances_x.svg 없음 — 먼저 INPUT_SHAPER_CALIBRATE를 실행하세요.",sg_empty_y:"resonances_y.svg 없음 — 먼저 INPUT_SHAPER_CALIBRATE를 실행하세요.",sg_load_x:"resonances_x.svg 로딩 중...",sg_load_y:"resonances_y.svg 로딩 중..."},
    cs:{sg_btn:"Shaper",sg_title:"Grafy rezonance Input Shaper (X / Y)",sg_ref:"Obnovit",sg_x:"Osa X (resonances_x.svg)",sg_y:"Osa Y (resonances_y.svg)",sg_dl:"Stáhnout SVG ⬇",sg_empty_x:"Zatím chybí resonances_x.svg — spusťte nejprve INPUT_SHAPER_CALIBRATE.",sg_empty_y:"Zatím chybí resonances_y.svg — spusťte nejprve INPUT_SHAPER_CALIBRATE.",sg_load_x:"Načítání resonances_x.svg...",sg_load_y:"Načítání resonances_y.svg..."},
    da:{sg_btn:"Shaper",sg_title:"Input Shaper resonansgrafer (X / Y)",sg_ref:"Opdater",sg_x:"X-akse (resonances_x.svg)",sg_y:"Y-akse (resonances_y.svg)",sg_dl:"Download SVG ⬇",sg_empty_x:"Ingen resonances_x.svg endnu — kør INPUT_SHAPER_CALIBRATE først.",sg_empty_y:"Ingen resonances_y.svg endnu — kør INPUT_SHAPER_CALIBRATE først.",sg_load_x:"Indlæser resonances_x.svg...",sg_load_y:"Indlæser resonances_y.svg..."},
    hu:{sg_btn:"Shaper",sg_title:"Input Shaper rezonancia grafikonok (X / Y)",sg_ref:"Frissítés",sg_x:"X-tengely (resonances_x.svg)",sg_y:"Y-tengely (resonances_y.svg)",sg_dl:"SVG letöltése ⬇",sg_empty_x:"Még nincs resonances_x.svg — futtasd előbb az INPUT_SHAPER_CALIBRATE makrót.",sg_empty_y:"Még nincs resonances_y.svg — futtasd előbb az INPUT_SHAPER_CALIBRATE makrót.",sg_load_x:"resonances_x.svg betöltése...",sg_load_y:"resonances_y.svg betöltése..."},
    nb:{sg_btn:"Shaper",sg_title:"Input Shaper resonansgrafer (X / Y)",sg_ref:"Oppdater",sg_x:"X-akse (resonances_x.svg)",sg_y:"Y-akse (resonances_y.svg)",sg_dl:"Last ned SVG ⬇",sg_empty_x:"Ingen resonances_x.svg ennå — kjør INPUT_SHAPER_CALIBRATE først.",sg_empty_y:"Ingen resonances_y.svg ennå — kjør INPUT_SHAPER_CALIBRATE først.",sg_load_x:"Laster resonances_x.svg...",sg_load_y:"Laster resonances_y.svg..."},
    sv:{sg_btn:"Shaper",sg_title:"Input Shaper resonansgrafer (X / Y)",sg_ref:"Uppdatera",sg_x:"X-axel (resonances_x.svg)",sg_y:"Y-axel (resonances_y.svg)",sg_dl:"Ladda ner SVG ⬇",sg_empty_x:"Ingen resonances_x.svg ännu — kör INPUT_SHAPER_CALIBRATE först.",sg_empty_y:"Ingen resonances_y.svg ännu — kör INPUT_SHAPER_CALIBRATE först.",sg_load_x:"Laddar resonances_x.svg...",sg_load_y:"Laddar resonances_y.svg..."},
    tr:{sg_btn:"Shaper",sg_title:"Input Shaper Rezonans Grafikleri (X / Y)",sg_ref:"Yenile",sg_x:"X Ekseni (resonances_x.svg)",sg_y:"Y Ekseni (resonances_y.svg)",sg_dl:"SVG İndir ⬇",sg_empty_x:"Henüz resonances_x.svg yok — önce INPUT_SHAPER_CALIBRATE çalıştırın.",sg_empty_y:"Henüz resonances_y.svg yok — önce INPUT_SHAPER_CALIBRATE çalıştırın.",sg_load_x:"resonances_x.svg yükleniyor...",sg_load_y:"resonances_y.svg yükleniyor..."},
    uk:{sg_btn:"Shaper",sg_title:"Графіки резонансу Input Shaper (X / Y)",sg_ref:"Оновити",sg_x:"Вісь X (resonances_x.svg)",sg_y:"Вісь Y (resonances_y.svg)",sg_dl:"Завантажити SVG ⬇",sg_empty_x:"Немає resonances_x.svg — спочатку запустіть INPUT_SHAPER_CALIBRATE.",sg_empty_y:"Немає resonances_y.svg — спочатку запустіть INPUT_SHAPER_CALIBRATE.",sg_load_x:"Завантаження resonances_x.svg...",sg_load_y:"Завантаження resonances_y.svg..."},
    ar:{sg_btn:"Shaper",sg_title:"رسوم الرنين Input Shaper (X / Y)",sg_ref:"تحديث",sg_x:"محور X (resonances_x.svg)",sg_y:"محور Y (resonances_y.svg)",sg_dl:"تنزيل SVG ⬇",sg_empty_x:"لا يوجد resonances_x.svg بعد — شغّل INPUT_SHAPER_CALIBRATE أولاً.",sg_empty_y:"لا يوجد resonances_y.svg بعد — شغّل INPUT_SHAPER_CALIBRATE أولاً.",sg_load_x:"جارٍ تحميل resonances_x.svg...",sg_load_y:"جارٍ تحميل resonances_y.svg..."}
  };
  function trSg(k, fb) { var l = window.__k1cPanelLang || (window.__k1cI18n && window.__k1cI18n.lang && window.__k1cI18n.lang()) || "en"; return (SG_DICT[l] && SG_DICT[l][k]) || (SG_DICT.en && SG_DICT.en[k]) || fb; }
  function openShaperGraphsModal() {
    var old = document.getElementById("k1c-shaper-modal"); if (old) old.remove();
    var ov = document.createElement("div"); ov.id = "k1c-shaper-modal";
    ov.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;";
    var box = document.createElement("div");
    box.style.cssText = "background:#1e1e24;color:#f3f4f6;border:1px solid rgba(255,255,255,.15);border-radius:12px;max-width:1180px;width:100%;max-height:92vh;overflow-y:auto;padding:16px;";
    var base = window.location.protocol + "//" + window.location.hostname + ":7125/server/files/config/Helper-Script/graphs/";
    function loadSvg(url, slotId, emptyMsg) {
      fetch(url).then(function (r) { if (!r.ok) throw new Error(); return r.text(); }).then(function (txt) {
        var el = box.querySelector("#" + slotId); if (!el) return;
        if (txt.indexOf("<svg") === -1) throw new Error();
var SVG_L={de:["Frequenz (Hz)","Resonanzspektrum"],fr:["Fréquence (Hz)","Spectre de résonance"],es:["Frecuencia (Hz)","Espectro de resonancia"],it:["Frequenza (Hz)","Spettro di risonanza"],nl:["Frequentie (Hz)","Resonantiespectrum"],pl:["Częstotliwość (Hz)","Widmo rezonansu"],pt:["Frequência (Hz)","Espectro de ressonância"],ru:["Частота (Гц)","Спектр резонанса"],zh:["频率 (Hz)","共振频谱"],ja:["周波数 (Hz)","共振スペクトル"],ko:["주파수 (Hz)","공진 스펙트럼"],cs:["Frekvence (Hz)","Rezonanční spektrum"],da:["Frekvens (Hz)","Resonansspektrum"],hu:["Frekvencia (Hz)","Rezonanciaspektrum"],nb:["Frekvens (Hz)","Resonansspektrum"],sv:["Frekvens (Hz)","Resonansspektrum"],tr:["Frekans (Hz)","Rezonans Spektrumu"],uk:["Частота (Гц)","Спектр резонансу"],ar:["التردد (Hz)","طيف الرنين"]};
        var cl = window.__k1cPanelLang || (window.__k1cI18n && window.__k1cI18n.lang && window.__k1cI18n.lang()) || "en";
        var trPair = SVG_L[cl];
        if (trPair) txt = txt.replace("Frequency (Hz)", trPair[0]).replace("Resonance Spectrum", trPair[1]);
        el.innerHTML = txt.replace('xmlns="http://w3.org"', 'xmlns="http://w3.org"').replace("<svg ", '<svg viewBox="0 0 840 440" style="width:100%;height:auto;border-radius:6px;display:block;" ');
      }).catch(function () {
        var el = box.querySelector("#" + slotId);
        if (el) el.innerHTML = '<div style="padding:24px;opacity:.7;text-align:center;">' + emptyMsg + '</div>';
      });
    }
    function render() {
      var ts = Date.now();
      var xUrl = base + "resonances_x.svg?t=" + ts;
      var yUrl = base + "resonances_y.svg?t=" + ts;
      box.innerHTML =
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;flex-wrap:wrap;">' +
          '<strong style="font-size:16px;">' + trSg("sg_title", "Input Shaper Resonance Graphs (X / Y)") + '</strong>' +
          '<div style="display:flex;gap:8px;">' +
            '<button id="k1c-sg-ref" type="button" style="background:#2563eb;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-size:12px;cursor:pointer;">🔄 ' + trSg("sg_ref", "Refresh") + '</button>' +
            '<button id="k1c-sg-x" type="button" style="background:rgba(255,255,255,.1);color:#fff;border:none;border-radius:6px;padding:6px 12px;font-size:13px;cursor:pointer;">✕</button>' +
          '</div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(440px,1fr));gap:14px;">' +
          '<div style="background:#141418;border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:10px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:13px;"><strong>' + trSg("sg_x", "X-Axis (resonances_x.svg)") + '</strong><a href="' + xUrl + '" download="resonances_x.svg" style="color:#60a5fa;font-size:12px;">' + trSg("sg_dl", "Download SVG ⬇") + '</a></div>' +
            '<div id="k1c-sg-slot-x"><div style="padding:24px;opacity:.7;text-align:center;">' + trSg("sg_load_x", "Loading resonances_x.svg...") + '</div></div>' +
          '</div>' +
          '<div style="background:#141418;border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:10px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:13px;"><strong>' + trSg("sg_y", "Y-Axis (resonances_y.svg)") + '</strong><a href="' + yUrl + '" download="resonances_y.svg" style="color:#60a5fa;font-size:12px;">' + trSg("sg_dl", "Download SVG ⬇") + '</a></div>' +
            '<div id="k1c-sg-slot-y"><div style="padding:24px;opacity:.7;text-align:center;">' + trSg("sg_load_y", "Loading resonances_y.svg...") + '</div></div>' +
          '</div>' +
        '</div>';
      box.querySelector("#k1c-sg-ref").onclick = render;
      box.querySelector("#k1c-sg-x").onclick = function () { ov.remove(); };
      loadSvg(xUrl, "k1c-sg-slot-x", trSg("sg_empty_x", "No resonances_x.svg yet — run INPUT_SHAPER_CALIBRATE first."));
      loadSvg(yUrl, "k1c-sg-slot-y", trSg("sg_empty_y", "No resonances_y.svg yet — run INPUT_SHAPER_CALIBRATE first."));
    }
    render();
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    ov.appendChild(box);
    document.body.appendChild(ov);
  }

    dbBtnEl = dbBtn;
    const sgBtn = document.createElement("button");
    sgBtn.type = "button";
    sgBtn.className = "k1c-cfs-action";
    sgBtn.appendChild(createSvgPath("M3 17l6-6 4 4 8-8v5h2V4h-8v2h5l-7 7-4-4-7 7z"));
    const sgText = document.createElement("span");
    sgText.textContent = trSg("sg_btn", "Shaper");
    sgBtn.appendChild(sgText);
    sgBtn.title = trSg("sg_title", "Input Shaper Resonance Graphs (X / Y)");
    sgBtn.style.display = "";
    sgBtn.onclick = function () { openShaperGraphsModal(); };

    const mapBtn = document.createElement("button");
    mapBtn.type = "button";
    mapBtn.className = "k1c-cfs-action";
    mapBtn.appendChild(createSvgPath("M4 6h10v2H4V6zm0 5h10v2H4v-2zm0 5h7v2H4v-2zm13-9l4 4-4 4v-3h-2v-2h2V7z"));
    const mapText = document.createElement("span");
    mapText.textContent = window.__k1cI18n ? __k1cI18n.t("map_print") : "Map & Print";
    mapBtn.appendChild(mapText);
    mapBtn.title = "Map G-Code filament types/colors to CFS-C slots and start print";
    mapBtn.onclick = async function () {
      closeModal();
      // Use the Map & Print dialog from k1c-cfs-map.js (sends BOX_MODIFY_TN and leaves slot info untouched).
      // The legacy inline dialog below is only a fallback if that script failed to load.
      if (typeof window.openMapAndPrintModal === "function") { window.openMapAndPrintModal(""); return; }
      const overlay = document.createElement("div");
      overlay.id = MODAL_ID;
      overlay.setAttribute("style", "position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;");
      overlay.onclick = function (ev) { if (ev.target === overlay) closeModal(); };
      const card = document.createElement("div");
      card.setAttribute("style", "width:min(540px,94vw);background:#1b1d23;color:#ffffff;border:1px solid #353a46;border-radius:14px;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,0.85);");
      card.innerHTML = "<div class=\"k1c-cfs-modal-head\"><h3 style=color:#ffffff;margin:0>Map Filaments & Start Print</h3><button type=\"button\" class=\"k1c-cfs-modal-close\" id=\"k1c-mp-x\">×</button></div><div class=\"k1c-cfs-modal-body\" style=\"display:flex;flex-direction:column;gap:12px;padding-top:8px\"><select id=\"k1c-mp-f\" style=\"width:100%;padding:9px;border-radius:8px;background:#1b1d22;color:#f3f5f8;border:1px solid rgba(255,255,255,.15)\"></select><div id=\"k1c-mp-l\" style=\"display:flex;flex-direction:column;gap:8px\">Loading G-Code files...</div><label style=\"display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;background:#23262f;border:1px solid #323744;font-size:12.5px;color:#e6ebf2;cursor:pointer\"><input type=\"checkbox\" id=\"k1c-mp-auto\" style=\"width:16px;height:16px;accent-color:#4f8cff\"> Auto-open this mapping dialog when a print starts</label><div style=\"display:flex;justify-content:flex-end;gap:10px;margin-top:6px\"><button type=\"button\" class=\"k1c-cfs-action\" id=\"k1c-mp-c\">Cancel</button><button type=\"button\" class=\"k1c-cfs-action primary\" id=\"k1c-mp-s\">Apply & Print</button></div></div>";
      overlay.appendChild(card);
      document.body.appendChild(overlay);
      card.querySelector("#k1c-mp-x").onclick = closeModal;
      card.querySelector("#k1c-mp-c").onclick = closeModal;
      const fSel = card.querySelector("#k1c-mp-f");
      const mList = card.querySelector("#k1c-mp-l");
      const sBtn = card.querySelector("#k1c-mp-s"); const aChk = card.querySelector("#k1c-mp-auto"); queryKlipperObject("save_variables").then(function(sv){ var v=(sv&&sv.result&&sv.result.status&&sv.result.status.save_variables&&sv.result.status.save_variables.variables)||{}; aChk.checked=Number(v.cfs_auto_map||0)===1; }).catch(function(){}); aChk.onchange=function(){ runKlipperCommand("SET_CFS_AUTO_MAP ENABLE="+(aChk.checked?"1":"0")); };
      const slots = (latestSlots || []).filter(function (x) { return x && x.present && !x.is_holder; });
      let reqs = [];

      async function loadGcode(fn) {
        mList.textContent = "Reading G-Code...";
        const enc = fn.split("/").map(encodeURIComponent).join("/");
        const txt = await fetch("/server/files/gcodes/" + enc, { headers: { Range: "bytes=0-131071" } }).then(function (r) { return r.text(); });
        let ft = [], fc = [];
        const ts = new Set();
        txt.split("\n").forEach(function (rawLine) {
          const line = rawLine.trim();
          if (line.indexOf("; filament_type =") === 0) ft = line.split("=").slice(1).join("=").split(";").map(function (x) { return x.trim().toUpperCase(); });
          else if (line.indexOf("; filament_colour =") === 0) fc = line.split("=").slice(1).join("=").split(";").map(function (x) { return x.trim(); });
          else if ((line === "T0" || line === "T1" || line === "T2" || line === "T3" || line.indexOf("T0 ") === 0 || line.indexOf("T1 ") === 0 || line.indexOf("T2 ") === 0 || line.indexOf("T3 ") === 0)) ts.add(Number(line.charAt(1)));
        });
        if (!ts.size) ts.add(0);
        reqs = Array.from(ts).sort().map(function (t) { return { t: t, type: ft[t] || ft || "PLA", hex: fc[t] || fc || "#FFFFFF" }; });
        mList.innerHTML = "";
        reqs.forEach(function (q) {
          const row = document.createElement("div");
          row.style.cssText = "display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#24272e;border-radius:8px";
          row.innerHTML = "<div style=\"display:flex;align-items:center;gap:8px\"><span style=\"width:14px;height:14px;border-radius:50%;background:" + normalizeColor(q.hex) + ";border:1px solid #fff4\"></span><b>T" + q.t + " · " + q.type + "</b> <small style=\"color:#9aa\">" + q.hex + "</small></div>";
          const sel = document.createElement("select");
          sel.dataset.t = String(q.t);
          sel.style.cssText = "padding:6px 8px;border-radius:6px;background:#16181d;color:#f3f5f8;border:1px solid rgba(255,255,255,.16)";
          slots.forEach(function (sl) {
            const o = document.createElement("option");
            o.value = String(sl.material_index);
            o.textContent = (sl.display_label || ("Slot " + sl.slot)) + " (" + (sl.type || "?") + ")";
            if (String(sl.type || "").toUpperCase() === q.type) o.selected = true;
            sel.appendChild(o);
          });
          row.appendChild(sel);
          mList.appendChild(row);
        });
        sBtn.disabled = !slots.length;
      }

      sBtn.onclick = async function () {
        sBtn.disabled = true;
        sBtn.textContent = "Starting...";
        const sels = mList.querySelectorAll("select[data-t]");
        for (let i = 0; i < sels.length; i++) {
          const q = reqs.find(function (x) { return x.t === Number(sels[i].dataset.t); });
          const sl = slots.find(function (x) { return x.material_index === Number(sels[i].value); });
          if (q && sl) {
            const c = parseInt(String(q.hex || "").replace("#", "").slice(0, 6), 16) || 0;
            sendJson({ method: "set", params: { setMaterialInfo: { boxId: typeof sl.box_id === "number" ? sl.box_id : 1, materialId: sl.material_index, type: q.type, color: c, name: sl.name || q.type, vendor: sl.vendor || "Generic" } } });
          }
        }
        await new Promise(function (r) { window.setTimeout(r, 450); });
        await fetch("/printer/print/start?filename=" + encodeURIComponent(fSel.value), { method: "POST" });
        closeModal();
      };

      const res = await fetch("/server/files/list?root=gcodes").then(function (r) { return r.json(); });
      const files = ((res && res.result) || []).filter(function (f) { return f && f.path && f.path.toLowerCase().endsWith(".gcode"); }).sort(function (a, b) { return Number(b.modified || 0) - Number(a.modified || 0); }).slice(0, 15);
      fSel.innerHTML = "";
      files.forEach(function (f) {
        const o = document.createElement("option");
        o.value = f.path;
        o.textContent = f.path;
        fSel.appendChild(o);
      });
      fSel.onchange = function () { loadGcode(fSel.value); };
      if (files.length) await loadGcode(files.slice(0,1).map(function(x){return x.path;}).join(""));
      else mList.textContent = "No G-Code files found.";
    };
    controls.appendChild(configBtn);
    controls.appendChild(dbBtn);
    controls.appendChild(sgBtn);
    const mapGroup = document.createElement("div");
    mapGroup.style.cssText = "display:flex;width:100%;align-items:stretch;border:1px solid rgba(255,255,255,0.16);border-radius:8px;overflow:hidden;background:rgba(255,255,255,0.03);";
    mapBtn.style.border = "none";
    mapBtn.style.borderRadius = "0";
    mapBtn.style.margin = "0"; mapBtn.style.flex = "1"; mapBtn.style.justifyContent = "center";
    const autoLbl = document.createElement("button");
    autoLbl.type = "button";
    autoLbl.className = "k1c-cfs-action";
    autoLbl.style.cssText = "display:flex;flex:1;justify-content:center;align-items:center;gap:8px;cursor:pointer;user-select:none;border:none;border-left:1px solid rgba(255,255,255,0.16);border-radius:0;margin:0;padding:0 10px;background:rgba(0,0,0,0.18);";
    autoLbl.title = "Auto: Ask = always open Map & Print before print | Auto: Match = start immediately if matching filament is loaded";
    const swTrack = document.createElement("span");
    swTrack.style.cssText = "position:relative;display:inline-block;width:26px;height:14px;border-radius:999px;background:#4b5563;transition:background .18s;flex-shrink:0;";
    const swKnob = document.createElement("span");
    swKnob.style.cssText = "position:absolute;top:2px;left:2px;width:10px;height:10px;border-radius:50%;background:#fff;transition:transform .18s;";
    swTrack.appendChild(swKnob);
    const autoTxt = document.createElement("span");
    autoTxt.style.cssText = "font-size:12px;display:inline-block;width:112px;text-align:left;white-space:nowrap;";
    swTrack.style.width = "38px";
    let gateMode = localStorage.getItem("cfs_auto_map_mode") || (localStorage.getItem("cfs_auto_map_modal") === "0" ? "mismatch" : "always");
    const renderToggle = () => {
      if (gateMode === "always") {
        swTrack.style.background = "#4f7df3";
        swKnob.style.transform = "translateX(24px)";
      } else if (gateMode === "mismatch") {
        swTrack.style.background = "#f59e0b";
        swKnob.style.transform = "translateX(12px)";
      } else {
        swTrack.style.background = "#4b5563";
        swKnob.style.transform = "translateX(0)";
      }
      const enStr = gateMode === "always" ? "Open on Print" : (gateMode === "mismatch" ? "Only on Mismatch" : "Off");
      autoTxt.__k1cOrig = enStr;
      autoTxt.textContent = (window.__k1cI18n && typeof window.__k1cI18n.t === "function") ? window.__k1cI18n.t(enStr) : enStr;
    };
    renderToggle();
    autoLbl.appendChild(swTrack);
    autoLbl.appendChild(autoTxt);
    // /cfs-gate/* is served by the material editor (port 8088), not by Mainsail.
    const gateBase = window.location.protocol + "//" + window.location.hostname + ":8088";
    fetch(gateBase + "/cfs-gate/enabled", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(d => {
      if (d) {
        if (d.mode && ["always", "mismatch", "off"].includes(d.mode)) {
          gateMode = d.mode;
        } else if (typeof d.enabled === "boolean") {
          gateMode = d.enabled ? "always" : "mismatch";
        }
        localStorage.setItem("cfs_auto_map_mode", gateMode);
        localStorage.setItem("cfs_auto_map_modal", gateMode === "always" ? "1" : "0");
        renderToggle();
      }
    }).catch(()=>{});
    autoLbl.onclick = () => {
      gateMode = gateMode === "always" ? "mismatch" : (gateMode === "mismatch" ? "off" : "always");
      localStorage.setItem("cfs_auto_map_mode", gateMode);
      localStorage.setItem("cfs_auto_map_modal", gateMode === "always" ? "1" : "0");
      renderToggle();
      fetch(gateBase + "/cfs-gate/enabled", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: gateMode, enabled: gateMode === "always" }) }).catch(()=>{});
      fetch("/printer/gcode/script", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ script: "SAVE_VARIABLE VARIABLE=cfs_auto_map VALUE=" + (gateMode === "always" ? 1 : (gateMode === "mismatch" ? 0 : 2)) }) }).catch(()=>{});
    };
    mapGroup.appendChild(mapBtn);
    mapGroup.appendChild(autoLbl);
    controls.appendChild(mapGroup);
    shell.appendChild(controls);
    return root;
  }

  function buildPanelCard() {
    const frontend = detectFrontend();
    const card = document.createElement("div");
    card.id = CARD_ID;
    card.className = frontend === "fluidd"
      ? "mb-2 mb-md-4 v-card v-sheet theme--dark rounded-md collapsable-card k1c-cfs-panel-card"
      : "v-card v-sheet theme--dark panel k1c-cfs-panel-card mb-3 mb-md-6";

    const toolbar = document.createElement("header");
    let content;
    if (frontend === "fluidd") {
      toolbar.className = "v-card__title collapsable-card-title card-heading";
      content = document.createElement("div");
      content.className = "row flex-nowrap no-gutters align-center";
      content.style.width = "100%";
      content.style.margin = "0";
    } else {
      toolbar.className = "panel-toolbar v-sheet theme--dark v-toolbar v-toolbar--dense v-toolbar--flat collapsible";
      toolbar.style.paddingTop = "3px";
      toolbar.style.paddingBottom = "3px";
      content = document.createElement("div");
      content.className = "v-toolbar__content d-flex align-center justify-space-between";
      content.style.padding = "0 18px 0 20px";
      content.style.minHeight = "46px";
    }
    const title = document.createElement("div");
    if (frontend === "fluidd") {
      title.className = "text-no-wrap col align-self-center";
      title.innerHTML = '<span class="font-weight-light">CFS</span>';
    } else {
      title.className = "v-toolbar__title d-flex align-center";
      title.textContent = "CFS";
    }
    content.appendChild(title);

    const humidityBadge = document.createElement("div");
    humidityBadge.className = "k1c-cfs-badge humidity";
    humidityBadge.appendChild(createSvgPath("M12 21.5c-3.5 0-6.5-2.8-6.5-6.2 0-2.8 2.6-6.6 5.8-10.9.3-.4.8-.4 1.2 0 3.2 4.3 5.8 8.1 5.8 10.9 0 3.4-3 6.2-6.3 6.2zm0-14.7C9.3 10.5 7 13.5 7 15.3c0 2.5 2.2 4.7 5 4.7s5-2.2 5-4.7c0-1.8-2.3-4.8-5-8.5z"));
    humidityLabelEl = document.createElement("span");
    humidityLabelEl.className = "k1c-cfs-humidity-label";
    humidityLabelEl.textContent = "--%";
    humidityBadge.appendChild(humidityLabelEl);

    const tempBadge = document.createElement("div");
    tempBadge.className = "k1c-cfs-badge temperature";
    tempBadge.appendChild(createSvgPath("M14 14.76V5a2 2 0 0 0-4 0v9.76a4 4 0 1 0 4 0zM12 20a2 2 0 0 1-1-3.73V5a1 1 0 0 1 2 0v11.27A2 2 0 0 1 12 20z"));
    tempLabelEl = document.createElement("span");
    tempLabelEl.className = "k1c-cfs-temp-label";
    tempLabelEl.textContent = "--C";
    tempBadge.appendChild(tempLabelEl);
    const right = document.createElement("div");
    right.style.display = "flex";
    right.style.gap = "8px";
    right.style.alignItems = "center";
    if (frontend === "fluidd") {
      right.className = "col col-auto align-self-center";
    } else {
      right.className = "d-flex align-center";
    }
    right.appendChild(humidityBadge);
    right.appendChild(tempBadge);
    content.appendChild(right);

    toolbar.appendChild(content);

    const body = document.createElement("div");
    body.className = frontend === "fluidd" ? "v-card__text k1c-cfs-card-body" : "k1c-cfs-card-body";
    body.appendChild(buildRoot());

    card.appendChild(toolbar);
    card.appendChild(body);
    return card;
  }

  function getPausedCfsFallbackSlots() {
    let saved = [];
    try { saved = JSON.parse(window.localStorage.getItem("k1c_cfs_last_slots") || "[]"); } catch (e) {}
    if (!Array.isArray(saved) || !saved.length) return [];
    return saved.map(function (s) {
      return Object.assign({}, s, { selected: false, cfs_paused: nexuspPaused });
    });
  }

  function buildStandaloneHolderSlot() {
    let cachedHolder = null;
    try { cachedHolder = JSON.parse(window.localStorage.getItem("k1c_cfs_holder_cache") || "null"); } catch (e) {}
    let hTypeRaw = String((cachedHolder && cachedHolder.type) || "").trim().toUpperCase();
    let hNameRaw = String((cachedHolder && cachedHolder.name) || "").trim();
    const hVendorRaw = String((cachedHolder && cachedHolder.vendor) || "").trim();
    if (hTypeRaw && hTypeRaw !== "NONE" && hTypeRaw !== "-1") {
      if (!hNameRaw && /\s|\+/.test(hTypeRaw)) {
        hNameRaw = String((cachedHolder && cachedHolder.type) || "").trim();
      }
      const mBase = hTypeRaw.match(/\b(PLA-CF|PETG-CF|PA-CF|PA6-CF|ABS-CF|ASA-CF|PET-CF|PPS-CF|PLA-SILK|PLA|PETG|ABS|ASA|TPU|PA|PC|PET|HIPS|PP|PVA|BVOH|PPS)\b/);
      if (mBase) hTypeRaw = mBase[1];
    }
    const hHasMat = hTypeRaw !== "" && hTypeRaw !== "NONE" && hTypeRaw !== "-1";
    const hColor = hHasMat ? normalizeColorHex(cachedHolder && cachedHolder.color) : "";
    const hStaged = !!(cachedHolder && Number(cachedHolder.spool_id) !== 0 && hHasMat);
    const anyCfsSelected = latestSlots.some(function (x) { return !x.is_holder && x.selected; });
    const hPresent = lllSensorInstalled ? (lllFilamentDetected || hStaged) : (nexuspPaused && !anyCfsSelected && (extFilamentDetected || hStaged));
    const hLoaded = lllSensorInstalled
      ? !!(lllFilamentDetected && extFilamentDetected && !anyCfsSelected && !activeLoadedCfsSlot)
      : !!(nexuspPaused && !anyCfsSelected && !activeLoadedCfsSlot && extFilamentDetected);
    return {
      slot: "EXT",
      display_label: "Spool Holder",
      is_holder: true,
      box_id: 0,
      material_index: -1,
      state: hLoaded ? 1 : 0,
      status: hLoaded ? (hHasMat ? "Ready" : "Loaded") : (hPresent ? "Standby" : "Empty"),
      present: hPresent,
      selected: hLoaded,
      rfid: hStaged ? "1" : "",
      spool_id: (cachedHolder && Number(cachedHolder.spool_id) > 0) ? Number(cachedHolder.spool_id) : 0,
      remaining_weight: (cachedHolder && Number(cachedHolder.rem_g) > 0) ? Number(cachedHolder.rem_g) : 0,
      type: hPresent ? (hHasMat ? hTypeRaw : "External") : "Empty",
      name: hHasMat ? hNameRaw : "",
      vendor: hVendorRaw,
      manufacturer: hVendorRaw,
      material_db_id: hHasMat ? inferMaterialDbId(hTypeRaw, hVendorRaw, hNameRaw) : "",
      color: (hPresent && hColor) ? hColor : "#64748b",
      temp_min: 0,
      temp_max: 0,
      used_material_length: 0,
      raw: {},
    };
  }

  window.__k1cForceRender = function () { render(latestSlots.filter(function (x) { return !x.is_holder; }), latestConnected); };
  function render(slots, connected) {
    if (!gridEl) return;

    let incoming = Array.isArray(slots) ? slots.slice() : [];
    if (activeLoadedCfsSlot) {
      incoming = incoming.map(function (x) {
        if (!x || x.is_holder) return x;
        return Object.assign({}, x, { selected: x.slot === activeLoadedCfsSlot });
      });
    }
    if (!incoming.some(function (x) { return x && x.is_holder; })) {
      incoming = [buildStandaloneHolderSlot()].concat(incoming);
    } else {
      var hBuilt = buildStandaloneHolderSlot();
      incoming = incoming.map(function (x) {
        // Keep nexusp's own holder data (box id, material code) for saving.
        return (x && x.is_holder) ? Object.assign({}, x, hBuilt, { slot: x.slot || "EXT", display_label: x.display_label || "Spool Holder", box_id: typeof x.box_id === "number" ? x.box_id : 0, raw: x.raw || {} }) : x;
      });
    }
    const liveCfs = incoming.filter(function (x) { return x && !x.is_holder && !x.cfs_paused; });
    const hasRealLiveCfs = liveCfs.some(function (x) {
      var t = String(x.type || "").trim().toUpperCase();
      return x.present && t !== "" && t !== "EMPTY" && t !== "UNASSIGNED";
    });
    if (connected && !nexuspPaused && hasRealLiveCfs) {
      try {
        window.localStorage.setItem("k1c_cfs_last_slots", JSON.stringify(liveCfs));
      } catch (e) {}
    } else if (nexuspPaused || !hasRealLiveCfs) {
      const pausedSlots = getPausedCfsFallbackSlots();
      if (pausedSlots.length) {
        const holderOnly = incoming.filter(function (x) { return x && x.is_holder; });
        incoming = holderOnly.concat(pausedSlots);
      } else if (!connected) {
        incoming = incoming.map(function (x) {
          return x.is_holder ? x : Object.assign({}, x, { present: false, selected: false, type: "Empty", cfs_paused: true });
        });
      }
    }
    latestSlots = incoming;
    latestConnected = !!connected;

    if (!selectedSlot || !latestSlots.some(function (slot) { return slot.slot === selectedSlot; })) {
      const active = latestSlots.find(function (slot) { return slot.selected; });
      selectedSlot = active ? active.slot : (latestSlots[0] ? latestSlots[0].slot : "");
    }

    const selectedSlotData = latestSlots.find(function (s) { return s.slot === selectedSlot; });
    const currentLoadedSlot = latestSlots.find(function (s) { return s.selected; });
    const currentLoadedSlotName = currentLoadedSlot ? currentLoadedSlot.slot : "";
    const targetSlotState = pendingAction
      ? latestSlots.find(function (s) { return s.slot === pendingAction.targetSlot; })
      : null;
    const previousSlotState = pendingAction && pendingAction.previousSelectedSlot
      ? latestSlots.find(function (s) { return s.slot === pendingAction.previousSelectedSlot; })
      : null;
    let actionLocked = !!pendingAction;

    if (pendingAction && pendingAction.source !== "holder") {
      const feedStillBusy = (typeof latestFeedState === "number" && latestFeedState >= 1 && latestFeedState <= 3)
        || ((typeof latestFeedState === "number" && latestFeedState >= 101 && latestFeedState <= 115)
          && (Date.now() - Number(latestFeedStateAt || 0) < 8000))
        || klipperMacroBusy;
      let completed = false;
      if (!feedStillBusy) {
        if (pendingAction.kind === "holder_machine") {
          completed = !(typeof latestFeedState === "number" && latestFeedState >= 1 && latestFeedState <= 3);
        } else if (pendingAction.kind === "retract") {
          completed = !!previousSlotState && !previousSlotState.selected;
        } else if (!pendingAction.targetSlot && pendingAction.source === "machine") {
          const anySelectedSlot = latestSlots.find(function (s) { return s.selected; });
          if (pendingAction.previousSelectedSlot) {
            completed = !!anySelectedSlot && (
              anySelectedSlot.slot !== pendingAction.previousSelectedSlot ||
              (Date.now() - Number(pendingAction.startedAt || 0) > 2500)
            );
          } else {
            completed = !!anySelectedSlot;
          }
        } else {
          completed = !!targetSlotState && targetSlotState.selected;
        }
      }
      if (completed) {
        actionSlot = "";
        pendingAction = null;
        actionLocked = false;
      }
    }

    gridEl.innerHTML = "";
    if (hasCfsBox) {
      if (nexuspPaused) {
        const holderItem = latestSlots.find(function (x) { return x.is_holder; });
        if (holderItem) selectedSlot = holderItem.slot;
      } else if (selectedSlot === "HOLDER" || (selectedSlot !== "EXT" && !latestSlots.some(function (x) { return x.slot === selectedSlot && x.present; }))) {
        const bestCfs = latestSlots.find(function (x) { return !x.is_holder && x.selected && x.present; })
          || latestSlots.find(function (x) { return !x.is_holder && x.present; })
          || latestSlots.find(function (x) { return !x.is_holder; });
        if (bestCfs) selectedSlot = bestCfs.slot;
      }
    }
    const showCfsGrid = (modOn(clusterModules.cfs_enabled)) && (hasCfsBox || getPausedCfsFallbackSlots().length > 0);
    gridEl.style.display = showCfsGrid ? "" : "none";
    const showHolder = (modOn(clusterModules.ext_spool_enabled));
    const holderWrapEl = document.getElementById("k1c-cfs-holder-wrap");
    if (holderWrapEl) {
      holderWrapEl.innerHTML = "";
      holderWrapEl.style.display = showHolder ? "" : "none";
      holderWrapEl.style.marginTop = showCfsGrid ? "10px" : "0";
      holderWrapEl.style.paddingTop = showCfsGrid ? "10px" : "0";
      holderWrapEl.style.borderTop = showCfsGrid ? "1px solid rgba(255,255,255,.08)" : "none";
    }
    const cardEl = document.getElementById(CARD_ID);
    if (cardEl) {
      cardEl.querySelectorAll(".k1c-cfs-badge").forEach(function (b) {
        b.style.display = hasCfsBox ? "" : "none";
      });
      const titleEl = cardEl.querySelector(".v-card__title span, .v-toolbar__title");
      if (titleEl && !hasCfsBox) titleEl.textContent = "Spool Holder";
    }
    if (configBtnEl) configBtnEl.style.display = hasCfsBox ? "" : "none";
    if (dbBtnEl) dbBtnEl.style.display = hasCfsBox ? "" : "none";

    latestSlots.forEach(function (slot) {
      const item = document.createElement("div");
      const isHolderInactive = false; item.className = "k1c-cfs-item" + ((selectedSlot === slot.slot && !isHolderInactive) ? " active" : "") + (!slot.present ? " empty" : ""); if (isHolderInactive) { item.style.opacity = "0.48"; item.style.filter = "saturate(0.75)"; }
      item.style.setProperty("--spool-color", normalizeColor(slot.color));
      if (slot.present) {
        item.onclick = function () {
          selectedSlot = slot.slot;
          render(latestSlots, latestConnected);
        };
      }

      const main = document.createElement("div");
      main.className = "k1c-cfs-main";

      const spool = document.createElement("div");
      spool.className = "k1c-cfs-spool";
      main.appendChild(spool);

      const info = document.createElement("div");
      info.className = "k1c-cfs-info";
      const channel = document.createElement("span");
      channel.className = "k1c-cfs-channel";
      channel.textContent = slot.display_label || ("Channel " + slot.slot);
      const type = document.createElement("span");
      type.className = "k1c-cfs-type";
      type.textContent = slot.is_holder ? (slot.type && slot.type !== "Empty" ? String(slot.type) : (window.__k1cI18n ? __k1cI18n.t("empty") : "Empty")) : (slot.present ? String(slot.type || (window.__k1cI18n ? __k1cI18n.t("unknown") : "Unknown")) : (window.__k1cI18n ? __k1cI18n.t("empty") : "Empty"));
      info.appendChild(channel);
      info.appendChild(type);
      var bnLabel = resolveSlotBrandAndName(slot);
      if (bnLabel) {
        var bnEl = document.createElement("div");
        bnEl.className = "k1c-cfs-brand-name";
        bnEl.style.cssText = "font-size:11px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;max-width:155px;";
        bnEl.title = bnLabel;
        bnEl.textContent = bnLabel;
        info.appendChild(bnEl);
      }
      var rem = computeSlotRemaining(slot);
      if (rem) {
        if (typeof item !== "undefined" && item && item.dataset) {
          item.dataset.rfidRem = rem.pct + "%" + (rem.grams != null ? " (~" + rem.grams + "g)" : "");
        }
        info.style.minWidth = "0";
        info.style.flex = "1";
        var remWrap = document.createElement("div");
        remWrap.style.cssText = "display:flex;flex-direction:column;gap:4px;margin-top:5px;width:100%;font-size:11px;color:#b8c0cc;";
        var lbl = document.createElement("span");
        lbl.style.cssText = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2;";
        var prefix = rem.source ? (rem.source + " · ") : (rem.hasRfid ? "RFID · " : "");
        lbl.textContent = prefix + rem.pct + "%" + (rem.grams != null ? " (" + (rem.source === "SM" ? "" : "~") + rem.grams + "g)" : "");
        var bar = document.createElement("div");
        bar.style.cssText = "width:100%;height:7px;border-radius:999px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.08);overflow:hidden;";
        var fill = document.createElement("div");
        fill.style.cssText = "height:100%;border-radius:999px;transition:width .25s ease;width:" + rem.pct + "%;background:" + (rem.pct <= 15 ? "#ff6b6b" : normalizeColor(slot.color)) + ";";
        bar.appendChild(fill);
        remWrap.appendChild(lbl);
        remWrap.appendChild(bar);
        info.appendChild(remWrap);
      }
      main.appendChild(info);

      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "k1c-cfs-edit-inline";
      const rfidReadOnly = isSlotRfid(slot);
      edit.title = rfidReadOnly ? "RFID (Nur Ansicht)" : "Edit";
      edit.disabled = !slot.present;
      edit.appendChild(createSvgPath(rfidReadOnly
        ? "M12 4.5C7 4.5 2.7 7.6 1 12c1.7 4.4 6 7.5 11 7.5s9.3-3.1 11-7.5c-1.7-4.4-6-7.5-11-7.5zM12 17c-2.8 0-5-2.2-5-5s2.2-5 5-5 5 2.2 5 5-2.2 5-5 5zm0-8c-1.7 0-3 1.3-3 3s1.3 3 3 3 3-1.3 3-3-1.3-3-3-3z"
        : "M3 17.2v4.5h4.5l11-11.1-4.5-4.5L3 17.2zm18.7-10.3c.4-.4.4-1 0-1.4l-3.1-3.1c-.4-.4-1-.4-1.4 0l-2.2 2.2 4.5 4.5 2.2-2.2z"));
      edit.onclick = function (event) {
        event.stopPropagation();
        if (!slot.present) return;
        openEditModal(slot);
      };

      item.appendChild(main);
      const slotIsPending = actionLocked && !!pendingAction && (
        pendingAction.targetSlot === slot.slot ||
        (pendingAction.source !== "holder" && pendingAction.previousSelectedSlot === slot.slot)
      );
      if (slotIsPending) {
        const spinner = document.createElement("div");
        spinner.className = "k1c-cfs-loading-dot";
        spinner.title = "Running";
        item.appendChild(spinner);
        var _tP = window.__k1cI18n ? __k1cI18n.t : function (k) { return k; };
        var phaseKey = "extruding";
        if (pendingAction && pendingAction.kind === "holder_machine") {
          if (latestFeedState === 1) phaseKey = "heating";
          else if (latestFeedState === 2) phaseKey = "extruding";
          else if (latestFeedState === 3) phaseKey = "finishing";
        } else if (pendingAction && pendingAction.kind === "lll_push") {
          phaseKey = "lll_push";
        } else if (pendingAction && pendingAction.kind === "lll_retract") {
          phaseKey = "lll_retract";
        } else if (pendingAction && pendingAction.kind === "retract") {
          phaseKey = "retracting";
        }
        var phaseTxt = _tP(phaseKey);
        if (!phaseTxt || phaseTxt === phaseKey) {
          phaseTxt = phaseKey === "lll_push" ? "LLL Feeding..." : (phaseKey === "lll_retract" ? "LLL Retracting..." : (phaseKey === "heating" ? "Heating..." : (phaseKey === "retracting" ? "Retracting..." : (phaseKey === "finishing" ? "Finishing..." : "Extruding..."))));
        }
        var phaseColor = phaseKey === "lll_push" ? "#22d3ee" : (phaseKey === "lll_retract" ? "#f472b6" : (phaseKey === "heating" ? "#fb923c" : (phaseKey === "retracting" ? "#c084fc" : (phaseKey === "finishing" ? "#2dd4bf" : "#60a5fa"))));
        spinner.style.background = phaseColor;
        spinner.style.boxShadow = "0 0 8px " + phaseColor;
        item.style.boxShadow = "inset 0 0 0 1.5px " + phaseColor + "99";
        const pBadge = document.createElement("span");
        pBadge.textContent = phaseTxt;
        pBadge.style.cssText = "position:absolute;top:7px;right:24px;font-size:10px;font-weight:700;color:" + phaseColor + ";letter-spacing:0.03em;line-height:1;pointer-events:none;";
        item.appendChild(pBadge);
      } else if (slot.selected) {
        const dot = document.createElement("div");
        dot.className = "k1c-cfs-loaded-dot";
        dot.title = window.__k1cI18n ? __k1cI18n.t("loaded_badge") : "Loaded";
        item.appendChild(dot);
        item.style.boxShadow = "inset 0 0 0 1.5px rgba(34, 197, 94, 0.75)";
        const badge = document.createElement("span");
        badge.textContent = window.__k1cI18n ? __k1cI18n.t("loaded_badge") : "Loaded";
        badge.style.cssText = "position:absolute;top:7px;right:24px;font-size:10px;font-weight:700;color:#4ade80;letter-spacing:0.03em;line-height:1;pointer-events:none;";
        item.appendChild(badge);
      }
      if (false && slot && slot.cfs_paused) {
        item.style.opacity = "0.42";
        item.style.filter = "grayscale(50%)";
        item.style.pointerEvents = "none";
        item.title = "CFS-C pausiert (Externer Spulenhalter / FLY-LLL Plus aktiv)";
      }
      item.appendChild(edit);
      if (slot.is_holder && holderWrapEl) {
        holderWrapEl.appendChild(item);
      } else {
        gridEl.appendChild(item);
      }
    });
    const isLoaded = !!(selectedSlotData && selectedSlotData.selected);
    const isPresent = !!(selectedSlotData && selectedSlotData.present);
    const isHolderSelected = !!(selectedSlotData && selectedSlotData.is_holder);
    const col1CollisionLock = !!(lllSensorInstalled && !nexuspPaused && lllFilamentDetected && !extFilamentDetected);
    // Without the FLY-LLL Plus: the Spool Holder is in use when the toolhead sensor
    // detects filament and no CFS-C slot is loaded (manually fed external spool).
    const holderSlotData = latestSlots.find(function (s) { return s.is_holder; });
    const holderInHead = !!(holderSlotData && holderSlotData.selected);
    const holderCanFeed = lllSensorInstalled
      ? !!(isHolderSelected && (isPresent || lllFilamentDetected) && !activeLoadedCfsSlot)
      : !!(isHolderSelected && nexuspPaused && !activeLoadedCfsSlot);
    const holderCanRetract = lllSensorInstalled
      ? !!(isHolderSelected && (isPresent || extFilamentDetected || lllFilamentDetected) && !activeLoadedCfsSlot)
      : !!(isHolderSelected && extFilamentDetected && holderInHead);
    const holderReady = holderCanRetract;
    // A CFS-C retract with an external filament in the head ends in FR0122
    // ("current material unknown"): retract it from the Spool Holder instead.
    const extInHeadNoLll = !lllSensorInstalled && holderInHead;
    const matrixBlock = isHolderSelected ? !holderReady : (col1CollisionLock || extInHeadNoLll);
    if (feedBtnEl) {
      const allowHolderFeed = holderCanFeed;
      feedBtnEl.disabled = actionLocked || !!actionSlot || (isHolderSelected && !allowHolderFeed);
      var feedIconEl = feedBtnEl.querySelector("svg");
      var feedTextEl = feedBtnEl.querySelector("span");
      var externalFeedPending = !!pendingAction
        && pendingAction.source === "machine"
        && pendingAction.kind !== "retract"
        && !pendingAction.targetSlot;
      if (feedIconEl) feedIconEl.style.display = externalFeedPending ? "none" : "";
      if (feedTextEl) {
        if (externalFeedPending) {
          feedTextEl.innerHTML = '<span class="k1c-cfs-action-loading"><span class="k1c-cfs-action-loading-dot"></span><span>Loading</span></span>';
        } else {
          var _t = window.__k1cI18n ? window.__k1cI18n.t : function (k) { return k === "switch" ? "Switch" : "Extrude"; };
          feedTextEl.textContent = (selectedSlotData && selectedSlotData.is_holder) ? _t("extrude") : ((isPresent && currentLoadedSlotName && !isLoaded) ? _t("switch") : _t("extrude"));
        }
      }
    }
    if (configBtnEl) configBtnEl.disabled = actionLocked;
    if (dbBtnEl) dbBtnEl.disabled = false;
    if (retractBtnEl) retractBtnEl.disabled = actionLocked || !!actionSlot || (isHolderSelected && !holderReady);

    updateStatus(connected);
    updateHumidity(latestHumidity, latestTemp);
  }

  async function pollHolderSensors() {
    try {
      const res = await queryKlipperObject("filament_switch_sensor%20lll_plus_sensor&filament_switch_sensor%20filament_sensor&gcode_macro%20_LLL_WATCHER_STATE&box&idle_timeout&extruder");
      const st = (res && res.result && res.result.status) || {};
      // Klipper also returns objects that do not exist, as an empty {}: test a
      // field, not the key, or a removed FLY-LLL Plus looks installed and empty
      // (Spool Holder greyed out and not editable).
      const has = function (key, field) {
        return !!st[key] && Object.prototype.hasOwnProperty.call(st[key], field);
      };
      const hasLll = (modOn(clusterModules.lll_plus_enabled)) && has("filament_switch_sensor lll_plus_sensor", "filament_detected");
      const lllDet = hasLll ? !!st["filament_switch_sensor lll_plus_sensor"].filament_detected : false;
      const extDet = has("filament_switch_sensor filament_sensor", "filament_detected")
        ? !!st["filament_switch_sensor filament_sensor"].filament_detected
        : false;
      const hasWatcher = has("gcode_macro _LLL_WATCHER_STATE", "nexusp_paused");
      // Without the FLY-LLL Plus watcher nexusp is never paused.
      const nPaused = hasWatcher
        ? (Number(st["gcode_macro _LLL_WATCHER_STATE"].nexusp_paused) === 1)
        : false;
      let detectedCfsSlot = "";
      const boxObj = st.box || {};
      ["1", "2", "3", "4"].forEach(function (bNum) {
        const tObj = boxObj["T" + bNum];
        const fil = tObj && typeof tObj.filament === "string" ? tObj.filament.trim().toUpperCase() : "";
        if (!detectedCfsSlot && ["A", "B", "C", "D"].indexOf(fil) >= 0) {
          detectedCfsSlot = bNum + fil;
        }
      });
      const idleState = (st.idle_timeout && st.idle_timeout.state) ? String(st.idle_timeout.state) : "";
      const extTemp = (st.extruder && typeof st.extruder.temperature === "number") ? st.extruder.temperature : 0;
      const extTarg = (st.extruder && typeof st.extruder.target === "number") ? st.extruder.target : 0;
      const kBusy = (idleState === "Printing") || (extTarg > 50 && Math.abs(extTarg - extTemp) > 4);
      if (hasLll !== lllSensorInstalled || lllDet !== lllFilamentDetected || extDet !== extFilamentDetected || nPaused !== nexuspPaused || detectedCfsSlot !== activeLoadedCfsSlot || kBusy !== klipperMacroBusy) {
        klipperMacroBusy = kBusy;
        const wasPaused = nexuspPaused;
        lllSensorInstalled = hasLll;
        lllFilamentDetected = lllDet;
        extFilamentDetected = extDet;
        nexuspPaused = nPaused;
        activeLoadedCfsSlot = detectedCfsSlot;
        if (!lllDet && !extDet && !(window.localStorage.getItem("k1c_cfs_holder_cache") || "").includes('"type"')) {
          try { window.localStorage.removeItem("k1c_cfs_holder_cache"); } catch (e) {}
        }
        if (wasPaused && !nexuspPaused && selectedSlot === "HOLDER") {
          const firstCfs = latestSlots.find(function (x) { return !x.is_holder && x.present; }) || latestSlots.find(function (x) { return !x.is_holder; });
          if (firstCfs) selectedSlot = firstCfs.slot;
        }
        let cachedHolder = null;
        try { cachedHolder = JSON.parse(window.localStorage.getItem("k1c_cfs_holder_cache") || "null"); } catch (e) {}
        const cType = String((cachedHolder && cachedHolder.type) || "").trim().toUpperCase();
        const cColor = cType ? normalizeColorHex(cachedHolder && cachedHolder.color) : "";
        const baseList = latestSlots.some(function (x) { return x.is_holder; })
          ? latestSlots
          : [buildStandaloneHolderSlot()].concat(latestSlots);
        latestSlots = baseList.map(function (item) {
          if (!item.is_holder) return item;
          const anyCfs = baseList.some(function (x) { return !x.is_holder && x.selected; });
          const hPresent = lllSensorInstalled ? (lllFilamentDetected || cType !== "") : (nexuspPaused && !anyCfs && (extFilamentDetected || cType !== ""));
          const hLoaded = lllSensorInstalled
            ? !!(lllFilamentDetected && extFilamentDetected && !anyCfs && !activeLoadedCfsSlot)
            : !!(nexuspPaused && !anyCfs && !activeLoadedCfsSlot && extFilamentDetected);
          const knownType = (item.type && item.type !== "Empty" && item.type !== "External") ? item.type : cType;
          const hasMat = knownType !== "";
          return Object.assign({}, item, {
            present: hPresent,
            state: hLoaded ? 1 : 0,
            status: hLoaded ? (hasMat ? "Ready" : "Loaded") : (hPresent ? "Standby" : "Empty"),
            selected: hLoaded,
            type: hPresent ? (hasMat ? knownType : "External") : "Empty",
            color: (hPresent && (cColor || (item.color && item.color !== "#64748b"))) ? (cColor || item.color) : "#64748b",
          });
        });
        render(latestSlots, latestConnected);
      }
    } catch (e) {}
  }

  function poll() {
    pollHolderSensors();
    if (latestConnected) requestBoxsInfo();
    else connectWs();
  }

  function startPolling() {
    if (timer) return;
    connectWs();
    poll();
    timer = window.setInterval(poll, POLL_MS);
    heartbeatTimer = window.setInterval(function () {
      if (latestConnected) sendJson({ ModeCode: "heart_beat" });
    }, HEARTBEAT_MS);

    // ADD THIS LINE HERE: Starts the CFS-C polling loop in the background
    window.setInterval(pollCfsCStatus, 2000);
  }


  function stopPolling() {
    if (!timer) return;
    window.clearInterval(timer);
    timer = null;
    if (heartbeatTimer) {
      window.clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (reconnectTimer) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (ws) {
      try { ws.close(); } catch (error) {}
      ws = null;
    }
  }

  function ensurePanelCard() {
    let card = document.getElementById(CARD_ID);
    if (card) {
      root = document.getElementById(ROOT_ID) || root;
      gridEl = root ? root.querySelector(".k1c-cfs-grid") : gridEl;
      humidityLabelEl = card.querySelector(".k1c-cfs-humidity-label") || humidityLabelEl;
      tempLabelEl = card.querySelector(".k1c-cfs-temp-label") || tempLabelEl;
      return card;
    }
    return buildPanelCard();
  }

  function findDashboardColumn() {
    // 1. MAINSAlL PFAD: Sucht die bekannte Klasse
    const mainsailTemp = document.querySelector("main .temperature-panel");
    if (mainsailTemp) {
      const col = mainsailTemp.closest(".col");
      if (col) return { column: col, after: mainsailTemp };
    }

    // 2. FLUIDD PATH: Search for EVERY card on the dashboard that contains a chart.
    // Da die Temperaturen die einzige Karte mit einem Diagramm im Hauptbereich sind, greift das unfehlbar!
    const fluiddChartCard = document.querySelector("main .f-card:has(.apexcharts-canvas)") || 
                            document.querySelector("main .v-card:has(canvas)") ||
                            document.querySelector("main .f-card:has(canvas)");
                            
    if (fluiddChartCard) {
      const col = fluiddChartCard.closest(".col, .v-col, .flex-column, [class*='col']");
      if (col) return { column: col, after: fluiddChartCard };
    }

    // 3. BOMBENFESTER FALLBACK: Die mittlere/erste Spalte im Grid
    const firstColumn = document.querySelector("main .col, main .v-col");
    if (firstColumn) {
      return { column: firstColumn, after: null };
    }

    return null;
  }

  function mountInDashboard() {
    if (!isDashboardRoute()) {
      unmountPanel();
      return false;
    }
    const target = findDashboardColumn();
    if (!target || !target.column) return false;
    const card = ensurePanelCard();
    if (card.parentElement !== target.column) {
      if (target.after && target.after.parentElement === target.column) {
        target.after.insertAdjacentElement("afterend", card);
      } else {
        target.column.appendChild(card);
      }
    }
    const floatWrap = document.getElementById(FLOAT_ID);
    if (floatWrap) floatWrap.remove();
    if (typeof window.__k1cTriggerSmBanner === 'function') window.__k1cTriggerSmBanner();
    return true;
  }

  function showFloatingFallback() {
    if (!isDashboardRoute()) {
      unmountPanel();
      return;
    }
    if (mountInDashboard()) return;
    let wrap = document.getElementById(FLOAT_ID);
    const card = ensurePanelCard();
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = FLOAT_ID;
      const shell = document.createElement("div");
      shell.className = CARD_ID + "-shell";
      wrap.appendChild(shell);
      document.body.appendChild(wrap);
    }
    const shell = wrap.firstElementChild;
    if (shell && card.parentElement !== shell) shell.appendChild(card);
  }

  function ensureMounted() {
    if (!isDashboardRoute()) {
      unmountPanel();
      return false;
    }
    return mountInDashboard();
  }

  function watchLayout() {
    if (observer) observer.disconnect();
    observer = new MutationObserver(function () {
      ensureMounted();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function scheduleFallback() {
    if (floatTimer) window.clearTimeout(floatTimer);
    floatTimer = window.setTimeout(function () {
      if (!ensureMounted()) showFloatingFallback();
    }, FLOAT_AFTER_MS);
  }

  function init() {
    ensurePanelCard();
    ensureMounted();
    watchLayout();
    scheduleFallback();
    startPolling();
    window.setInterval(function () {
      ensureMounted();
    }, RETRY_MS);
  }

  window.setTimeout(init, 800);
  window.addEventListener("beforeunload", function () {
    stopPolling();
    closeModal();
  });

  // =========================================================================
  // CORRECTLY POSITIONED: The CFS-C Live Status Bar (Globally accessible)
  // =========================================================================
  let cfsIsMoving = false;
  let nexuspPausedUntil = 0;

  function pollCfsCStatus() {
    if (typeof nexuspPaused !== 'undefined' && nexuspPaused) return;
    if (Date.now() < nexuspPausedUntil) return;
    const urlDb = "/nexusp-api/server/database/item?namespace=color_box&key=box_info";
    const urlKlipper = "/printer/objects/query?idle_timeout";

    Promise.all([
      fetch(urlDb).then(r => {
        if (!r.ok) {
          if (r.status === 502 || r.status === 503 || r.status === 504) {
            nexuspPausedUntil = Date.now() + 60000;
          }
          throw new Error("nexusp offline (" + r.status + ")");
        }
        nexuspPausedUntil = 0;
        return r.json();
      }),
      fetch(urlKlipper).then(r => r.json())
    ])
    .then(([dbData, klipperData]) => {
      if (!dbData.result || !dbData.result.value || !dbData.result.value.T1) return;
      if (Array.isArray(dbData.result.value.T1.list)) {
        var prevJson = JSON.stringify(latestBoxInfoList);
        latestBoxInfoList = dbData.result.value.T1.list;
        if (!hasCfsBox || prevJson !== JSON.stringify(latestBoxInfoList)) {
          hasCfsBox = true;
          render(latestSlots, latestConnected);
        }
      }
      if (!klipperData.result || !klipperData.result.status || !klipperData.result.status.idle_timeout) return;

      // -> REACTIVE FIX FOR VUE.JS: 
      // Whenever new live data arrives, enforce the card title!
      // This permanently overrides the stubborn Vue template value.
      const panelTitle = document.querySelector(".k1c-cfs-panel-card .v-card__title span, .k1c-cfs-panel-card .v-toolbar__title, .k1c-cfs-panel-card h2");
      if (panelTitle && panelTitle.textContent !== "CFS-C") {
        panelTitle.textContent = "CFS-C";
      }

      const boxes = dbData.result.value;
      const currentFilamentState = boxes.T1.filament || "";
      const klipperState = klipperData.result.status.idle_timeout.state || "";

      latestHumidity = boxes.T1.humidity || 0;
      latestTemp = boxes.T1.temperature || 0;
      latestConnected = true;

      // 1. MOTION DETECTION (Once Klipper is operational)
      if (klipperState === "Printing") {
        cfsIsMoving = true;
      }

      // 2. COMPLETION TRIGGER (Once Klipper returns to a stable "Ready" state)
      if (cfsIsMoving && klipperState === "Ready") {
        
        // We determine whether the action was successful, based on the original state of the add-on
        // pendingAction keeps track of whether we pressed "feed" or "retract"
        const currentAction = (pendingAction && pendingAction.type) ? pendingAction.type : "";
        let isActionDone = false;

        if (currentAction === "feed") {
          // During loading, the filament must be present (i.e., not None)
          if (currentFilamentState !== "None" && currentFilamentState !== "") {
            isActionDone = true;
          }
        } else if (currentAction === "retract") {
          // When unloading, the filament MUST be completely removed (i.e., set to None)
          if (currentFilamentState === "None" || currentFilamentState === "") {
            isActionDone = true;
          }
        } else {
          // Fallback for machine-triggered changes
          isActionDone = true;
        }

        if (isActionDone) {
          console.log("-> TRIGGER SUCCESSFUL: CFS-C " + currentAction + " finished! Unlock UI.");
          cfsIsMoving = false;
          pendingAction = null;     
          actionSlot = "";          
          latestFeedState = 0;      
          latestFeedStateAt = Date.now();
          
          if (typeof render === "function") {
            render(latestSlots || [], true);
          }
        }
      }
    })
    .catch(err => {});
  }
})();
// Is the CFS-C in use (as opposed to the external spool)? The previous check looked
// for CFS_MAP_TOOL / BOX_GO_TO_EXTRUDER / BOX_START_PRINT, which K1 Max 2025 firmware
// does not have, so it always answered "no" and Map & Print never auto-opened.
window.__isCfsNexusActive = async function() {
  try {
    const r = await fetch("/printer/objects/query?gcode_macro%20_LLL_WATCHER_STATE&filament_switch_sensor%20lll_plus_sensor&box=state");
    const st = ((await r.json()).result || {}).status || {};
    const watcher = st["gcode_macro _LLL_WATCHER_STATE"];
    if (watcher && Number(watcher.nexusp_paused) === 1) return false;   // nexusp paused: external spool mode
    const lll = st["filament_switch_sensor lll_plus_sensor"];
    if (lll && lll.filament_detected) return false;                     // filament in the FLY-LLL Plus
    const boxState = String((st.box && st.box.state) || "").toLowerCase();
    if (!boxState) return true;
    return boxState === "connect" || boxState === "connected" || boxState === "online";
  } catch (e) {
    return true;
  }
};
var _ms=document.createElement("script");_ms.src="k1c-cfs-map.js?v="+Date.now();document.head.appendChild(_ms);
document.addEventListener("click", function(e) {
  var btn = e.target && e.target.closest ? e.target.closest("button") : null;
  if (btn && /Map\s*&\s*Print/i.test(btn.textContent || "")) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (typeof window.openMapAndPrintModal === "function") window.openMapAndPrintModal("");
  }
}, true);

if (!window.__cfsAutoMapPoller) {
  window.__cfsAutoMapPoller = setInterval(async function() {
    try {
      if (document.getElementById("cfs-map-print-modal")) return;
      const r = await fetch("/printer/objects/query?gcode_macro%20_CFS_MAP_STATE");
      const j = await r.json();
      const st = (((j.result || {}).status || {})["gcode_macro _CFS_MAP_STATE"]) || {};
      if (Number(st.awaiting) === 1 && st.filename) {
        const active = typeof window.__isCfsNexusActive !== "function" || await window.__isCfsNexusActive();
        if (!active) {
          const gateMode = localStorage.getItem("cfs_auto_map_mode") || (localStorage.getItem("cfs_auto_map_modal") === "0" ? "mismatch" : "always");
          if (gateMode === "off") {
            await fetch("/printer/gcode/script", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ script: "_CFS_CONFIRM_MAP" })
            });
            return;
          }
          if (gateMode === "mismatch") {
            try {
              const mr = await fetch("/server/files/metadata?filename=" + encodeURIComponent(st.filename));
              const mj = await mr.json();
              const meta = mj.result || {};
              const types = meta.filament_type ? String(meta.filament_type).replace(/[\[\]"]/g, "").split(/[;,]+/).map(x => x.trim().toUpperCase()).filter(Boolean) : [];
              const usedArr = Array.isArray(meta.filament_used_g) ? meta.filament_used_g : [];
              const activeCount = usedArr.length ? usedArr.filter(g => Number(g) > 0).length : Math.max(types.length, 1);
              let ch = null; try { ch = JSON.parse(localStorage.getItem("k1c_cfs_holder_cache") || "null"); } catch (e) {}
              const hType = String((ch && ch.type) || "").trim().toUpperCase();
              const reqType = (types[0] || "").replace(/[^A-Z0-9]/g, "");
              const extNorm = hType.replace(/[^A-Z0-9]/g, "");
              const parseHex6 = (c) => {
                const h = String(c || "").replace(/^#/, "").trim().toUpperCase();
                return /^[0-9A-F]{6}$/.test(h) ? h : "";
              };
              const reqCols = Array.isArray(meta.filament_colors)
                ? meta.filament_colors
                : (meta.filament_colors ? String(meta.filament_colors).split(/[;,]+/) : []);
              const reqHex = parseHex6(reqCols[0]);
              const extHex = parseHex6(ch && ch.color);
              let colorMatch = true;
              if (reqHex && extHex) {
                const dr = parseInt(reqHex.slice(0,2),16) - parseInt(extHex.slice(0,2),16);
                const dg = parseInt(reqHex.slice(2,4),16) - parseInt(extHex.slice(2,4),16);
                const db = parseInt(reqHex.slice(4,6),16) - parseInt(extHex.slice(4,6),16);
                colorMatch = (dr*dr + dg*dg + db*db) <= 3600;
              }
              const matMatch = !reqType || !extNorm || extNorm === "EXTERNAL" || reqType.startsWith(extNorm) || extNorm.startsWith(reqType);
              const isSingleMatch = activeCount <= 1 && matMatch && colorMatch;
              if (isSingleMatch) {
                window.__cfsAutoMapOpenFor = st.filename;
                await fetch("/printer/gcode/script", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ script: "SET_GCODE_VARIABLE MACRO=_CFS_EXT_PRINT VARIABLE=active VALUE=1\n_CFS_CONFIRM_MAP" })
                });
                return;
              }
            } catch (e) {}
          }
          if (window.__cfsAutoMapOpenFor !== st.filename && typeof window.openMapAndPrintModal === "function") {
            window.__cfsAutoMapOpenFor = st.filename;
            window.openMapAndPrintModal(st.filename, true);
          }
          return;
        }
        const _gm = localStorage.getItem("cfs_auto_map_mode") || (localStorage.getItem("cfs_auto_map_modal") === "0" ? "mismatch" : "always");
        if (_gm === "off") {
          window.__cfsAutoMapOpenFor = st.filename;
          await fetch("/printer/gcode/script", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ script: "_CFS_CONFIRM_MAP" }) });
          return;
        }
        if (_gm === "mismatch") {
          try {
            const cr = await fetch("/cfs-gate/check?filename=" + encodeURIComponent(st.filename), { cache: "no-store" });
            if (cr.ok) {
              const cd = await cr.json();
              if (cd && cd.match === true) {
                window.__cfsAutoMapOpenFor = st.filename;
                await fetch("/printer/gcode/script", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ script: "SAVE_VARIABLE VARIABLE=cfs_auto_map VALUE=0\n_CFS_CONFIRM_MAP" })
                });
                return;
              }
            }
            // Kein CFS-C Treffer -> pruefe geparkten Spool Holder (1-farbiges Matching)
            let ch = null; try { ch = JSON.parse(localStorage.getItem("k1c_cfs_holder_cache") || "null"); } catch (e) {}
            const hType = String((ch && ch.type) || "").trim().toUpperCase();
            if (hType && hType !== "NONE" && hType !== "-1" && hType !== "EMPTY") {
              const mr = await fetch("/server/files/metadata?filename=" + encodeURIComponent(st.filename));
              const mj = await mr.json();
              const meta = mj.result || {};
              const types = meta.filament_type ? String(meta.filament_type).replace(/[\[\]"]/g, "").split(/[;,]+/).map(x => x.trim().toUpperCase()).filter(Boolean) : [];
              const usedArr = Array.isArray(meta.filament_used_g) ? meta.filament_used_g : [];
              const activeCount = usedArr.length ? usedArr.filter(g => Number(g) > 0).length : Math.max(types.length, 1);
              const reqType = (types[0] || "").replace(/[^A-Z0-9]/g, "");
              const extNorm = hType.replace(/[^A-Z0-9]/g, "");
              const parseHex6 = (c) => {
                const h = String(c || "").replace(/^#/, "").trim().toUpperCase();
                return /^[0-9A-F]{6}$/.test(h) ? h : "";
              };
              const reqCols = Array.isArray(meta.filament_colors) ? meta.filament_colors : (meta.filament_colors ? String(meta.filament_colors).split(/[;,]+/) : []);
              const reqHex = parseHex6(reqCols[0]);
              const extHex = parseHex6(ch && ch.color);
              let colorMatch = true;
              if (reqHex && extHex) {
                const dr = parseInt(reqHex.slice(0,2),16) - parseInt(extHex.slice(0,2),16);
                const dg = parseInt(reqHex.slice(2,4),16) - parseInt(extHex.slice(2,4),16);
                const db = parseInt(reqHex.slice(4,6),16) - parseInt(extHex.slice(4,6),16);
                colorMatch = (dr*dr + dg*dg + db*db) <= 3600;
              }
              const matMatch = !reqType || !extNorm || extNorm === "EXTERNAL" || reqType.startsWith(extNorm) || extNorm.startsWith(reqType);
              if (activeCount <= 1 && matMatch && colorMatch) {
                window.__cfsAutoMapOpenFor = st.filename;
                await fetch("/printer/gcode/script", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ script: "SET_GCODE_VARIABLE MACRO=_CFS_EXT_PRINT VARIABLE=active VALUE=1\n_CFS_CONFIRM_MAP" })
                });
                return;
              }
            }
          } catch (e) {}
        }
        if (window.__cfsAutoMapOpenFor !== st.filename && typeof window.openMapAndPrintModal === "function") {
          window.__cfsAutoMapOpenFor = st.filename;
          window.openMapAndPrintModal(st.filename, true);
        }
      } else {
        window.__cfsAutoMapOpenFor = "";
      }
    } catch (e) {}
  }, 1200);
}

if (!window.__cfsAutoMapInitSynced) {
  window.__cfsAutoMapInitSynced = true;
  setTimeout(async function() {
    try {
      const active = typeof window.__isCfsNexusActive !== "function" || await window.__isCfsNexusActive();
      if (!active) return;
      const want = localStorage.getItem("cfs_auto_map_modal") !== "0" ? 1 : 0;
      const r = await fetch("/printer/objects/query?save_variables");
      const j = await r.json();
      const vars = (((j.result || {}).status || {}).save_variables || {}).variables || {};
      if (Number(vars.cfs_auto_map || 0) !== want) {
        await fetch("/printer/gcode/script", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ script: `SAVE_VARIABLE VARIABLE=cfs_auto_map VALUE=${want}` })
        });
      }
    } catch (e) {}
  }, 2500);
}

// Should a print start open Map & Print first? Uses the 3-way switch next to the
// Map button: "always", "mismatch" (only if the loaded CFS-C filaments do not match
// the G-code) or "off". Never when the CFS-C is not active (external spool).
window.__cfsShouldOpenMap = async function(fn) {
  const mode = localStorage.getItem("cfs_auto_map_mode") || (localStorage.getItem("cfs_auto_map_modal") === "0" ? "mismatch" : "always");
  if (mode === "off") return false;
  if (typeof window.__isCfsNexusActive !== "function" || (await window.__isCfsNexusActive())) {
    if (mode !== "mismatch") return true;
    try {
      const cr = await fetch("/cfs-gate/check?filename=" + encodeURIComponent(fn), { cache: "no-store" });
      if (cr.ok) {
        const cd = await cr.json();
        if (cd && cd.match === true) return false;
      }
      // Kein CFS-C Treffer -> pruefe geparkten Spool Holder (Cache + Live /api/ext_spool)
      let ch = null; try { ch = JSON.parse(localStorage.getItem("k1c_cfs_holder_cache") || "null"); } catch (e) {}
      if (!ch || !ch.type || String(ch.type).toUpperCase() === "EMPTY") {
        const er = await fetch("/api/ext_spool", { cache: "no-store" }).catch(() => null);
        if (er && er.ok) {
          const ed = await er.json();
          const es = ed && ed.ext_spool;
          if (es && es.type) ch = { type: es.type || "", color: es.color || "" };
        }
      }
      const hType = String((ch && ch.type) || "").trim().toUpperCase();
      if (hType && hType !== "NONE" && hType !== "-1" && hType !== "EMPTY") {
        const [mr, gr] = await Promise.all([
          fetch("/server/files/metadata?filename=" + encodeURIComponent(fn), { cache: "no-store" }),
          fetch("/server/files/gcodes/" + fn.split("/").map(encodeURIComponent).join("/"), { headers: { Range: "bytes=0-1024" }, cache: "no-store" })
        ]);
        const meta = ((await mr.json()).result) || {};
        const gtxt = await gr.text();
        const mFil = gtxt.match(/^;\s*filament:\s*([0-9,\s]+)/m);
        const activeIds = mFil ? mFil.slice(1, 2).join("").split(",").map(x => x.trim()).filter(Boolean) : [];
        const activeCount = activeIds.length ? activeIds.length : 1;
        const firstIdx = activeIds.length && Number(activeIds.slice(0, 1).join("")) > 0 ? Number(activeIds.slice(0, 1).join("")) - 1 : 0;
        const types = meta.filament_type ? String(meta.filament_type).replace(/[\[\]"]/g, "").split(/[;,]+/).map(x => x.trim().toUpperCase()).filter(Boolean) : [];
        const reqType = (types[firstIdx] || types[0] || "").replace(/[^A-Z0-9]/g, "");
        const extNorm = hType.replace(/[^A-Z0-9]/g, "");
        const parseHex6 = (c) => {
          const h = String(c || "").replace(/^#/, "").trim().toUpperCase();
          return /^[0-9A-F]{6}$/.test(h) ? h : "";
        };
        const rawColorStr = meta.filament_color || meta.filament_colors || "";
        const reqCols = Array.isArray(rawColorStr) ? rawColorStr : String(rawColorStr).split(/[;,]+/);
        const reqHex = parseHex6(reqCols[firstIdx] || reqCols[0]);
        const extHex = parseHex6(ch && ch.color);
        let colorMatch = true;
        if (reqHex && extHex) {
          const dr = parseInt(reqHex.slice(0,2),16) - parseInt(extHex.slice(0,2),16);
          const dg = parseInt(reqHex.slice(2,4),16) - parseInt(extHex.slice(2,4),16);
          const db = parseInt(reqHex.slice(4,6),16) - parseInt(extHex.slice(4,6),16);
          colorMatch = (dr*dr + dg*dg + db*db) <= 3600;
        }
        const matMatch = !reqType || !extNorm || extNorm === "EXTERNAL" || reqType.startsWith(extNorm) || extNorm.startsWith(reqType);
        if (activeCount <= 1 && matMatch && colorMatch) {
          await fetch("/printer/gcode/script", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ script: "SET_GCODE_VARIABLE MACRO=_CFS_EXT_PRINT VARIABLE=active VALUE=1" })
          });
          return false;
        }
      }
    } catch (e) {}
    return true;
  }
  if (typeof window.__isCfsNexusActive === "function" && !(await window.__isCfsNexusActive())) {
    if (mode !== "mismatch") return true;
    try {
      const mr = await fetch("/server/files/metadata?filename=" + encodeURIComponent(fn));
      const mj = await mr.json();
      const meta = mj.result || {};
      const types = meta.filament_type ? String(meta.filament_type).replace(/[\[\]"]/g, "").split(/[;,]+/).map(x => x.trim().toUpperCase()).filter(Boolean) : [];
      const usedArr = Array.isArray(meta.filament_used_g) ? meta.filament_used_g : [];
      const activeCount = usedArr.length ? usedArr.filter(g => Number(g) > 0).length : Math.max(types.length, 1);

      let ch = null;
      try { ch = JSON.parse(localStorage.getItem("k1c_cfs_holder_cache") || "null"); } catch (e) {}

      let extLoaded = false;
      if (!ch || (!ch.type && !ch.color)) {
        try {
          const spoolHost = window.location.hostname || "192.168.178.191";
          const er = await fetch("http://" + spoolHost + ":8088/api/ext_spool", { cache: "no-store" });
          if (er.ok) {
            const ed = await er.json();
            const es = ed && ed.ext_spool;
            if (es && (Number(es.prev_spool_id) > 0 || Number(es.rem_g) > 0)) {
              extLoaded = true;
              ch = { type: es.type || "", color: es.color || "" };
            }
          }
        } catch (e) {}
      }

      const hType = String((ch && ch.type) || "").trim().toUpperCase();
      const reqType = (types[0] || "").replace(/[^A-Z0-9]/g, "");
      const extNorm = hType.replace(/[^A-Z0-9]/g, "");
      const parseHex6 = (c) => {
        const h = String(c || "").replace(/^#/, "").trim().toUpperCase();
        return /^[0-9A-F]{6}$/.test(h) ? h : "";
      };
      const reqCols = Array.isArray(meta.filament_colors)
        ? meta.filament_colors
        : (meta.filament_colors ? String(meta.filament_colors).split(/[;,]+/) : []);
      const reqHex = parseHex6(reqCols[0]);
      const extHex = parseHex6(ch && ch.color);
      let colorMatch = true;
      if (reqHex && extHex) {
        const dr = parseInt(reqHex.slice(0,2),16) - parseInt(extHex.slice(0,2),16);
        const dg = parseInt(reqHex.slice(2,4),16) - parseInt(extHex.slice(2,4),16);
        const db = parseInt(reqHex.slice(4,6),16) - parseInt(extHex.slice(4,6),16);
        colorMatch = (dr*dr + dg*dg + db*db) <= 3600;
      }
      const matMatch = !reqType || !extNorm || extNorm === "EXTERNAL" || reqType.endsWith(extNorm) || extNorm.endsWith(reqType) || reqType.startsWith(extNorm) || extNorm.startsWith(reqType);
      const isSingleMatch = activeCount <= 1 && matMatch && colorMatch;

      // Harte Sperre: Bei belegtem Spulenhalter im Mismatch-Modus nicht auf CFS-Einschub/Dialog eskalieren,
      // wenn der Job zum eingelegten Spulenhalter passt.
      if (extLoaded && isSingleMatch) return false;

      return !isSingleMatch;
    } catch (e) {
      return true;
    }
  }
  if (mode !== "mismatch") return true;
  try {
    // On a match, the material editor has already sent the BOX_MODIFY_TN mapping to Klipper.
    const gateBase = window.location.protocol + "//" + window.location.hostname + ":8088";
    const r = await fetch(gateBase + "/cfs-gate/check?filename=" + encodeURIComponent(fn), { cache: "no-store" });
    if (r.ok) {
      const d = await r.json();
      if (d && d.match === true) return false;
    }
    // Kein CFS-C Treffer -> pruefe geparkten Spool Holder (Cache + Live /api/ext_spool Fallback)
    let ch = null; try { ch = JSON.parse(localStorage.getItem("k1c_cfs_holder_cache") || "null"); } catch (e) {}
    if (!ch || !ch.type || String(ch.type).toUpperCase() === "EMPTY") {
      try {
        const er = await fetch(gateBase + "/api/ext_spool", { cache: "no-store" });
        if (er.ok) {
          const ed = await er.json();
          const es = ed && ed.ext_spool;
          if (es && es.type) ch = { type: es.type || "", color: es.color || "" };
        }
      } catch (e) {}
    }
    const hType = String((ch && ch.type) || "").trim().toUpperCase();
    if (hType && hType !== "NONE" && hType !== "-1" && hType !== "EMPTY") {
      const [mr, gr] = await Promise.all([
        fetch("/server/files/metadata?filename=" + encodeURIComponent(fn), { cache: "no-store" }),
        fetch("/server/files/gcodes/" + fn.split("/").map(encodeURIComponent).join("/"), { headers: { Range: "bytes=0-1024" }, cache: "no-store" })
      ]);
      const meta = ((await mr.json()).result) || {};
      const gtxt = await gr.text();
      const mFil = gtxt.match(/^;\s*filament:\s*([0-9,\s]+)/m);
      const activeIds = mFil ? mFil.slice(1, 2).join("").split(",").map(x => x.trim()).filter(Boolean) : [];
      const activeCount = activeIds.length ? activeIds.length : 1;
      const firstIdx = activeIds.length && Number(activeIds.slice(0, 1).join("")) > 0 ? Number(activeIds.slice(0, 1).join("")) - 1 : 0;
      const types = meta.filament_type ? String(meta.filament_type).replace(/[\[\]"]/g, "").split(/[;,]+/).map(x => x.trim().toUpperCase()).filter(Boolean) : [];
      const reqType = (types[firstIdx] || types[0] || "").replace(/[^A-Z0-9]/g, "");
      const extNorm = hType.replace(/[^A-Z0-9]/g, "");
      const parseHex6 = (c) => {
        const h = String(c || "").replace(/^#/, "").trim().toUpperCase();
        return /^[0-9A-F]{6}$/.test(h) ? h : "";
      };
      const rawColorStr = meta.filament_color || meta.filament_colors || "";
      const reqCols = Array.isArray(rawColorStr) ? rawColorStr : String(rawColorStr).split(/[;,]+/);
      const reqHex = parseHex6(reqCols[firstIdx] || reqCols[0]);
      const extHex = parseHex6(ch && ch.color);
      let colorMatch = true;
      if (reqHex && extHex) {
        const dr = parseInt(reqHex.slice(0,2),16) - parseInt(extHex.slice(0,2),16);
        const dg = parseInt(reqHex.slice(2,4),16) - parseInt(extHex.slice(2,4),16);
        const db = parseInt(reqHex.slice(4,6),16) - parseInt(extHex.slice(4,6),16);
        colorMatch = (dr*dr + dg*dg + db*db) <= 3600;
      }
      const matMatch = !reqType || !extNorm || extNorm === "EXTERNAL" || reqType.startsWith(extNorm) || extNorm.startsWith(reqType);
      if (activeCount <= 1 && matMatch && colorMatch) {
        await fetch("/printer/gcode/script", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ script: "SET_GCODE_VARIABLE MACRO=_CFS_EXT_PRINT VARIABLE=active VALUE=1" })
        });
        return false;
      }
    }
  } catch (e) {}
  return true;
};

if (!window.__cfsStartInterceptorInstalled) {
  window.__cfsStartInterceptorInstalled = true;

  // The original send() below does not pass through this wrapper again, so no
  // "bypass once" flag is needed (one used to stay set and skip the next print).
  const shouldInterceptPrint = (fn) => window.__cfsShouldOpenMap(fn);

  const origSend = WebSocket.prototype.send;
  WebSocket.prototype.send = function(data) {
    try {
      if (typeof data === "string" && data.indexOf("printer.print.start") !== -1) {
        const msg = JSON.parse(data);
        if (msg && msg.method === "printer.print.start" && msg.params && msg.params.filename) {
          const fn = msg.params.filename;
          const ws = this;
          shouldInterceptPrint(fn).then((yes) => {
            if (yes && typeof window.openMapAndPrintModal === "function") {
              window.openMapAndPrintModal(fn, false);
            } else {
              origSend.call(ws, data);
            }
          });
          return;
        }
      }
      if (typeof data === "string" && data.indexOf("SDCARD_PRINT_FILE") !== -1) {
        const msg = JSON.parse(data);
        const sc = (msg && msg.params && msg.params.script) || "";
        const m = sc.match(/SDCARD_PRINT_FILE\s+FILENAME="?([^"\n]+)"?/i);
        if (msg && msg.method === "printer.gcode.script" && m) {
          const fn = m.slice(1, 2).join("").trim();
          const ws = this;
          shouldInterceptPrint(fn).then((yes) => {
            if (yes && typeof window.openMapAndPrintModal === "function") {
              window.openMapAndPrintModal(fn, false);
            } else {
              origSend.call(ws, data);
            }
          });
          return;
        }
      }
    } catch (e) {}
    return origSend.apply(this, arguments);
  };
}

if (!window.__cfsHttpStartInterceptor) {
  window.__cfsHttpStartInterceptor = true;
  const extractFnFromUrl = (u) => {
    try {
      const urlObj = new URL(u, window.location.origin);
      if (urlObj.pathname.indexOf("/printer/print/start") !== -1) {
        return urlObj.searchParams.get("filename") || "";
      }
    } catch (e) {}
    return "";
  };

  const origFetch = window.fetch;
  window.fetch = async function(input, init) {
    try {
      const urlStr = typeof input === "string" ? input : (input && input.url) || "";
      let fn = extractFnFromUrl(urlStr);
      if (!fn && urlStr.indexOf("/printer/print/start") !== -1 && init && init.body) {
        try { fn = JSON.parse(init.body).filename || ""; } catch (e) {}
      }
      if (fn) {
        if (typeof window.openMapAndPrintModal === "function" && await window.__cfsShouldOpenMap(fn)) {
          window.openMapAndPrintModal(fn, false);
          return new Response(JSON.stringify({ result: "ok" }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
      }
    } catch (e) {}
    return origFetch.apply(this, arguments);
  };

  const origXhrOpen = XMLHttpRequest.prototype.open;
  const origXhrSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function(method, url) {
    this.__cfsUrl = url;
    return origXhrOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function(body) {
    try {
      let fn = extractFnFromUrl(this.__cfsUrl || "");
      if (!fn && String(this.__cfsUrl || "").indexOf("/printer/print/start") !== -1 && typeof body === "string") {
        try { fn = JSON.parse(body).filename || ""; } catch (e) {}
      }
      if (fn && typeof window.openMapAndPrintModal === "function") {
        const xhr = this;
        window.__cfsShouldOpenMap(fn).then((yes) => {
          if (yes) window.openMapAndPrintModal(fn, false);
          else origXhrSend.call(xhr, body);
        });
        return;
      }
    } catch (e) {}
    return origXhrSend.apply(this, arguments);
  };
}

;(function(){
  if (window.__k1cDomI18n) return;
  window.__k1cDomI18n = true;
  const MAP = {
    de: {
      "Map Filaments & Start Print": "Filamente zuordnen & Druck starten",
      "Please select the CFS slot matching each filament:": "Bitte wählen Sie den CFS-Slot aus, der dem jeweiligen Filament entspricht:",
      "Unassigned filaments remaining – printing disabled.": "Es gibt Filamente ohne Zuordnung – Drucken nicht möglich.",
      "-- Empty --": "-- Leer --",
      "Always open before starting a print": "Immer vor dem Druckstart öffnen",
      "When unchecked, opens only if matching filament is missing in CFS-C": "Ohne Haken öffnet sich der Dialog nur, wenn passendes Filament im CFS-C fehlt",
      "Apply & Print": "Übernehmen & Drucken",
      "Reading G-Code...": "Lese G-Code...",
      "No G-Code files found.": "Keine G-Code-Dateien gefunden.",
      "Open on Print": "Vor Druck öffnen",
      "Only on Mismatch": "Nur bei Mismatch", "Off": "Aus",
      "Extrude": "Extrudieren",
      "Retract": "Rückziehen",
      "Purge Settings": "Spüleinstellungen",
      "Purge Config": "Spül-Konfig",
      "Material DB": "Material-DB",
      "Cancel": "Abbrechen",
      "Close": "Schließen",
      "Save": "Speichern",
      "Saving": "Speichere",
      "COLOR": "FARBE",
      "Empty": "Leer",
      "External": "Extern",
      "Spool Holder": "Spulenhalter",
      "Please assign in Screen": "Bitte am Display zuweisen"
    },
    ca: {"Open on Print": "Obre en imprimir", "Only on Mismatch": "Només si no coincideix", "Off": "Desactivat", "Map Filaments & Start Print": "Assigna filaments i inicia impressió", "Please select the CFS slot matching each filament:": "Seleccioneu la ranura CFS que correspon a cada filament:", "Unassigned filaments remaining – printing disabled.": "Hi ha filaments sense assignar – no es pot imprimir.", "-- Empty --": "-- Buit --", "Always open before starting a print": "Obre sempre abans d'iniciar una impressió", "When unchecked, opens only if matching filament is missing in CFS-C": "Si està desmarcat, s'obre només si falta filament compatible al CFS-C", "Apply & Print": "Aplica i imprimeix", "Reading G-Code...": "Llegint G-Code...", "No G-Code files found.": "No s'han trobat fitxers G-Code.", "Extrude": "Extrudeix", "Retract": "Retreu", "Purge Settings": "Configuració de purga", "Purge Config": "Config. de purga", "Material DB": "Base de materials", "Cancel": "Cancel·la", "Close": "Tanca", "Save": "Desa", "Saving": "Desant", "COLOR": "COLOR", "Empty": "Buit", "External": "Extern", "Spool Holder": "Suport de bobina", "Please assign in Screen": "Assigna a la pantalla"},
    cs: {"Open on Print": "Otevřít při tisku", "Only on Mismatch": "Jen při neshodě", "Off": "Vypnuto", "Map Filaments & Start Print": "Přiřadit filamenty a spustit tisk", "Please select the CFS slot matching each filament:": "Vyberte slot CFS odpovídající každému filamentu:", "Unassigned filaments remaining – printing disabled.": "Nepřiřazené filamenty – tisk zakázán.", "-- Empty --": "-- Prázdný --", "Always open before starting a print": "Vždy otevřít před spuštěním tisku", "When unchecked, opens only if matching filament is missing in CFS-C": "Pokud není zaškrtnuto, otevře se jen když v CFS-C chybí vhodný filament", "Apply & Print": "Použít a tisknout", "Reading G-Code...": "Načítání G-Code...", "No G-Code files found.": "Nenalezeny žádné soubory G-Code.", "Extrude": "Vytlačit", "Retract": "Zatáhnout", "Purge Settings": "Nastavení čištění", "Purge Config": "Konfig. čištění", "Material DB": "Databáze materiálů", "Cancel": "Zrušit", "Close": "Zavřít", "Save": "Uložit", "Saving": "Ukládání", "COLOR": "BARVA", "Empty": "Prázdný", "External": "Externí", "Spool Holder": "Držák cívky", "Please assign in Screen": "Přiřaďte na displeji"},
    da: {"Open on Print": "Åbn ved print", "Only on Mismatch": "Kun ved uoverensstemmelse", "Off": "Fra", "Map Filaments & Start Print": "Tildel filamenter og start print", "Please select the CFS slot matching each filament:": "Vælg den CFS-plads, der passer til hvert filament:", "Unassigned filaments remaining – printing disabled.": "Ikke-tildelte filamenter – print deaktiveret.", "-- Empty --": "-- Tom --", "Always open before starting a print": "Åbn altid før start af print", "When unchecked, opens only if matching filament is missing in CFS-C": "Når ikke markeret, åbnes kun hvis matchende filament mangler i CFS-C", "Apply & Print": "Anvend og print", "Reading G-Code...": "Læser G-Code...", "No G-Code files found.": "Ingen G-Code-filer fundet.", "Extrude": "Ekstruder", "Retract": "Træk tilbage", "Purge Settings": "Renseindstillinger", "Purge Config": "Rensekonfig.", "Material DB": "Materiale-DB", "Cancel": "Annuller", "Close": "Luk", "Save": "Gem", "Saving": "Gemmer", "COLOR": "FARVE", "Empty": "Tom", "External": "Ekstern", "Spool Holder": "Spoleholder", "Please assign in Screen": "Tildel på skærmen"},
    it: {"Open on Print": "Apri alla stampa", "Only on Mismatch": "Solo se non corrisponde", "Off": "Disattivo", "Map Filaments & Start Print": "Assegna filamenti e avvia stampa", "Please select the CFS slot matching each filament:": "Seleziona lo slot CFS corrispondente a ciascun filamento:", "Unassigned filaments remaining – printing disabled.": "Filamenti non assegnati – stampa disabilitata.", "-- Empty --": "-- Vuoto --", "Always open before starting a print": "Apri sempre prima di avviare una stampa", "When unchecked, opens only if matching filament is missing in CFS-C": "Se deselezionato, si apre solo se manca il filamento nel CFS-C", "Apply & Print": "Applica e stampa", "Reading G-Code...": "Lettura G-Code...", "No G-Code files found.": "Nessun file G-Code trovato.", "Extrude": "Estrudi", "Retract": "Ritrai", "Purge Settings": "Impostazioni spurgo", "Purge Config": "Config. spurgo", "Material DB": "DB Materiali", "Cancel": "Annulla", "Close": "Chiudi", "Save": "Salva", "Saving": "Salvataggio", "COLOR": "COLORE", "Empty": "Vuoto", "External": "Esterno", "Spool Holder": "Portabobina", "Please assign in Screen": "Assegna sullo schermo"},
    hu: {"Open on Print": "Megnyitás nyomtatáskor", "Only on Mismatch": "Csak eltérés esetén", "Off": "Ki", "Map Filaments & Start Print": "Filamentek hozzárendelése és nyomtatás indítása", "Please select the CFS slot matching each filament:": "Válassza ki az egyes filamentekhez tartozó CFS nyílást:", "Unassigned filaments remaining – printing disabled.": "Hozzárendelés nélküli filamentek – nyomtatás letiltva.", "-- Empty --": "-- Üres --", "Always open before starting a print": "Mindig nyissa meg nyomtatás indítása előtt", "When unchecked, opens only if matching filament is missing in CFS-C": "Ha nincs bejelölve, csak akkor nyílik meg, ha hiányzik a megfelelő filament a CFS-C-ből", "Apply & Print": "Alkalmazás és nyomtatás", "Reading G-Code...": "G-Code beolvasása...", "No G-Code files found.": "Nem találhatók G-Code fájlok.", "Extrude": "Extrudálás", "Retract": "Visszahúzás", "Purge Settings": "Tisztítási beállítások", "Purge Config": "Tisztítás konfig.", "Material DB": "Anyag adatbázis", "Cancel": "Mégse", "Close": "Bezárás", "Save": "Mentés", "Saving": "Mentés...", "COLOR": "SZÍN", "Empty": "Üres", "External": "Külső", "Spool Holder": "Tekercstartó", "Please assign in Screen": "Rendelje hozzá a kijelzőn"},
    nl: {"Open on Print": "Openen bij print", "Only on Mismatch": "Alleen bij afwijking", "Off": "Uit", "Map Filaments & Start Print": "Filamenten toewijzen & print starten", "Please select the CFS slot matching each filament:": "Selecteer het CFS-slot dat overeenkomt met elk filament:", "Unassigned filaments remaining – printing disabled.": "Niet-toegewezen filamenten – printen uitgeschakeld.", "-- Empty --": "-- Leeg --", "Always open before starting a print": "Altijd openen voor het starten van een print", "When unchecked, opens only if matching filament is missing in CFS-C": "Indien uitgevinkt, opent alleen als passend filament ontbreekt in CFS-C", "Apply & Print": "Toepassen & printen", "Reading G-Code...": "G-Code lezen...", "No G-Code files found.": "Geen G-Code-bestanden gevonden.", "Feed": "Invoeren", "Retract": "Terugtrekken", "Purge Settings": "Spoelinstellingen", "Purge Config": "Spoelconfig", "Material DB": "Materiaal-DB", "Cancel": "Annuleren", "Close": "Sluiten", "Save": "Opslaan", "Saving": "Opslaan...", "COLOR": "KLEUR", "Empty": "Leeg", "External": "Extern", "Spool Holder": "Spoelhouder", "Please assign in Screen": "Toewijzen op scherm"},
    pl: {"Open on Print": "Otwórz przy druku", "Only on Mismatch": "Tylko przy niezgodności", "Off": "Wył.", "Map Filaments & Start Print": "Przypisz filamenty i rozpocznij druk", "Please select the CFS slot matching each filament:": "Wybierz gniazdo CFS odpowiadające każdemu filamentowi:", "Unassigned filaments remaining – printing disabled.": "Nieprzypisane filamenty – drukowanie zablokowane.", "-- Empty --": "-- Pusty --", "Always open before starting a print": "Zawsze otwieraj przed rozpoczęciem druku", "When unchecked, opens only if matching filament is missing in CFS-C": "Po odznaczeniu otwiera się tylko, gdy brakuje pasującego filamentu w CFS-C", "Apply & Print": "Zastosuj i drukuj", "Reading G-Code...": "Odczyt G-Code...", "No G-Code files found.": "Nie znaleziono plików G-Code.", "Feed": "Podaj", "Retract": "Wycofaj", "Purge Settings": "Ustawienia czyszczenia", "Purge Config": "Konfig. czyszczenia", "Material DB": "Baza materiałów", "Cancel": "Anuluj", "Close": "Zamknij", "Save": "Zapisz", "Saving": "Zapisywanie", "COLOR": "KOLOR", "Empty": "Pusty", "External": "Zewnętrzny", "Spool Holder": "Uchwyt szpuli", "Please assign in Screen": "Przypisz na ekranie"},
    pt: {"Open on Print": "Abrir ao imprimir", "Only on Mismatch": "Apenas se divergir", "Off": "Desligado", "Map Filaments & Start Print": "Mapear filamentos e iniciar impressão", "Please select the CFS slot matching each filament:": "Selecione o slot CFS correspondente a cada filamento:", "Unassigned filaments remaining – printing disabled.": "Filamentos não atribuídos – impressão desativada.", "-- Empty --": "-- Vazio --", "Always open before starting a print": "Abrir sempre antes de iniciar uma impressão", "When unchecked, opens only if matching filament is missing in CFS-C": "Se desmarcado, abre apenas se faltar filamento compatível no CFS-C", "Apply & Print": "Aplicar e imprimir", "Reading G-Code...": "Lendo G-Code...", "No G-Code files found.": "Nenhum arquivo G-Code encontrado.", "Extrude": "Extrudir", "Retract": "Retrair", "Purge Settings": "Configurações de purga", "Purge Config": "Config. de purga", "Material DB": "Banco de materiais", "Cancel": "Cancelar", "Close": "Fechar", "Save": "Salvar", "Saving": "Salvando", "COLOR": "COR", "Empty": "Vazio", "External": "Externo", "Spool Holder": "Suporte de carretel", "Please assign in Screen": "Atribuir na tela"},
    ru: {"Open on Print": "Открывать при печати", "Only on Mismatch": "Только при несовпадении", "Off": "Выкл.", "Map Filaments & Start Print": "Назначить филаменты и начать печать", "Please select the CFS slot matching each filament:": "Выберите слот CFS, соответствующий каждому филаменту:", "Unassigned filaments remaining – printing disabled.": "Есть неназначенные филаменты – печать невозможна.", "-- Empty --": "-- Пусто --", "Always open before starting a print": "Всегда открывать перед началом печати", "When unchecked, opens only if matching filament is missing in CFS-C": "Если снято, открывается только при отсутствии нужного филамента в CFS-C", "Apply & Print": "Применить и печатать", "Reading G-Code...": "Чтение G-Code...", "No G-Code files found.": "Файлы G-Code не найдены.", "Extrude": "Экструзия", "Retract": "Ретракт", "Purge Settings": "Настройки очистки", "Purge Config": "Конфиг очистки", "Material DB": "База материалов", "Cancel": "Отмена", "Close": "Закрыть", "Save": "Сохранить", "Saving": "Сохранение", "COLOR": "ЦВЕТ", "Empty": "Пусто", "External": "Внешний", "Spool Holder": "Держатель катушки", "Please assign in Screen": "Назначьте на экране"},
    zh: {"Open on Print": "打印时打开", "Only on Mismatch": "仅不匹配时", "Off": "关闭", "Map Filaments & Start Print": "耗材映射并开始打印", "Please select the CFS slot matching each filament:": "请为每种耗材选择对应的 CFS 槽位：", "Unassigned filaments remaining – printing disabled.": "存在未分配的耗材 – 无法开始打印。", "-- Empty --": "-- 空 --", "Always open before starting a print": "每次开始打印前自动打开", "When unchecked, opens only if matching filament is missing in CFS-C": "取消勾选后，仅在 CFS-C 缺少匹配耗材时打开", "Apply & Print": "应用并打印", "Reading G-Code...": "正在读取 G-Code...", "No G-Code files found.": "未找到 G-Code 文件。", "Extrude": "进料", "Retract": "退料", "Purge Settings": "冲刷设置", "Purge Config": "冲刷配置", "Material DB": "耗材库", "Cancel": "取消", "Close": "关闭", "Save": "保存", "Saving": "保存中", "COLOR": "颜色", "Empty": "空", "External": "外置料架", "Spool Holder": "料盘支架", "Please assign in Screen": "请在屏幕上分配"},
    ja: {"Open on Print": "印刷時に開く", "Only on Mismatch": "不一致時のみ", "Off": "オフ", "Map Filaments & Start Print": "フィラメント割り当てと印刷開始", "Please select the CFS slot matching each filament:": "各フィラメントに対応するCFSスロットを選択してください：", "Unassigned filaments remaining – printing disabled.": "未割り当てのフィラメントがあります – 印刷できません。", "-- Empty --": "-- 空 --", "Always open before starting a print": "印刷開始前に常に開く", "When unchecked, opens only if matching filament is missing in CFS-C": "オフの場合、CFS-Cに一致するフィラメントがない時のみ開きます", "Apply & Print": "適用して印刷", "Reading G-Code...": "G-Code読み込み中...", "No G-Code files found.": "G-Codeファイルが見つかりません。", "Extrude": "押し出し", "Retract": "引き戻し", "Purge Settings": "パージ設定", "Purge Config": "パージ構成", "Material DB": "素材DB", "Cancel": "キャンセル", "Close": "閉じる", "Save": "保存", "Saving": "保存中", "COLOR": "色", "Empty": "空", "External": "外部", "Spool Holder": "スプールホルダー", "Please assign in Screen": "画面で割り当ててください"},
    sv: {"Open on Print": "Öppna vid utskrift", "Only on Mismatch": "Endast vid avvikelse", "Off": "Av", "Map Filaments & Start Print": "Tilldela filament och starta utskrift", "Please select the CFS slot matching each filament:": "Välj den CFS-plats som matchar varje filament:", "Unassigned filaments remaining – printing disabled.": "Otilldelade filament kvar – utskrift inaktiverad.", "-- Empty --": "-- Tom --", "Always open before starting a print": "Öppna alltid innan utskrift startar", "When unchecked, opens only if matching filament is missing in CFS-C": "Avmarkerad öppnas endast om matchande filament saknas i CFS-C", "Apply & Print": "Verkställ och skriv ut", "Reading G-Code...": "Läser G-Code...", "No G-Code files found.": "Inga G-Code-filer hittades.", "Extrude": "Extrudera", "Retract": "Dra tillbaka", "Purge Settings": "Rensningsinställningar", "Purge Config": "Rensningskonfig.", "Material DB": "Material-DB", "Cancel": "Avbryt", "Close": "Stäng", "Save": "Spara", "Saving": "Sparar", "COLOR": "FÄRG", "Empty": "Tom", "External": "Extern", "Spool Holder": "Spolhållare", "Please assign in Screen": "Tilldela på skärmen"},
    tr: {"Open on Print": "Yazdırırken aç", "Only on Mismatch": "Yalnızca uyuşmazlıkta", "Off": "Kapalı", "Map Filaments & Start Print": "Filamentleri eşle ve baskıyı başlat", "Please select the CFS slot matching each filament:": "Her filamente karşılık gelen CFS yuvasını seçin:", "Unassigned filaments remaining – printing disabled.": "Atanmamış filamentler var – yazdırma devre dışı.", "-- Empty --": "-- Boş --", "Always open before starting a print": "Baskıya başlamadan önce her zaman aç", "When unchecked, opens only if matching filament is missing in CFS-C": "İşaretli değilse yalnızca CFS-C içinde uygun filament eksikse açılır", "Apply & Print": "Uygula ve Yazdır", "Reading G-Code...": "G-Code okunuyor...", "No G-Code files found.": "G-Code dosyası bulunamadı.", "Extrude": "Ekstrüzyon", "Retract": "Geri Çek", "Purge Settings": "Temizleme Ayarları", "Purge Config": "Temizleme Yapılandırması", "Material DB": "Malzeme Veritabanı", "Cancel": "İptal", "Close": "Kapat", "Save": "Kaydet", "Saving": "Kaydediliyor", "COLOR": "RENK", "Empty": "Boş", "External": "Harici", "Spool Holder": "Makara Tutucu", "Please assign in Screen": "Ekrandan atayın"},
    ko: {"Open on Print": "출력 시 열기", "Only on Mismatch": "불일치 시에만", "Off": "끄기", "Map Filaments & Start Print": "필라멘트 매핑 및 출력 시작", "Please select the CFS slot matching each filament:": "각 필라멘트에 맞는 CFS 슬롯을 선택하세요:", "Unassigned filaments remaining – printing disabled.": "할당되지 않은 필라멘트가 있습니다 – 출력 불가.", "-- Empty --": "-- 비어 있음 --", "Always open before starting a print": "출력 시작 전 항상 열기", "When unchecked, opens only if matching filament is missing in CFS-C": "체크 해제 시 CFS-C에 일치하는 필라멘트가 없을 때만 열립니다", "Apply & Print": "적용 및 출력", "Reading G-Code...": "G-Code 읽는 중...", "No G-Code files found.": "G-Code 파일을 찾을 수 없습니다.", "Extrude": "압출", "Retract": "후퇴", "Purge Settings": "퍼지 설정", "Purge Config": "퍼지 구성", "Material DB": "재질 DB", "Cancel": "취소", "Close": "닫기", "Save": "저장", "Saving": "저장 중", "COLOR": "색상", "Empty": "비어 있음", "External": "외부", "Spool Holder": "스풀 홀더", "Please assign in Screen": "화면에서 지정하세요"},
    sk: {"Open on Print": "Otvoriť pri tlači", "Only on Mismatch": "Len pri nezhode", "Off": "Vypnuté", "Map Filaments & Start Print": "Priradiť filamenty a spustiť tlač", "Please select the CFS slot matching each filament:": "Vyberte slot CFS zodpovedajúci každému filamentu:", "Unassigned filaments remaining – printing disabled.": "Nepriradené filamenty – tlač zakázaná.", "-- Empty --": "-- Prázdny --", "Always open before starting a print": "Vždy otvoriť pred spustením tlače", "When unchecked, opens only if matching filament is missing in CFS-C": "Ak nie je zaškrtnuté, otvorí sa len keď v CFS-C chýba vhodný filament", "Apply & Print": "Použiť a tlačiť", "Reading G-Code...": "Načítavanie G-Code...", "No G-Code files found.": "Nenašli sa žiadne súbory G-Code.", "Extrude": "Vytlačiť", "Retract": "Zatiahnuť", "Purge Settings": "Nastavenia čistenia", "Purge Config": "Konfig. čistenia", "Material DB": "Databáza materiálov", "Cancel": "Zrušiť", "Close": "Zavrieť", "Save": "Uložiť", "Saving": "Ukladanie", "COLOR": "FARBA", "Empty": "Prázdny", "External": "Externý", "Spool Holder": "Držiak cievky", "Please assign in Screen": "Priraďte na displeji"},
    sl: {"Open on Print": "Odpri ob tisku", "Only on Mismatch": "Samo ob neujemanju", "Off": "Izklopljeno", "Map Filaments & Start Print": "Dodeli filamente in zaženi tisk", "Please select the CFS slot matching each filament:": "Izberite režo CFS, ki ustreza posameznemu filamentu:", "Unassigned filaments remaining – printing disabled.": "Nedodeljeni filamenti – tiskanje onemogočeno.", "-- Empty --": "-- Prazno --", "Always open before starting a print": "Vedno odpri pred začetkom tiskanja", "When unchecked, opens only if matching filament is missing in CFS-C": "Če ni označeno, se odpre le, če v CFS-C manjka ustrezen filament", "Apply & Print": "Uporabi in natisni", "Reading G-Code...": "Branje G-Code...", "No G-Code files found.": "Datotek G-Code ni mogoče najti.", "Extrude": "Izstisni", "Retract": "Izvleci", "Purge Settings": "Nastavitve čiščenja", "Purge Config": "Konfig. čiščenja", "Material DB": "Baza materialov", "Cancel": "Prekliči", "Close": "Zapri", "Save": "Shrani", "Saving": "Shranjevanje", "COLOR": "BARVA", "Empty": "Prazno", "External": "Zunanji", "Spool Holder": "Nosilec koluta", "Please assign in Screen": "Dodelite na zaslonu"},
    uk: {"Open on Print": "Відкривати під час друку", "Only on Mismatch": "Лише за невідповідності", "Off": "Вимк.", "Map Filaments & Start Print": "Призначити філаменти та почати друк", "Please select the CFS slot matching each filament:": "Виберіть слот CFS, що відповідає кожному філаменту:", "Unassigned filaments remaining – printing disabled.": "Є непризначені філаменти – друк неможливий.", "-- Empty --": "-- Порожньо --", "Always open before starting a print": "Завжди відкривати перед початком друку", "When unchecked, opens only if matching filament is missing in CFS-C": "Якщо знято, відкривається лише за відсутності потрібного філаменту в CFS-C", "Apply & Print": "Застосувати та друкувати", "Reading G-Code...": "Читання G-Code...", "No G-Code files found.": "Файли G-Code не знайдено.", "Feed": "Подати", "Retract": "Витягнути", "Purge Settings": "Налаштування очищення", "Purge Config": "Конфіг очищення", "Material DB": "База матеріалів", "Cancel": "Скасувати", "Close": "Закрити", "Save": "Зберегти", "Saving": "Збереження", "COLOR": "КОЛІР", "Empty": "Порожньо", "External": "Зовнішній", "Spool Holder": "Тримач котушки", "Please assign in Screen": "Призначте на екрані"},
    fr: {"Open on Print": "Ouvrir à l'impression", "Only on Mismatch": "Seulement si différent", "Off": "Désactivé", 
      "Map Filaments & Start Print": "Associer les filaments et démarrer l'impression",
      "Please select the CFS slot matching each filament:": "Veuillez sélectionner l'emplacement CFS correspondant à chaque filament :",
      "Unassigned filaments remaining – printing disabled.": "Filaments non attribués – impression impossible.",
      "-- Empty --": "-- Vide --",
      "Always open before starting a print": "Toujours ouvrir avant de démarrer l'impression",
      "When unchecked, opens only if matching filament is missing in CFS-C": "Si décoché, s'ouvre uniquement si un filament manque dans le CFS-C",
      "Apply & Print": "Appliquer et imprimer",
      "Reading G-Code...": "Lecture du G-Code...",
      "Extrude": "Extruder",
      "Retract": "Rétracter",
      "Purge Settings": "Paramètres de purge",
      "Material DB": "Base matériaux",
      "Cancel": "Annuler",
      "Close": "Fermer",
      "Save": "Enregistrer",
      "COLOR": "COULEUR",
      "Empty": "Vide"
    },
    es: {"Open on Print": "Abrir al imprimir", "Only on Mismatch": "Solo si no coincide", "Off": "Apagado", 
      "Map Filaments & Start Print": "Asignar filamentos e iniciar impresión",
      "Please select the CFS slot matching each filament:": "Seleccione la ranura CFS correspondiente a cada filamento:",
      "Unassigned filaments remaining – printing disabled.": "Hay filamentos sin asignar – no se puede imprimir.",
      "-- Empty --": "-- Vacío --",
      "Always open before starting a print": "Abrir siempre antes de iniciar una impresión",
      "When unchecked, opens only if matching filament is missing in CFS-C": "Si está desmarcado, solo se abre si falta el filamento en el CFS-C",
      "Apply & Print": "Aplicar e imprimir",
      "Reading G-Code...": "Leyendo G-Code...",
      "Extrude": "Extruir",
      "Retract": "Retraer",
      "Purge Settings": "Ajustes de purga",
      "Material DB": "Base materiales",
      "Cancel": "Cancelar",
      "Close": "Cerrar",
      "Save": "Guardar",
      "COLOR": "COLOR",
      "Empty": "Vacío"
    }
  };
  MAP.cz = MAP.cs; MAP.se = MAP.sv;
  let lang = "en";
  const norm = r => { const b = String(r||"").trim().toLowerCase().split(/[-_]/).shift(); return MAP[b] ? b : ""; };
  async function checkLang() {
    const isFluidd = /4408/.test(location.port) || /fluidd/i.test(document.title);
    const urls = isFluidd
      ? ["/server/database/item?namespace=fluidd"]
      : ["/server/database/item?namespace=mainsail"];
    for (const u of urls) {
      try {
        const r = await fetch(u);
        if (r.ok) {
          const raw = await r.text();
          const m = raw.match(/"(?:language|locale)"\s*:\s*"([a-zA-Z_-]+)"/);
          const n = norm(m ? m.slice(1,2).join("") : "");
          if (n) { lang = n; window.__k1cPanelLang = lang; apply(); return; }
        }
      } catch(e) {}
    }
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const v = localStorage.getItem(localStorage.key(i)) || "";
        const m = v.match(/"locale"\s*:\s*"([a-zA-Z_-]+)"/);
        if (m && norm(m.slice(1,2).join(""))) { lang = norm(m.slice(1,2).join("")); window.__k1cPanelLang = lang; apply(); return; }
      }
    } catch(e) {}
    try {
      const req = indexedDB.open("mainsail");
      req.onsuccess = function(e) {
        try {
          const db = e.target.result;
          const store = db.objectStoreNames.contains("mainsail") ? "mainsail" : db.objectStoreNames.item(0);
          if (!store) return;
          const g = db.transaction(store, "readonly").objectStore(store).get("general");
          g.onsuccess = function() {
            const rawLoc = String((g.result && (g.result.language || g.result.locale)) || "").trim().toLowerCase();
            if (rawLoc.startsWith("en")) { lang = "en"; apply(); return; }
            const n = norm(rawLoc);
            if (n) { lang = n; window.__k1cPanelLang = lang; apply(); }
          };
        } catch(err) {}
      };
    } catch(e) {}
    lang = "en";
    apply();
  }
  function apply() {
    const dict = MAP[lang] || {};
    document.querySelectorAll("body *").forEach(el => {
      el.childNodes.forEach(n => {
        if (n.nodeType === 3) {
          const orig = n.nodeValue, tr = orig.trim();
          if (!tr || /^[0-9.,:%°/\s-]+$/.test(tr)) return;
          let target = orig;
          if (dict[tr]) target = orig.replace(tr, dict[tr]);
          else if (tr.endsWith(" Edit Material") && lang === "de") target = orig.replace("Edit Material", "Material bearbeiten");
          if (n.nodeValue !== target) n.nodeValue = target;
        }
      });
    });
  }
  new MutationObserver(apply).observe(document.body, { childList: true, subtree: true });
  checkLang();
  setInterval(checkLang, 4000);
})();

// Suppress Fluidd's automatic layout-autosave "Saved!" toast during initial WebView boot (first 6s)
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const bootUntil = Date.now() + 6000;
  function hideSavedToast(root) {
    if (Date.now() > bootUntil) return;
    const snacks = (root || document).querySelectorAll(".v-snack__wrapper, .v-snack__content");
    for (let i = 0; i < snacks.length; i++) {
      const el = snacks[i];
      const txt = (el.textContent || "").replace(/close|schliessen|schließen/gi, "").trim();
      if (txt === "Saved!") {
        const wrapper = el.closest(".v-snack__wrapper") || el;
        wrapper.style.display = "none";
      }
    }
  }
  const obs = new MutationObserver(function () {
    if (Date.now() > bootUntil) {
      obs.disconnect();
      return;
    }
    hideSavedToast(document);
  });
  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true });
    hideSavedToast(document);
  } else {
    window.addEventListener("DOMContentLoaded", function () {
      obs.observe(document.body, { childList: true, subtree: true });
      hideSavedToast(document);
    });
  }
})();

// Live Spoolman connection status & offline buffer banner inside Mainsail CFS-C panel
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  var baseUrl = "http://" + window.location.hostname + ":8088";

  function buildSpoolmanWebUrl(cfg) {
    var rawHost = String((cfg && cfg.spoolman_host) || "").trim();
    if (!rawHost) return "";
    if (/^https?:\/\//i.test(rawHost)) return rawHost.replace(/\/+$/, "");
    var port = String((cfg && cfg.spoolman_port) || "7912").trim();
    if (rawHost.indexOf(":") !== -1) return "http://" + rawHost;
    return "http://" + rawHost + (port ? ":" + port : "");
  }

    function syncFluiddSidebarLinks(matDbUrl, spoolmanUrl, isOnline, offlineHint) {
    if (!document.querySelector(".collapsable-card") && !/fluidd/i.test(document.title || "")) return;
    var cfsCard = document.getElementById("k1c-cfs-card");
    if (!cfsCard || !cfsCard.parentElement) return;

    var inLayoutEdit = Array.from(document.querySelectorAll("button")).some(function (b) {
      return /VERLASSEN|EXIT|LEAVE/i.test((b.textContent || "").trim()) && b.closest(".v-toolbar, .layout-edit, header, .row");
    });
    var hiddenByLayout = localStorage.getItem("k1c_fluidd_links_hidden") === "1";

    var card = document.getElementById("k1c-fluidd-links-card");
    if (!card) {
      card = document.createElement("div");
      card.id = "k1c-fluidd-links-card";
      card.className = "mb-2 mb-md-4 v-card v-sheet theme--dark rounded-md collapsable-card";
      var collapsed = localStorage.getItem("k1c_fluidd_links_collapsed") === "1";
      card.innerHTML =
        '<header class="v-card__title collapsable-card-title card-heading" style="min-height:44px;padding:0 16px;cursor:pointer;">' +
          '<div class="row flex-nowrap no-gutters align-center" style="width:100%;margin:0;">' +
            '<div class="text-no-wrap col align-self-center"><span class="font-weight-light">Filament &amp; Spoolman</span></div>' +
            '<div id="k1c-fl-status" class="col col-auto align-self-center" style="font-size:12px;font-weight:600;margin-right:8px;"></div>' +
            '<label id="k1c-fl-edit-chk-wrap" title="Kachel anzeigen/ausblenden" style="display:none;align-items:center;margin-right:6px;cursor:pointer;">' +
              '<input type="checkbox" id="k1c-fl-edit-chk" style="width:18px;height:18px;accent-color:#4f7df3;cursor:pointer;">' +
            '</label>' +
            '<button type="button" id="k1c-fl-toggle" title="Ein-/Ausklappen" style="background:none;border:none;color:inherit;cursor:pointer;display:flex;align-items:center;padding:4px;opacity:.8;">' +
              '<svg viewBox="0 0 24 24" style="width:18px;height:18px;fill:currentColor;transition:transform .2s;transform:' + (collapsed ? 'rotate(180deg)' : 'rotate(0deg)') + ';"><path d="M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z"></path></svg>' +
            '</button>' +
          '</div>' +
        '</header>' +
        '<div id="k1c-fl-body" class="v-card__text" style="padding:14px 16px;display:' + (collapsed ? 'none' : 'flex') + ';gap:12px;flex-wrap:wrap;">' +
          '<a id="k1c-fl-btn-matdb" target="_blank" rel="noopener" class="k1c-cfs-action" style="flex:1 1 160px;text-decoration:none;justify-content:center;">' +
            '<svg viewBox="0 0 24 24" style="width:18px;height:18px;fill:currentColor;"><path d="M12,3C7.58,3 4,4.79 4,7C4,9.21 7.58,11 12,11C16.42,11 20,9.21 20,7C20,4.79 16.42,3 12,3M4,9V12C4,14.21 7.58,16 12,16C16.42,16 20,14.21 20,12V9C20,11.21 16.42,13 12,13C7.58,13 4,11.21 4,9M4,14V17C4,19.21 7.58,21 12,21C16.42,21 20,19.21 20,17V14C20,16.21 16.42,18 12,18C7.58,18 4,16.21 4,14Z"></path></svg>' +
            '<span>Material DB ↗</span>' +
          '</a>' +
          '<a id="k1c-fl-btn-spoolman" target="_blank" rel="noopener" class="k1c-cfs-action" style="flex:1 1 160px;text-decoration:none;justify-content:center;">' +
            '<svg viewBox="0 0 24 24" style="width:18px;height:18px;fill:currentColor;"><path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,9A3,3 0 0,1 15,12A3,3 0 0,1 12,15A3,3 0 0,1 9,12A3,3 0 0,1 12,9Z"></path></svg>' +
            '<span>Spoolman ↗</span>' +
          '</a>' +
        '</div>';
      cfsCard.insertAdjacentElement("afterend", card);

      var chk = card.querySelector("#k1c-fl-edit-chk");
      if (chk) {
        chk.onclick = function (ev) { ev.stopPropagation(); };
        chk.onchange = function () {
          localStorage.setItem("k1c_fluidd_links_hidden", chk.checked ? "0" : "1");
          card.style.opacity = chk.checked ? "1" : "0.5";
        };
      }
      var hdr = card.querySelector("header");
      if (hdr) {
        hdr.onclick = function (ev) {
          if (ev.target && (ev.target.id === "k1c-fl-edit-chk" || ev.target.closest("#k1c-fl-edit-chk-wrap"))) return;
          var body = document.getElementById("k1c-fl-body");
          var svg = card.querySelector("#k1c-fl-toggle svg");
          var nowCollapsed = body && body.style.display !== "none";
          if (body) body.style.display = nowCollapsed ? "none" : "flex";
          if (svg) svg.style.transform = nowCollapsed ? "rotate(180deg)" : "rotate(0deg)";
          localStorage.setItem("k1c_fluidd_links_collapsed", nowCollapsed ? "1" : "0");
        };
      }
    } else if (card.previousElementSibling !== cfsCard) {
      cfsCard.insertAdjacentElement("afterend", card);
    }

    var chkWrap = document.getElementById("k1c-fl-edit-chk-wrap");
    var chkEl = document.getElementById("k1c-fl-edit-chk");
    if (chkWrap && chkEl) {
      chkWrap.style.display = inLayoutEdit ? "flex" : "none";
      chkEl.checked = !hiddenByLayout;
    }
    if (hiddenByLayout && !inLayoutEdit) {
      card.style.display = "none";
    } else {
      card.style.display = "";
      card.style.opacity = (hiddenByLayout && inLayoutEdit) ? "0.5" : "1";
    }

    var matBtn = document.getElementById("k1c-fl-btn-matdb");
    if (matBtn) matBtn.href = matDbUrl;

    var smBtn = document.getElementById("k1c-fl-btn-spoolman");
    var stEl = document.getElementById("k1c-fl-status");
    if (!spoolmanUrl) {
      if (smBtn) smBtn.style.display = "none";
      if (stEl) stEl.innerHTML = "";
      return;
    }

    if (stEl) {
      stEl.innerHTML = isOnline
        ? '<span style="color:#22c55e;">● Online</span>'
        : '<span style="color:#ef4444;">⚠ Offline</span>';
    }
    if (smBtn) {
      smBtn.style.display = "flex";
      smBtn.href = spoolmanUrl;
      smBtn.style.opacity = isOnline ? "" : "0.4";
      smBtn.style.pointerEvents = isOnline ? "" : "none";
      smBtn.style.cursor = isOnline ? "pointer" : "not-allowed";
      smBtn.title = isOnline ? spoolmanUrl : (offlineHint || "Spoolman offline");
    }
  }

  var __smBannerBusy = false;
  async function updateMainsailSpoolmanBanner() {
    if (__smBannerBusy) return;
    __smBannerBusy = true;
    try {
      var matRes = await fetch(baseUrl + "/api/materials").then(function (r) { return r.json(); });
      var cfg = (matRes && matRes.settings) || {};
      var host = String(cfg.spoolman_host || "").trim();
      var spoolmanUrl = buildSpoolmanWebUrl(cfg);
      var root = document.querySelector("#k1c-cfs-card, .k1c-cfs-panel, [data-k1c-cfs]") || Array.from(document.querySelectorAll(".v-card")).find(function (c) { return /CFS-C|1A|1B/.test(c.textContent || ""); });
      var banner = document.getElementById("k1c-sm-banner");

      // Nicht eingerichtet -> komplett ausblenden
      if (!host || !spoolmanUrl) {
        if (banner) banner.style.display = "none";
        syncFluiddSidebarLinks(baseUrl + "/", "", false, "");
        return;
      }

      var stRes = await fetch(baseUrl + "/api/spoolman_status", { method: "POST", body: "{}" }).then(function (r) { return r.json(); });
      var slRes = await fetch(baseUrl + "/api/spoolman_slots", { method: "POST", body: "{}" }).then(function (r) { return r.json(); });
      window.__k1cSmSlots = (slRes && Array.isArray(slRes.slots)) ? slRes.slots : [];
      if (typeof render === "function" && latestSlots.length) render(latestSlots, latestConnected);
      var q = (slRes && slRes.queued) || {};
      var qMm = Object.keys(q).reduce(function (a, k) { return a + (Number(q[k]) || 0); }, 0);
      if (!root) return;

      banner = document.getElementById("k1c-sm-banner");
      document.querySelectorAll("#k1c-sm-banner").forEach(function (el, idx) { if (idx > 0) el.remove(); });
      banner = document.getElementById("k1c-sm-banner");
      if (!banner) {
        banner = document.createElement("div");
        banner.id = "k1c-sm-banner";
        banner.style.cssText = "margin:8px 14px 2px 14px;padding:8px 12px;border-radius:8px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;";
        root.insertBefore(banner, root.children[1] || root.firstChild);
      }

      var navTxt = (document.body && document.body.innerText) || "";
      var lCode = "en";
      if (navTxt.indexOf("KONSOLE") !== -1 || navTxt.indexOf("MASCHINE") !== -1 || navTxt.indexOf("VERLAUF") !== -1) lCode = "de";
      else if (navTxt.indexOf("HISTORIQUE") !== -1 || navTxt.indexOf("IMPRESSION") !== -1) lCode = "fr";
      else if (navTxt.indexOf("CONSOLA") !== -1 || navTxt.indexOf("HISTORIAL") !== -1) lCode = "es";
      else if (navTxt.indexOf("MACCHINA") !== -1 || navTxt.indexOf("CRONOLOGIA") !== -1) lCode = "it";
      else if (navTxt.indexOf("GESCHIEDENIS") !== -1) lCode = "nl";

      var smDict = {
        de: { on: "Spoolman verbunden", off: "Spoolman offline", buf: "Verbrauch wird lokal gepuffert", inbuf: "{mm} mm im Puffer", sync: "Synchronisiere {mm} mm Puffer...", slots: "Slots ↔ Spulen ↗", openSm: "Spoolman ↗", offlineHint: "Spoolman ist aktuell nicht erreichbar" },
        fr: { on: "Spoolman connect\u00e9", off: "Spoolman hors ligne", buf: "Consommation en tampon", inbuf: "{mm} mm en tampon", sync: "Synchronisation {mm} mm...", slots: "Slots ↔ Bobines ↗", openSm: "Spoolman ↗", offlineHint: "Spoolman est hors ligne" },
        es: { on: "Spoolman conectado", off: "Spoolman sin conexi\u00f3n", buf: "Consumo en b\u00fafer", inbuf: "{mm} mm en b\u00fafer", sync: "Sincronizando {mm} mm...", slots: "Ranuras ↔ Bobinas ↗", openSm: "Spoolman ↗", offlineHint: "Spoolman no est\u00e1 disponible" },
        it: { on: "Spoolman connesso", off: "Spoolman offline", buf: "Consumo in buffer", inbuf: "{mm} mm nel buffer", sync: "Sincronizzazione {mm} mm...", slots: "Slot ↔ Bobine ↗", openSm: "Spoolman ↗", offlineHint: "Spoolman non raggiungibile" },
        nl: { on: "Spoolman verbonden", off: "Spoolman offline", buf: "Verbruik gebufferd", inbuf: "{mm} mm in buffer", sync: "Synchroniseren {mm} mm...", slots: "Slots ↔ Spoelen ↗", openSm: "Spoolman ↗", offlineHint: "Spoolman is offline" },
        en: { on: "Spoolman connected", off: "Spoolman offline", buf: "Usage buffered locally", inbuf: "{mm} mm buffered", sync: "Syncing {mm} mm buffer...", slots: "Slots ↔ Spools ↗", openSm: "Spoolman ↗", offlineHint: "Spoolman is currently unreachable" }
      };
      var smT = smDict[lCode] || smDict.en;
      var isOnline = !!(stRes && stRes.online);
      syncFluiddSidebarLinks(baseUrl + "/", spoolmanUrl, isOnline, smT.offlineHint);
      document.querySelectorAll(".v-navigation-drawer a.v-list-item, nav a").forEach(function (navLink) {
        var txt = (navLink.textContent || "").trim();
        if (txt === "Spoolman" || txt === "Spoolman DB") {
          navLink.style.opacity = isOnline ? "" : "0.4";
          navLink.style.pointerEvents = isOnline ? "" : "none";
          navLink.style.cursor = isOnline ? "" : "not-allowed";
          navLink.title = isOnline ? spoolmanUrl : smT.offlineHint;
        }
      });

      banner.style.display = "flex";
      if (isOnline) {
        banner.style.background = "rgba(22, 101, 52, 0.22)";
        banner.style.border = "1px solid rgba(34, 197, 94, 0.45)";
        banner.style.color = "#86efac";
      } else {
        banner.style.background = "rgba(153, 27, 27, 0.30)";
        banner.style.border = "1px solid rgba(239, 68, 68, 0.65)";
        banner.style.color = "#fca5a5";
      }

      // 1. Linker Bereich: Größere Status-Anzeige (nicht klickbar)
      var statusSub = isOnline
        ? host + (qMm > 0 ? " · " + smT.sync.replace("{mm}", Math.round(qMm)) : "")
        : host + " · " + smT.buf + (qMm > 0 ? " (" + smT.inbuf.replace("{mm}", Math.round(qMm)) + ")" : "");

      var statusHtml =
        '<div style="flex:1 1 180px;min-width:0;display:flex;flex-direction:column;gap:2px;">' +
          '<div style="font-size:13.5px;font-weight:700;line-height:1.2;display:flex;align-items:center;gap:7px;">' +
            (isOnline
              ? '<span style="color:#22c55e;font-size:14px;">●</span><span>' + smT.on + '</span>'
              : '<span style="font-size:14px;">⚠</span><span>' + smT.off + '</span>') +
          '</div>' +
          '<div style="font-size:11px;opacity:0.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + statusSub + '</div>' +
        '</div>';

      // 2. Rechter Bereich: Zwei getrennte Buttons
      var btnBase = "padding:6px 10px;border-radius:6px;font-size:11.5px;font-weight:600;line-height:1.2;white-space:nowrap;border:1px solid rgba(255,255,255,0.18);background:rgba(0,0,0,0.28);color:inherit;transition:background .15s,opacity .15s;";
      var editorBtnHtml = '<button type="button" id="k1c-sm-btn-editor" style="' + btnBase + 'cursor:pointer;">' + smT.slots + '</button>';
      var spoolmanBtnHtml = isOnline
        ? '<button type="button" id="k1c-sm-btn-web" title="' + spoolmanUrl + '" style="' + btnBase + 'cursor:pointer;">' + smT.openSm + '</button>'
        : '<button type="button" id="k1c-sm-btn-web" disabled title="' + smT.offlineHint + '" style="' + btnBase + 'opacity:0.4;cursor:not-allowed;pointer-events:none;">' + smT.openSm + '</button>';

      banner.innerHTML =
        statusHtml +
        '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
          editorBtnHtml +
          spoolmanBtnHtml +
        '</div>';

      var cleanHost = host.replace(/^https?:\/\//i, "").split("/")[0].split(":")[0] || window.location.hostname;
      var smPort = String(cfg.spoolman_port || "7912").trim() || "7912";
      var editorUrl = "http://" + cleanHost + ":8088/";
      var realSmUrl = "http://" + cleanHost + ":" + smPort;
      var edBtn = banner.querySelector("#k1c-sm-btn-editor");
      if (edBtn) {
        edBtn.onclick = function (e) {
          e.stopPropagation();
          window.open(editorUrl, "_blank");
        };
      }
      var webBtn = banner.querySelector("#k1c-sm-btn-web");
      if (webBtn && isOnline) {
        webBtn.onclick = function (e) {
          e.stopPropagation();
          window.open(realSmUrl, "_blank");
        };
      }
    } catch (e) {} finally { __smBannerBusy = false; }
  }
  window.__k1cTriggerSmBanner = updateMainsailSpoolmanBanner;
  setTimeout(updateMainsailSpoolmanBanner, 900);
  var __smBootTries = 0;
  var __smBootTimer = setInterval(function () {
    __smBootTries++;
    if (document.getElementById("k1c-sm-banner") || __smBootTries > 15) {
      clearInterval(__smBootTimer);
      return;
    }
    updateMainsailSpoolmanBanner();
  }, 700);
  setInterval(updateMainsailSpoolmanBanner, 15000);
  setInterval(function () {
    var card = document.getElementById("k1c-fluidd-links-card");
    if (!card) return;
    var inEdit = Array.from(document.querySelectorAll("button")).some(function (b) {
      return /VERLASSEN|EXIT|LEAVE/i.test((b.textContent || "").trim()) && b.closest(".v-toolbar, .layout-edit, header, .row");
    });
    var hidden = localStorage.getItem("k1c_fluidd_links_hidden") === "1";
    var chkWrap = document.getElementById("k1c-fl-edit-chk-wrap");
    var chkEl = document.getElementById("k1c-fl-edit-chk");
    if (chkWrap && chkEl) {
      chkWrap.style.display = inEdit ? "flex" : "none";
      chkEl.checked = !hidden;
    }
    if (hidden && !inEdit) {
      card.style.display = "none";
    } else {
      card.style.display = "";
      card.style.opacity = (hidden && inEdit) ? "0.5" : "1";
    }
  }, 350);

setInterval(function(){
  try {
    fetch(window.location.protocol + "//" + window.location.hostname + ":8088/api/ext_spool")
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(d){
        if (d && d.modules && typeof d.modules === "object") {
          var modChanged = (clusterModules.cfs_enabled !== d.modules.cfs_enabled) || (clusterModules.ext_spool_enabled !== d.modules.ext_spool_enabled) || (clusterModules.lll_plus_enabled !== d.modules.lll_plus_enabled) || (clusterModules.spoolman_enabled !== d.modules.spoolman_enabled);
          clusterModules = Object.assign({}, clusterModules, d.modules); window.__k1cClusterModules = clusterModules;
          var smB = document.getElementById("k1c-sm-banner");
          if (smB && !modOn(clusterModules.spoolman_enabled)) smB.style.display = "none";
          if (modChanged && typeof window.__k1cForceRender === "function") window.__k1cForceRender();
        }
        var es = d && d.ext_spool;
        var esRawType = es && es.type ? String(es.type).trim() : "";
        var esName = es && es.name ? String(es.name).trim() : "";
        var esBaseType = esRawType.toUpperCase();
        if (esBaseType) {
          var mEs = esBaseType.match(/\b(PLA-CF|PETG-CF|PA-CF|PA6-CF|ABS-CF|ASA-CF|PET-CF|PPS-CF|PLA-SILK|PLA|PETG|ABS|ASA|TPU|PA|PC|PET|HIPS|PP|PVA|BVOH|PPS)\b/);
          if (mEs) {
            if (!esName && esBaseType !== mEs[1]) esName = esRawType;
            esBaseType = mEs[1];
          }
        }
        var nextStr = (es && (Number(es.spool_id) !== 0 || es.brand) && esBaseType)
          ? JSON.stringify({ spool_id: Number(es.spool_id), vendor: es.brand || "", type: esBaseType, name: esName, color: es.color || "", rem_g: Number(es.rem_g || 0) })
          : "";
        var curStr = window.localStorage.getItem("k1c_cfs_holder_cache") || "";
        // Keep a manual Spool Holder entry when Spoolman has no spool assigned.
        var isManual = false; try { isManual = !!(JSON.parse(curStr || "null") || {}).manual; } catch (e) {}
        if (!nextStr && isManual) return;
        if (nextStr !== curStr) {
          if (nextStr) window.localStorage.setItem("k1c_cfs_holder_cache", nextStr);
          else window.localStorage.removeItem("k1c_cfs_holder_cache");
          if (typeof render === "function") render(latestSlots.filter(function(x){ return !x.is_holder; }), latestConnected);
        }
      }).catch(function(){});
  } catch(e) {}
}, 2500);

})();
