(function(){
  if (window.__k1cI18n) return;
  const D = {
    en: {sm_connected:"Spoolman connected",sm_offline:"Spoolman offline",sm_buf:"Usage buffered locally",sm_inbuf:"{mm} mm buffered",sm_sync:"Syncing {mm} mm buffer...",sm_slots:"Slots ↔ Spools ↗",sm_check:"Check ↗",map_title:"Map Filaments & Start Print",map_select_hint:"Please select the CFS slot matching each filament:",map_warn_unassigned:"Unassigned filaments remaining – printing disabled.",map_empty:"-- Empty --",map_auto_main:"Always open before starting a print",map_auto_sub:"When unchecked, opens only if matching filament is missing in CFS-C",map_cancel:"Cancel",map_apply:"Apply & Print",map_reading:"Reading G-Code..."},
    de: {sm_connected:"Spoolman verbunden",sm_offline:"Spoolman offline",sm_buf:"Verbrauch wird lokal gepuffert",sm_inbuf:"{mm} mm im Puffer",sm_sync:"Synchronisiere {mm} mm Puffer...",sm_slots:"Slots ↔ Spulen ↗",sm_check:"Prüfen ↗",map_title:"Filamente zuordnen & Druck starten",map_select_hint:"Bitte wählen Sie den CFS-Slot aus, der dem jeweiligen Filament entspricht:",map_warn_unassigned:"Es gibt Filamente ohne Zuordnung – Drucken nicht möglich.",map_empty:"-- Leer --",map_auto_main:"Immer vor dem Druckstart öffnen",map_auto_sub:"Ohne Haken öffnet sich der Dialog nur, wenn passendes Filament im CFS-C fehlt",map_cancel:"Abbrechen",map_apply:"Übernehmen & Drucken",map_reading:"Lese G-Code..."},
    fr: {sm_connected:"Spoolman connecté",sm_offline:"Spoolman hors ligne",sm_buf:"Consommation en tampon",sm_inbuf:"{mm} mm en tampon",sm_sync:"Synchronisation {mm} mm...",sm_slots:"Slots ↔ Bobines ↗",sm_check:"Vérifier ↗",map_title:"Associer les filaments et démarrer l'impression",map_select_hint:"Veuillez sélectionner l'emplacement CFS correspondant à chaque filament :",map_warn_unassigned:"Filaments non attribués – impression impossible.",map_empty:"-- Vide --",map_auto_main:"Toujours ouvrir avant de démarrer l'impression",map_auto_sub:"Si décoché, s'ouvre uniquement si un filament manque dans le CFS-C",map_cancel:"Annuler",map_apply:"Appliquer et imprimer",map_reading:"Lecture du G-Code..."},
    es: {sm_connected:"Spoolman conectado",sm_offline:"Spoolman sin conexión",sm_buf:"Consumo en búfer",sm_inbuf:"{mm} mm en búfer",sm_sync:"Sincronizando {mm} mm...",sm_slots:"Ranuras ↔ Bobinas ↗",sm_check:"Revisar ↗",map_title:"Asignar filamentos e iniciar impresión",map_select_hint:"Seleccione la ranura CFS correspondiente a cada filamento:",map_warn_unassigned:"Hay filamentos sin asignar – no se puede imprimir.",map_empty:"-- Vacío --",map_auto_main:"Abrir siempre antes de iniciar una impresión",map_auto_sub:"Si está desmarcado, solo se abre si falta el filamento en el CFS-C",map_cancel:"Cancelar",map_apply:"Aplicar e imprimir",map_reading:"Leyendo G-Code..."},
    it: {sm_connected:"Spoolman connesso",sm_offline:"Spoolman offline",sm_buf:"Consumo in buffer",sm_inbuf:"{mm} mm nel buffer",sm_sync:"Sincronizzazione {mm} mm...",sm_slots:"Slot ↔ Bobine ↗",sm_check:"Verifica ↗",map_title:"Assegna filamenti e avvia stampa",map_select_hint:"Seleziona lo slot CFS corrispondente a ciascun filamento:",map_warn_unassigned:"Filamenti non assegnati – stampa disabilitata.",map_empty:"-- Vuoto --",map_auto_main:"Apri sempre prima di avviare una stampa",map_auto_sub:"Se deselezionato, si apre solo se manca il filamento nel CFS-C",map_cancel:"Annulla",map_apply:"Applica e stampa",map_reading:"Lettura G-Code..."},
    nl: {sm_connected:"Spoolman verbonden",sm_offline:"Spoolman offline",sm_buf:"Verbruik gebufferd",sm_inbuf:"{mm} mm in buffer",sm_sync:"Synchroniseren {mm} mm...",sm_slots:"Slots ↔ Spoelen ↗",sm_check:"Controleren ↗",map_title:"Filamenten toewijzen & print starten",map_select_hint:"Selecteer het CFS-slot dat overeenkomt met elk filament:",map_warn_unassigned:"Niet-toegewezen filamenten – printen uitgeschakeld.",map_empty:"-- Leeg --",map_auto_main:"Altijd openen voor het starten van een print",map_auto_sub:"Indien uitgevinkt, opent alleen als passend filament ontbreekt in CFS-C",map_cancel:"Annuleren",map_apply:"Toepassen & printen",map_reading:"G-Code lezen..."}
  };
  let cur = "en";
  const norm = r => { const b = String(r||"").trim().toLowerCase().split(/[-_]/)[0]; return D[b] ? b : ""; };
  const det = () => {
    try {
      const h = norm(document.documentElement && document.documentElement.lang); if (h) return h;
      for (let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||"";if(/locale|lang/i.test(k)){const v=localStorage.getItem(k)||"",m=v.match(/"locale"\s*:\s*"([a-zA-Z_-]+)"/)||v.match(/^"?([a-zA-Z_-]{2,5})"?$/),n=norm(m?m[1]:v);if(n)return n;}}
      const nv = norm(navigator.language||navigator.userLanguage); if (nv) return nv;
    } catch(e){}
    return "en";
  };
  async function sync(){
    for (const u of ["/server/database/item?namespace=mainsail&key=general","/server/database/item?namespace=fluidd&key=config"]){
      try{const r=await fetch(u);if(r.ok){const j=await r.json(),v=j&&j.result&&j.result.value,n=norm(v&&(v.locale||(v.uiSettings&&v.uiSettings.general&&v.uiSettings.general.locale)));if(n){cur=n;return;}}}catch(e){}
    }
    cur = det();
  }
  cur = det(); sync(); setInterval(sync, 4000);
  window.__k1cI18n = { t: k => (D[cur]&&D[cur][k]!==undefined)?D[cur][k]:(D.en[k]||k), lang: () => cur };
})();
