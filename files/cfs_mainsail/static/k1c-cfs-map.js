window.openMapAndPrintModal = async function(prefillPath = "", fromAutoTrigger = false) {
  const ex = document.getElementById("cfs-map-print-modal");
  if (ex) ex.remove();
  const ov = document.createElement("div");
  ov.id = "cfs-map-print-modal";
  ov.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;overscroll-behavior:contain;";
  const box = document.createElement("div");
  box.style.cssText = "background:#1e2028;color:#f3f4f6;border:1px solid #374151;border-radius:12px;width:100%;max-width:600px;overflow:visible;";
  box.innerHTML = [
    '<div style="display:flex;justify-content:space-between;padding:14px 20px;border-bottom:1px solid #2d313d;background:#181a20;font-weight:700;">',
    '<span>Map Filaments & Start Print</span><button id="cfs-mp-close" style="background:none;border:none;color:#9ca3af;font-size:20px;cursor:pointer;">&times;</button></div>',
    '<div style="padding:18px 20px;display:flex;flex-direction:column;gap:12px;">',
    '<select id="cfs-mp-file" style="width:100%;padding:9px;border-radius:8px;background:#13151a;color:#f3f4f6;border:1px solid #374151;"></select>',
    '<div style="font-size:13px;color:#d1d5db;">Please select the CFS slot matching each filament:</div>',
    '<div id="cfs-mp-warn" style="display:none;color:#ef4444;font-size:13px;font-weight:600;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.35);padding:8px 12px;border-radius:8px;">',
    'Unassigned filaments remaining – printing disabled.</div>',
    '<div id="cfs-mp-cards" style="display:flex;flex-wrap:wrap;gap:12px;min-height:105px;"></div>',
    '<div style="display:flex;justify-content:flex-end;gap:10px;">',
    '<button id="cfs-mp-cancel" style="padding:8px 16px;border-radius:8px;background:#2d313d;color:#fff;border:1px solid #3f4454;cursor:pointer;">Cancel</button>',
    '<button id="cfs-mp-start" style="padding:8px 18px;border-radius:8px;background:#4f7df3;color:#fff;border:none;cursor:pointer;font-weight:700;">Apply & Print</button></div></div>'
  ].join("");
  ov.appendChild(box); document.body.appendChild(ov);
  const close = () => { ov.remove(); window.__cfsAutoMapOpenFor = ""; };
  const cancelAuto = async () => {
    close();
    if (fromAutoTrigger) {
      await fetch("/printer/gcode/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ script: "_CFS_CANCEL_MAP" })
      });
    }
  };
  box.querySelector("#cfs-mp-close").onclick = cancelAuto;
  box.querySelector("#cfs-mp-cancel").onclick = cancelAuto;
  const fileSel = box.querySelector("#cfs-mp-file");
  const cardsEl = box.querySelector("#cfs-mp-cards");
  const warnEl = box.querySelector("#cfs-mp-warn");
  const startBtn = box.querySelector("#cfs-mp-start");
  const normMat = (m) => String(m || "").trim().toUpperCase().replace(/[^A-Z0-9+-]/g, "");
  const rgbToHex = (c) => {
    if (!c) return "";
    const s = String(c).trim();
    if (s.startsWith("#")) return s.replace(/^#/, "").toUpperCase().slice(0, 6);
    const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!m) return "";
    return [m[1], m[2], m[3]].map((x) => parseInt(x, 10).toString(16).padStart(2, "0")).join("").toUpperCase();
  };
  let reqs = [], assigns = [];

  let isExtMode = false;

  function getExternalHolderSlot() { /* EXT_HOLDER_HARDENED_OPT */
    let ch = null;
    try { ch = JSON.parse(localStorage.getItem("k1c_cfs_holder_cache") || "null"); } catch (e) {}
    let mat = String((ch && ch.type) || "").trim().toUpperCase();
    let hex = String((ch && ch.color) || "").replace(/^#/, "").toUpperCase().slice(0, 6);
    const remNum = ch ? Number(ch.rem_g) : 0;
    const prevId = ch ? Number(ch.prev_spool_id) : 0;
    let rem = remNum > 0 ? `${Math.round(remNum)}g` : "";
    const hEl = document.querySelector(".k1c-cfs-item.is-holder:not(.empty), [data-slot='HOLDER']:not(.empty)");
    if ((!mat || mat === "NONE" || mat === "-1") && hEl) {
      const tpEl = hEl.querySelector(".k1c-cfs-type");
      const domMat = String((tpEl && tpEl.textContent) || "").trim().toUpperCase();
      if (domMat && domMat !== "EMPTY" && domMat !== "---") mat = domMat;
    }
    const hasSpool = Boolean(hEl) || prevId > 0 || remNum > 0 || (mat && mat !== "NONE" && mat !== "-1" && mat !== "EXTERNAL");
    if (!hasSpool) return [];
    if (!mat || mat === "NONE" || mat === "-1") mat = "External";
    if (!/^[0-9A-F]{6}$/.test(hex)) hex = "64748B";
    return [{ id: "EXT", mat, rem, nm: normMat(mat), col: `#${hex}`, nc: hex }];
  }

  function getLoadedSlots() {
    if (isExtMode) return getExternalHolderSlot();
    const out = [], seen = new Set();
    const parseColorAny = (raw) => {
      if (!raw) return "";
      const str = String(raw).trim();
      if (str.startsWith("#")) {
        let h = str.replace(/^#/, "").toUpperCase();
        if (h.length === 3) h = h.split("").map((c) => c + c).join("");
        return h.slice(0, 6);
      }
      const m = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      if (!m) return "";
      return [m.slice(1,2).join(""), m.slice(2,3).join(""), m.slice(3,4).join("")]
        .map((x) => parseInt(x, 10).toString(16).padStart(2, "0")).join("").toUpperCase();
    };

    document.querySelectorAll(".k1c-cfs-item:not(.empty)").forEach((item) => {
      const chEl = item.querySelector(".k1c-cfs-channel");
      const tpEl = item.querySelector(".k1c-cfs-type");
      const spEl = item.querySelector(".k1c-cfs-spool") || item;
      const chTxt = String((chEl && chEl.textContent) || item.innerText || "").trim();
      const m = chTxt.match(/(\d+[A-D])/i);
      if (!m) return;
      const id = m.slice(1, 2).join("").toUpperCase();
      const mat = String((tpEl && tpEl.textContent) || "").trim();
      if (!mat || mat.toLowerCase() === "empty" || mat === "---" || seen.has(id)) return;
      seen.add(id);

      const rawVar = getComputedStyle(spEl).getPropertyValue("--spool-color")
        || getComputedStyle(item).getPropertyValue("--spool-color")
        || getComputedStyle(spEl).backgroundColor;
      const hex = parseColorAny(rawVar) || "9CA3AF";
      const rem = (item.dataset && item.dataset.rfidRem) ? item.dataset.rfidRem : "";
      out.push({ id, mat, rem, nm: normMat(mat), col: `#${hex}`, nc: hex });
    });

    out.sort((a, b) => a.id.localeCompare(b.id));
    const extSlots = getExternalHolderSlot();
    if (extSlots.length && !out.some((x) => x.id === "EXT")) out.push(extSlots[0]);
    return out;
  }

  let loadedSlotsCache = [];
  const matFamily = (m) => {
    const u = String(m || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (u.startsWith("PLACF")) return "PLACF";
    if (u.startsWith("PETGCF")) return "PETGCF";
    if (u.startsWith("PACF") || u.startsWith("PA6CF")) return "PACF";
    if (u.startsWith("PLA")) return "PLA";
    if (u.startsWith("PETG")) return "PETG";
    if (u === "ABS" || u === "ASA" || u.startsWith("ABSCF") || u.startsWith("ASACF")) return "ABS_ASA";
    if (u.startsWith("TPU") || u.startsWith("TPE")) return "TPU";
    if (u.startsWith("PA")) return "PA";
    if (u.startsWith("PC")) return "PC";
    return u;
  };
  const isFamilyCompatible = (reqNm, slotObj) => {
    if (!slotObj) return false;
    if (isExtMode && slotObj.id === "EXT" && slotObj.nm === "EXTERNAL") return true;
    return matFamily(reqNm) === matFamily(slotObj.nm);
  };

  function validate() {
    const multiExtBlock = isExtMode && reqs.length > 1;
    const unassigned = reqs.length > 0 && assigns.some((a) => !a);
    let mismatchMsg = "";
    if (!multiExtBlock && !unassigned) {
      for (let i = 0; i < reqs.length; i++) {
        const sl = loadedSlotsCache.find((x) => x.id === assigns[i]);
        if (sl && !isFamilyCompatible(reqs[i].nm, sl)) {
          mismatchMsg = `Materialabweichung: G-Code benötigt ${reqs[i].mat}, gewählt ist ${sl.mat} – nur gleiche Materialfamilie erlaubt.`;
          break;
        }
      }
    }
    const bad = multiExtBlock || unassigned || !!mismatchMsg;
    if (multiExtBlock) {
      warnEl.textContent = `Multimaterial-Druck (${reqs.length} Filamente) erfordert das CFS-C – bitte externes Filament entladen, um auf CFS umzuschalten.`;
    } else if (mismatchMsg) {
      warnEl.textContent = mismatchMsg;
    } else {
      const missingMats = reqs.filter((_, i) => !assigns[i]).map((r) => r.mat).join(", ");
      warnEl.textContent = `Kein passender Slot für ${missingMats} gefunden – nur gleiche Materialfamilie erlaubt.`;
    }
    warnEl.style.display = bad ? "block" : "none";
    startBtn.disabled = bad;
    startBtn.style.opacity = bad ? "0.45" : "1";
    startBtn.style.cursor = bad ? "not-allowed" : "pointer";
  }
  function render(list, slots) {
    const fgFor = (hex) => {
      const h = String(hex || "").replace(/^#/, "");
      if (h.length !== 6) return "#ffffff";
      const lum = (parseInt(h.slice(0, 2), 16) * 299 + parseInt(h.slice(2, 4), 16) * 587 + parseInt(h.slice(4, 6), 16) * 114) / 1000;
      return lum > 145 ? "#111827" : "#ffffff";
    };
    reqs = list;
    loadedSlotsCache = slots;
    const baseMat = (m) => {
      const u = String(m || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (u.startsWith("PLACF")) return "PLACF";
      if (u.startsWith("PETGCF")) return "PETGCF";
      if (u.startsWith("PACF")) return "PACF";
      if (u.startsWith("PLA")) return "PLA";
      if (u.startsWith("PETG")) return "PETG";
      if (u.startsWith("ABS")) return "ABS";
      if (u.startsWith("ASA")) return "ASA";
      if (u.startsWith("TPU")) return "TPU";
      return u;
    };
    const colDist = (h1, h2) => {
      if (!h1 || !h2 || h1.length !== 6 || h2.length !== 6) return 999999;
      const dr = parseInt(h1.slice(0,2),16) - parseInt(h2.slice(0,2),16);
      const dg = parseInt(h1.slice(2,4),16) - parseInt(h2.slice(2,4),16);
      const db = parseInt(h1.slice(4,6),16) - parseInt(h2.slice(4,6),16);
      return dr*dr + dg*dg + db*db;
    };
    const usedIds = new Set();
    const isMultiColor = reqs.length > 1;
    let extAssignedOnce = false; /* EXT_MULTICOLOR_GUARD */
    assigns = reqs.map((r) => {
      const compat = slots.filter((x) => isFamilyCompatible(r.nm, x));
      if (!compat.length) return "";
      const scored = compat.map((x) => {
        const exactMat = x.nm === r.nm ? 0 : 5000;
        const reused = usedIds.has(x.id) ? 200000 : 0;
        const extPenalty = (x.id === "EXT" && (isMultiColor || extAssignedOnce)) ? 1000000 : 0;
        return { id: x.id, score: colDist(r.nc, x.nc) + exactMat + reused + extPenalty };
      }).sort((x, y) => x.score - y.score);
      const best = scored.slice(0, 1).pop();
      if (best) {
        usedIds.add(best.id);
        if (best.id === "EXT") extAssignedOnce = true;
        return best.id;
      }
      return "";
    });
    cardsEl.innerHTML = "";
    reqs.forEach((r, idx) => {
      const card = document.createElement("div");
      card.style.cssText = "flex:1 1 140px;max-width:180px;background:#16181f;border:1px solid #2d313d;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:8px;align-items:center;";
      const top = document.createElement("div");
      top.style.cssText = `width:100%;padding:8px;border-radius:6px;background:${r.col};color:${r.tc};font-weight:700;font-size:14px;text-align:center;border:1px solid rgba(255,255,255,0.22);`;
      top.textContent = r.mat;
      card.appendChild(top);

      const ddWrap = document.createElement("div");
      ddWrap.style.cssText = "position:relative;width:100%;";
      const ddBtn = document.createElement("button");
      ddBtn.type = "button";
      const ddMenu = document.createElement("div");
      ddMenu.style.cssText = "display:none;position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:100001;background:#181a20;border:1px solid #4b5563;border-radius:8px;padding:4px;box-shadow:0 12px 28px rgba(0,0,0,0.65);flex-direction:column;gap:4px;max-height:175px;overflow-y:auto;overscroll-behavior:contain;";

      let curVal = assigns.slice(idx, idx + 1).join("") || "";
      const updateBtn = () => {
        const ch = slots.find((x) => x.id === curVal);
        if (!ch) {
          ddBtn.style.cssText = "width:100%;padding:8px;border-radius:6px;background:#1f222b;border:1px dashed #ef4444;color:#9ca3af;font-size:13px;font-weight:700;text-align:center;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;";
          ddBtn.innerHTML = '<span>-- Empty --</span><span style="font-size:10px;opacity:0.8;">▼</span>';
        } else {
          ddBtn.style.cssText = `width:100%;padding:8px;border-radius:6px;background:${ch.col};border:1px solid rgba(255,255,255,0.28);color:${fgFor(ch.col)};font-size:13px;font-weight:700;text-align:center;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;`;
          const subLine = ch.rem ? `<span style="font-size:11px;font-weight:600;opacity:0.88;">${ch.rem}</span>` : "";
          ddBtn.innerHTML = `<span style="display:flex;flex-direction:column;align-items:center;line-height:1.2;"><span>${ch.id} / ${ch.mat}</span>${subLine}</span><span style="font-size:10px;opacity:0.8;">▼</span>`;
        }
      };

      const buildItems = () => {
        ddMenu.innerHTML = "";
        const extUsedElsewhere = assigns.some((v, i) => i !== idx && v === "EXT");
        const items = [{ id: "", label: "-- Empty --", rem: "", bg: "#1f222b", fg: "#9ca3af", dashed: true }].concat(
          slots.map((x) => {
            const ok = isFamilyCompatible(r.nm, x);
            const isExtBlocked = x.id === "EXT" && extUsedElsewhere;
            const labelSuffix = isExtBlocked ? " (bereits belegt)" : (ok ? "" : " (unpassend)");
            return {
              id: x.id,
              label: `${x.id} / ${x.mat}${labelSuffix}`,
              rem: x.rem || "",
              bg: x.col,
              fg: fgFor(x.col),
              dashed: !ok || isExtBlocked,
              disabled: isExtBlocked
            };
          })
        );
        items.forEach((it) => {
          const item = document.createElement("button");
          if (it.disabled) {
            item.disabled = true;
            item.style.opacity = "0.45";
            item.style.cursor = "not-allowed";
          }
          item.type = "button";
          const active = it.id === curVal;
          item.style.cssText = `width:100%;padding:7px 8px;border-radius:6px;background:${it.bg};color:${it.fg};font-size:13px;font-weight:700;text-align:center;cursor:pointer;border:${active ? "2px solid #4f7df3" : it.dashed ? "1px dashed #6b7280" : "1px solid rgba(255,255,255,0.2)"};`;
          item.innerHTML = it.rem ? `<div style="line-height:1.2;"><div>${it.label}</div><div style="font-size:11px;font-weight:600;opacity:0.88;">${it.rem}</div></div>` : it.label;
          item.onclick = (ev) => {
            ev.stopPropagation();
            curVal = it.id;
            assigns.splice(idx, 1, curVal);
            updateBtn();
            ddMenu.style.display = "none";
            validate();
          };
          ddMenu.appendChild(item);
        });
      };

      ddBtn.onclick = (ev) => {
        ev.stopPropagation();
        const openNow = ddMenu.style.display === "flex";
        document.querySelectorAll(".cfs-dd-menu").forEach((m) => { m.style.display = "none"; });
        if (!openNow) { buildItems(); ddMenu.style.display = "flex"; }
      };
      ddMenu.className = "cfs-dd-menu";
      document.addEventListener("click", () => { ddMenu.style.display = "none"; });

      updateBtn();
      ddWrap.appendChild(ddBtn);
      ddWrap.appendChild(ddMenu);
      
      card.appendChild(ddWrap);
      cardsEl.appendChild(card);
    });
    validate();
  }

  async function loadGcode(path) {
    cardsEl.innerHTML = '<div style="color:#9ca3af;font-size:13px;">Reading G-Code...</div>';
    warnEl.style.display = "none"; startBtn.disabled = true;
    try {
      let types = [], cols = [];
      try {
        const mr = await fetch(`/server/files/metadata?filename=${encodeURIComponent(path)}`);
        const mj = await mr.json();
        const meta = mj.result || {};
        if (meta.filament_type) types = String(meta.filament_type).replace(/[\[\]"]/g, "").split(/[;,]+/).map((x) => x.trim()).filter(Boolean);
        if (Array.isArray(meta.filament_colors)) cols = meta.filament_colors;
        else if (meta.filament_colors) cols = String(meta.filament_colors).split(/[;,]+/).map((x) => x.trim()).filter(Boolean);
      } catch (e) {}

      const url = `/server/files/gcodes/${encodeURIComponent(path)}`;
      const r1 = await fetch(url, { headers: { Range: "bytes=0-65535" } });
      const t1 = await r1.text();
      const cr = r1.headers.get("Content-Range") || "";
      const tot = parseInt(cr.split("/").slice(1, 2).join("") || "0", 10);
      let t2 = "";
      if (tot > 65536) {
        const r2 = await fetch(url, { headers: { Range: `bytes=${Math.max(0, tot - 65536)}-${tot - 1}` } });
        t2 = await r2.text();
      }
      const txt = t1 + "\n" + t2;
      if (!types.length) {
        const tm = txt.match(/^;\s*filament_type\s*=\s*(.+)$/m);
        if (tm) types = tm.slice(1, 2).join("").split(/[;,]+/).map((x) => x.trim()).filter(Boolean);
      }
      if (!cols.length) {
        const cm = txt.match(/^;\s*filament_colour\s*=\s*(.+)$/m) || txt.match(/^;\s*default_filament_colour\s*=\s*(.+)$/m);
        if (cm) cols = cm.slice(1, 2).join("").split(/[;,]+/).map((x) => x.trim()).filter(Boolean);
      }
      const usedMatch = txt.match(/^;\s*filament_used_g\s*=\s*(.+)$/m) || txt.match(/^;\s*filament used \[g\]\s*=\s*(.+)$/m);
      const usedArr = usedMatch ? usedMatch.slice(1, 2).join("").split(/[;,]+/).map((x) => parseFloat(x.trim()) || 0) : [];
      const filHdrMatch = txt.match(/^;\s*filament\s*:\s*(.+)$/m);
      const filHdrIds = filHdrMatch ? filHdrMatch.slice(1, 2).join("").split(/[;,\s]+/).map((x) => parseInt(x.trim(), 10) - 1).filter((n) => !isNaN(n) && n >= 0) : [];

      const count = Math.max(types.length, cols.length, usedArr.length, filHdrIds.length ? Math.max(...filHdrIds) + 1 : 1, 1);
      const fnm = path.match(/(?:_|\b)(PLA-CF|PETG-CF|PA-CF|ASA|ABS|PETG|TPU|PLA|PA|PC)(?:_|\b)/i);
      const fb = fnm ? fnm.slice(1, 2).join("").toUpperCase() : "PLA";

      const toolIds = [];
      if (usedArr.length) {
        for (let i = 0; i < count; i++) {
          if (usedArr.slice(i, i + 1).pop() <= 0 && count > 1) continue;
          toolIds.push(i);
        }
      } else if (filHdrIds.length) {
        filHdrIds.forEach((n) => { if (!toolIds.includes(n)) toolIds.push(n); });
      } else {
        for (let i = 0; i < count; i++) toolIds.push(i);
      }
      if (!toolIds.length) toolIds.push(0);

      const list = toolIds.map((t) => {
        const mat = (types.slice(t, t + 1).join("") || types.slice(0, 1).join("") || fb).replace(/[\[\]"]/g, "").trim();
        const rawC = cols.slice(t, t + 1).join("") || cols.slice(0, 1).join("") || "#374151";
        const col = rawC.startsWith("#") ? rawC : `#${rawC}`;
        const h = rgbToHex(col);
        const tc = h.length === 6 && (parseInt(h.slice(0,2),16)*299 + parseInt(h.slice(2,4),16)*587 + parseInt(h.slice(4,6),16)*114)/1000 > 145 ? "#111827" : "#ffffff";
        return { t, mat, nm: normMat(mat), col, nc: h, tc };
      });
      let loaded = getLoadedSlots();
      if (!loaded.length) {
        try {
          const sr = await fetch("/cfs-gate/slots", { cache: "no-store" });
          if (sr.ok) {
            const sj = await sr.json();
            (sj.slots || []).forEach((sl) => {
              loaded.push({ id: sl.id, mat: sl.mat, rem: "", nm: normMat(sl.mat), col: sl.col, nc: sl.nc });
            });
          }
        } catch (e) {}
      }
      render(list, loaded);
    } catch (err) {
      cardsEl.innerHTML = `<div style="color:#ef4444;font-size:13px;">Fehler: ${err.message}</div>`;
    }
  }

  isExtMode = (typeof window.__isCfsNexusActive === "function") ? !(await window.__isCfsNexusActive()) : false;
  const r = await fetch("/server/files/list?root=gcodes");
  const j = await r.json();
  const files = (j.result || []).sort((a, b) => (b.modified || 0) - (a.modified || 0));
  files.forEach((f) => { const o = document.createElement("option"); o.value = f.path; o.textContent = f.path; fileSel.appendChild(o); });
  const initF = prefillPath || files.slice(0, 1).map((x) => x.path).join("");
  if (initF) { fileSel.value = initF; await loadGcode(initF); }
  fileSel.onchange = () => { if (fileSel.value) loadGcode(fileSel.value); };
  startBtn.onclick = async () => {
    if (startBtn.disabled) return;
    const slotToTn = (id) => {
      const m = String(id || "").match(/^(\d+)([A-D])$/i);
      return m ? (parseInt(m.slice(1,2).join(""), 10) - 1) * 4 + (m.slice(2,3).join("").toUpperCase().charCodeAt(0) - 65) : 0;
    };
    const usesExtHolder = isExtMode || assigns.some((a) => String(a || "").toUpperCase() === "EXT");
    const cmds = usesExtHolder ? ["SET_GCODE_VARIABLE MACRO=_CFS_EXT_PRINT VARIABLE=active VALUE=1"] : reqs.map((rq, i) => {
      const sid = assigns.slice(i, i + 1).join("");
      if (!sid || sid.toUpperCase() === "EXT") return "";
      const toolToTn = (t) => `T${Math.floor(t / 4) + 1}${String.fromCharCode(65 + (t % 4))}`;
      return `BOX_MODIFY_TN ${toolToTn(rq.t)}=T${String(sid).toUpperCase()}`;
    }).filter(Boolean);
    /* DIRECT_PRINT_START_FIX */
    const targetFile = String(fileSel.value || "").trim();
    close();
    if (cmds.length) {
      await fetch("/printer/gcode/script", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ script: cmds.join("\n") }) });
    }
    if (fromAutoTrigger) {
      await fetch("/printer/gcode/script", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ script: "_CFS_CONFIRM_MAP" }) });
    } else if (targetFile) {
      await fetch("/printer/print/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filename: targetFile }) });
    }
  };
};


(function(){
  if (window.__cfsOrcaGatePoller) return;
  window.__cfsOrcaGatePoller = true;
  setInterval(async function(){
    try {
      if (document.getElementById("cfs-map-print-modal")) return;
      const r = await fetch("/cfs-gate/pending", { cache: "no-store" });
      if (!r.ok) return;
      const d = await r.json();
      if (d && d.filename) {
        await fetch("/cfs-gate/clear", { method: "POST" });
        const gm = localStorage.getItem("cfs_auto_map_mode") || (localStorage.getItem("cfs_auto_map_modal") === "0" ? "mismatch" : "always");
        if (gm === "mismatch") {
          try {
            let ch = null; try { ch = JSON.parse(localStorage.getItem("k1c_cfs_holder_cache") || "null"); } catch (e) {}
            const hType = String((ch && ch.type) || "").trim().toUpperCase();
            if (hType && hType !== "NONE" && hType !== "-1" && hType !== "EMPTY") {
              const mr = await fetch("/server/files/metadata?filename=" + encodeURIComponent(d.filename));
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
                await fetch("/printer/gcode/script", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ script: "SET_GCODE_VARIABLE MACRO=_CFS_EXT_PRINT VARIABLE=active VALUE=1" }) });
                await fetch("/printer/print/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filename: d.filename }) });
                return;
              }
            }
          } catch (e) {}
        }
        if (typeof window.openMapAndPrintModal === "function") {
          window.openMapAndPrintModal(d.filename, false);
        }
      }
    } catch (e) {}
  }, 1500);
})();
