let ORCA_CANDIDATES = [];
function _orcaPick(d, k, defVal){ const v = d ? d[k] : undefined; if(Array.isArray(v)) return v.length ? v[0] : defVal; return (v !== undefined && v !== null && v !== '') ? v : defVal; }
function _checkCfsAllowed(probe){
  const u = String(probe || '').toUpperCase();
  if((u.includes('-CF') || u.includes('-GF')) && !SETTINGS.allow_cf) return 'Blocked (CF/GF disabled in Settings)';
  if(u.includes('GLOW') && !SETTINGS.allow_glow) return 'Blocked (PLA Glow disabled in Settings)';
  if((u.includes('TPU 85A') || u.includes('TPU85A') || /\bTPE\b/.test(u)) && !SETTINGS.allow_soft) return 'Blocked (Soft TPU/TPE disabled in Settings)';
  return '';
}
async function openOrcaPreviewFromFiles(fileArr){
  const jsonFiles = [...(fileArr || [])].filter(f => f && f.name && f.name.toLowerCase().endsWith('.json'));
  if(!jsonFiles.length){ alert('No .json filament files found.'); return; }
  ORCA_CANDIDATES = [];
  for(const f of jsonFiles){
    try{
      const raw = await f.text(), cfg = JSON.parse(raw);
      if(cfg.type && cfg.type !== 'filament') continue;
      const rawName = String(_orcaPick(cfg, 'name', f.name.replace(/\.json$/i,''))).split('@')[0].trim(), inh = String(_orcaPick(cfg, 'inherits', '')).split('@')[0].trim();
      let mtype = String(_orcaPick(cfg, 'filament_type', '')).trim(), probe = `${mtype} ${rawName} ${inh}`;
      if(!mtype) mtype = ['PLA-CF','PETG-CF','PA-CF','ASA','ABS','PETG','TPU','PA','PC','PLA'].find(c => probe.toUpperCase().includes(c)) || 'PLA';
      let brand = String(_orcaPick(cfg, 'filament_vendor', '')).trim();
      if(!brand) brand = ['Creality','Sunlu','Jayo','Eryone','eSun','Bambu','Polymaker','Prusament','Anycubic','Elegoo'].find(k => `${rawName} ${inh}`.toLowerCase().includes(k.toLowerCase())) || 'Custom';
      let fullName = rawName || mtype;
      if(fullName.toLowerCase().startsWith(brand.toLowerCase() + ' ')) fullName = fullName.slice(brand.length + 1).trim();
      const noz = _orcaPick(cfg, 'nozzle_temperature', '220'), bed = _orcaPick(cfg, 'textured_plate_temp', _orcaPick(cfg, 'hot_plate_temp', '60')), blockedReason = _checkCfsAllowed(probe);
      const exists = (typeof ITEMS !== 'undefined' ? ITEMS : []).some(it => it.custom && String(it.brand||'').toLowerCase() === brand.toLowerCase() && String(it.name||'').toLowerCase() === fullName.toLowerCase());
      ORCA_CANDIDATES.push({ raw, brand, fullName, mtype, noz, bed, blockedReason, exists });
    }catch(e){}
  }
  if(!ORCA_CANDIDATES.length){ alert('No valid OrcaSlicer filament profiles found.'); return; }
  const pHint = (SETTINGS.orca_path && SETTINGS.orca_path.trim()) ? SETTINGS.orca_path.trim() : '%APPDATA%\\OrcaSlicer\\user';
  document.getElementById('orcaImpHint').innerHTML = `Found <b>${ORCA_CANDIDATES.length}</b> profile(s) &middot; Default folder: <code>${pHint}</code>`;
  document.getElementById('orcaImpList').innerHTML = ORCA_CANDIDATES.map((c, idx) => `<label style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:#111827;padding:8px 10px;border-radius:6px;border:1px solid #374151;cursor:${c.blockedReason?'not-allowed':'pointer'};${c.blockedReason?'opacity:.55;':''}"><span style="display:flex;align-items:center;gap:8px"><input type="checkbox" class="orcaImpCb" data-idx="${idx}" ${c.blockedReason?'disabled':'checked'}> <b>${c.brand}</b> ${c.fullName} <span style="color:#9ca3af;font-size:12px">(${c.mtype} &middot; ${c.noz}&deg;C / ${c.bed}&deg;C)</span></span>${c.blockedReason?`<span style="background:#7f1d1d;color:#fca5a5;padding:2px 7px;border-radius:999px;font-size:11px">${c.blockedReason}</span>`:(c.exists?`<span style="background:#1e3a8a;color:#93c5fd;padding:2px 7px;border-radius:999px;font-size:11px">UPDATE</span>`:`<span style="background:#14532d;color:#86efac;padding:2px 7px;border-radius:999px;font-size:11px">NEW</span>`)}</label>`).join('');
  document.getElementById('orcaImpModal').classList.add('open');
}
function toggleOrcaImpAll(v){ document.querySelectorAll('.orcaImpCb:not(:disabled)').forEach(cb => cb.checked = v); }
async function confirmOrcaImport(){
  const files = Array.from(document.querySelectorAll('.orcaImpCb:checked')).map(cb => ORCA_CANDIDATES[Number(cb.dataset.idx)].raw);
  if(!files.length) return alert('Please select at least one profile.');
  const r = await (await fetch('api/import_orca', { method: 'POST', body: JSON.stringify({ files, allow_cf: !!SETTINGS.allow_cf, allow_glow: !!SETTINGS.allow_glow, allow_soft: !!SETTINGS.allow_soft }) })).json();
  if(!r.ok) return alert(r.error);
  document.getElementById('orcaImpModal').classList.remove('open'); msg(`OrcaSlicer import: ${r.added} added, ${r.updated} updated`); load();
}
function openOrcaExportModal(){ document.getElementById('orcaExpStock').checked = false; renderOrcaExportList(); document.getElementById('orcaExpModal').classList.add('open'); }
function renderOrcaExportList(){
  const incStock = document.getElementById('orcaExpStock').checked, rows = (typeof ITEMS !== 'undefined' ? ITEMS : []).filter(it => incStock || it.custom), list = document.getElementById('orcaExpList');
  if(!rows.length){ list.innerHTML = `<div style="color:#9ca3af;font-size:12px;padding:8px">No custom profiles found.</div>`; return; }
  list.innerHTML = rows.map(it => `<label style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:#111827;padding:7px 10px;border-radius:6px;border:1px solid #374151;cursor:pointer"><span style="display:flex;align-items:center;gap:8px"><input type="checkbox" class="orcaExpCb" value="${it.id}" ${it.custom?'checked':''}> <code>${it.id}</code> <b>${it.brand}</b> ${it.name} <span style="color:#9ca3af;font-size:12px">(${it.type} &middot; ${it.nozzle}&deg;C / ${it.bed}&deg;C)</span></span><span style="font-size:11px;color:${it.custom?'#4ade80':'#9ca3af'}">${it.custom?'Custom':'Stock'}</span></label>`).join('');
}
function toggleOrcaExpAll(v){ document.querySelectorAll('.orcaExpCb').forEach(cb => cb.checked = v); }
function confirmOrcaExport(){
  const ids = Array.from(document.querySelectorAll('.orcaExpCb:checked')).map(cb => cb.value);
  if(!ids.length) return alert('Please select at least one profile.');
  document.getElementById('orcaExpModal').classList.remove('open'); window.location.href = 'api/export_orca?ids=' + encodeURIComponent(ids.join(','));
}
async function _walkDirHandle(dirHandle, out){
  for await (const [, entry] of dirHandle.entries()){
    if(entry.kind === 'file' && entry.name.toLowerCase().endsWith('.json')) out.push(await entry.getFile());
    else if(entry.kind === 'directory') await _walkDirHandle(entry, out);
  }
}
async function pickOrcaFilesSmart(){
  if(window.showOpenFilePicker){
    try{ const hs = await window.showOpenFilePicker({ id: 'orca-filaments', multiple: true, types: [{ description: 'OrcaSlicer JSON', accept: { 'application/json': ['.json'] } }] }); const fs = await Promise.all(hs.map(h => h.getFile())); if(fs.length) openOrcaPreviewFromFiles(fs); return; }catch(e){ if(e && e.name === 'AbortError') return; }
  }
  document.getElementById('orcaFile').click();
}
async function pickOrcaDirSmart(rememberOnly){
  if(window.showDirectoryPicker){
    try{ const dh = await window.showDirectoryPicker({ id: 'orca-filaments', mode: 'read' }); if(rememberOnly){ const inp = document.getElementById('s_orca_path'); if(inp && !inp.value.trim()) inp.value = dh.name; msg('OrcaSlicer folder remembered: ' + dh.name); return; } const fs = []; await _walkDirHandle(dh, fs); openOrcaPreviewFromFiles(fs); return; }catch(e){ if(e && e.name === 'AbortError') return; }
  }
  if(!rememberOnly) document.getElementById('orcaDir').click();
}
function copyOrcaDefaultPath(){
  const p = (document.getElementById('s_orca_path') && document.getElementById('s_orca_path').value.trim()) || (SETTINGS.orca_path && SETTINGS.orca_path.trim()) || '%APPDATA%\\OrcaSlicer\\user';
  if(navigator.clipboard) navigator.clipboard.writeText(p);
  msg('Copied path: ' + p);
}
async function _collectDroppedFiles(dt){
  const out = [], items = dt.items ? [...dt.items] : [];
  async function walk(entry){ if(!entry) return; if(entry.isFile) await new Promise(res => entry.file(f => { out.push(f); res(); }, () => res())); else if(entry.isDirectory){ const rd = entry.createReader(); let b = []; do { b = await new Promise(res => rd.readEntries(res, () => res())); for(const ch of b) await walk(ch); } while(b.length > 0); } }
  if(items.length && items[0].webkitGetAsEntry){ for(const it of items){ const ent = it.webkitGetAsEntry(); if(ent) await walk(ent); } return out; }
  return [...(dt.files || [])];
}
let _dragDepth = 0;
document.addEventListener('dragenter', e => { if(e.dataTransfer && e.dataTransfer.types && e.dataTransfer.types.includes('Files')){ _dragDepth++; document.getElementById('dropOverlay').style.display = 'flex'; } });
document.addEventListener('dragleave', () => { _dragDepth = Math.max(0, _dragDepth - 1); if(_dragDepth === 0) document.getElementById('dropOverlay').style.display = 'none'; });
document.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); }, true);
document.addEventListener('drop', async e => { e.preventDefault(); e.stopPropagation(); _dragDepth = 0; document.getElementById('dropOverlay').style.display = 'none'; if(e.dataTransfer){ const files = await _collectDroppedFiles(e.dataTransfer); if(files.length) openOrcaPreviewFromFiles(files); } }, true);

document.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); if(e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; }, true);
(function _initDropBar(){
  const bar = document.querySelector('.bar');
  if(!bar || document.getElementById('orcaDropBar')) return;
  const dz = document.createElement('div');
  dz.id = 'orcaDropBar';
  dz.style.cssText = 'border:1.5px dashed #374151;border-radius:8px;padding:8px 12px;margin:10px 0;text-align:center;font-size:12px;color:#9ca3af;cursor:pointer;transition:.15s';
  dz.innerHTML = '📂 <b>OrcaSlicer Drag &amp; Drop:</b> Ordner (z.B. <code>user</code> / <code>filament</code>) oder <code>.json</code>-Dateien einfach hier auf die Seite ziehen';
  dz.onclick = () => document.getElementById('orcaDir').click();
  bar.parentNode.insertBefore(dz, bar.nextSibling);
})();
