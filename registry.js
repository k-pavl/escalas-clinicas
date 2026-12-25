/**
 * Escalas Clínicas — Registro Maestro Único y Utilidades Compartidas (v1.9.2)
 * Centraliza: orden maestro de Ghaemi, metadatos de 40 instrumentos, validación,
 * esc(), showToast(), getLocalIsoDate(), compareSemver() y createModal().
 */
window.AppRegistry = (function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, durationMs) {
    const box = document.getElementById('toast-container');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${esc(msg)}</span>`;
    box.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, durationMs || 3600);
  }

  function getLocalIsoDate(d) {
    const dt = d instanceof Date ? d : new Date();
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function compareSemver(a, b) {
    const pa = String(a || '0').split('.').map(n => Number(n) || 0);
    const pb = String(b || '0').split('.').map(n => Number(n) || 0);
    for (let i = 0; i < 3; i++) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    }
    return 0;
  }

  function createModal(opts) {
    const o = opts || {};
    const prevFocus = document.activeElement;
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    if (o.html) backdrop.innerHTML = o.html;
    let closed = false;

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKeyDown);
      if (typeof o.onCleanup === 'function') { try { o.onCleanup(); } catch (e) {} }
      backdrop.remove();
      if (prevFocus && typeof prevFocus.focus === 'function' && document.body.contains(prevFocus)) {
        try { prevFocus.focus(); } catch (e) {}
      }
    }

    function onKeyDown(ev) {
      if (ev.key === 'Escape' && o.closeOnEsc !== false) {
        ev.preventDefault();
        close();
      }
    }

    if (o.closeOnBackdrop !== false) {
      backdrop.addEventListener('click', ev => { if (ev.target === backdrop) close(); });
    }
    document.addEventListener('keydown', onKeyDown);
    document.body.appendChild(backdrop);
    return { el: backdrop, close };
  }

  const MASTER_GROUPS_ORDER = [
    'Trastorno bipolar',
    'Depresión',
    'Sueño y cronotipo',
    'Ansiedad',
    'TOC',
    'Trauma y regulación emocional',
    'Espectro autista (TEA / CEA)',
    'TDAH y Desconexión Cognitiva',
    'Tamizajes diferenciales',
    'Seguimiento psicofarmacológico'
  ];

  const GROUP_DISPLAY_TITLE = {
    'Depresión': 'Depresión y riesgo',
    'TOC': 'TOC (Obsesiones y compulsiones)',
    'Tamizajes diferenciales': 'Tamizajes diferenciales y alimentación',
    'Seguimiento psicofarmacológico': 'Seguimiento psicofarmacológico y bienestar'
  };

  const SCALES_META = [
    { id: 'bipolarity_index', name: 'Bipolarity Index (BI)',                  shortLabel: 'Bipolarity Index (En consulta)', group: 'Trastorno bipolar', modality: 'hetero', validation: 'estandar_espanol' },
    { id: 'ymrs',             name: 'YMRS (Escala de Manía de Young)',        shortLabel: 'YMRS (En consulta)',             group: 'Trastorno bipolar', modality: 'hetero', validation: 'estandar_espanol' },
    { id: 'fast',             name: 'FAST (Funcionamiento en Ánimo)',         shortLabel: 'FAST (En consulta)',             group: 'Trastorno bipolar', modality: 'hetero', validation: 'validacion_local' },
    { id: 'mdq',              name: 'MDQ (Trastornos del Ánimo)',             shortLabel: 'MDQ',                            group: 'Trastorno bipolar', modality: 'auto',   validation: 'estandar_espanol' },
    { id: 'hcl32',            name: 'HCL-32 (Hipomanía)',                     shortLabel: 'HCL-32',                         group: 'Trastorno bipolar', modality: 'auto',   validation: 'estandar_espanol' },
    { id: 'bsds',             name: 'BSDS (Espectro Bipolar)',                shortLabel: 'BSDS',                           group: 'Trastorno bipolar', modality: 'auto',   validation: 'validacion_local' },
    { id: 'cssrs',            name: 'C-SSRS (Escala Columbia de Riesgo)',     shortLabel: 'C-SSRS (En consulta)',           group: 'Depresión',         modality: 'hetero', validation: 'estandar_espanol', defaultOffPatient: true },
    { id: 'madrs',            name: 'MADRS (Depresión Montgomery-Åsberg)',    shortLabel: 'MADRS (En consulta)',            group: 'Depresión',         modality: 'hetero', validation: 'estandar_espanol' },
    { id: 'phq9',             name: 'PHQ-9 (Depresión)',                      shortLabel: 'PHQ-9',                          group: 'Depresión',         modality: 'auto',   validation: 'estandar_espanol' },
    { id: 'isi',              name: 'ISI (Gravedad del Insomnio)',            shortLabel: 'ISI (Insomnio)',                 group: 'Sueño y cronotipo', modality: 'auto',   validation: 'estandar_espanol' },
    { id: 'ess',              name: 'Epworth ESS (Somnolencia Diurna)',       shortLabel: 'Epworth (ESS)',                  group: 'Sueño y cronotipo', modality: 'auto',   validation: 'estandar_espanol' },
    { id: 'rmeq',             name: 'rMEQ (Cronotipo Circadiano)',            shortLabel: 'rMEQ (Cronotipo)',               group: 'Sueño y cronotipo', modality: 'auto',   validation: 'validacion_local' },
    { id: 'gad7',             name: 'GAD-7 (Ansiedad Generalizada)',          shortLabel: 'GAD-7',                          group: 'Ansiedad',          modality: 'auto',   validation: 'estandar_espanol' },
    { id: 'spin',             name: 'SPIN (Ansiedad Social)',                 shortLabel: 'SPIN',                           group: 'Ansiedad',          modality: 'auto',   validation: 'estandar_espanol' },
    { id: 'pdss_sr',          name: 'PDSS-SR (Pánico y Agorafobia)',          shortLabel: 'PDSS-SR',                        group: 'Ansiedad',          modality: 'auto',   validation: 'estandar_espanol' },
    { id: 'ybocs',            name: 'Y-BOCS (Yale-Brown TOC)',                shortLabel: 'Y-BOCS (En consulta)',           group: 'TOC',               modality: 'hetero', validation: 'estandar_espanol' },
    { id: 'ocir',             name: 'OCI-R (Obsesivo-Compulsivo)',            shortLabel: 'OCI-R',                          group: 'TOC',               modality: 'auto',   validation: 'estandar_espanol' },
    { id: 'pcl5',             name: 'PCL-5 (Estrés Postraumático DSM-5)',     shortLabel: 'PCL-5',                          group: 'Trauma y regulación emocional', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'itq',              name: 'ITQ (Trauma CIE-11)',                    shortLabel: 'ITQ',                            group: 'Trauma y regulación emocional', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'ders_sf',          name: 'DERS-SF (Regulación Emocional)',         shortLabel: 'DERS-SF',                        group: 'Trauma y regulación emocional', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'raads14',          name: 'RAADS-14 Screen (Espectro Autista)',     shortLabel: 'RAADS-14 Screen',                group: 'Espectro autista (TEA / CEA)', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'aq50',             name: 'AQ-50 (Cociente Espectro Autista)',      shortLabel: 'AQ-50',                          group: 'Espectro autista (TEA / CEA)', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'raads_r',          name: 'RAADS-R (Escala Ritvo Revisada)',        shortLabel: 'RAADS-R',                        group: 'Espectro autista (TEA / CEA)', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'cat_q',            name: 'CAT-Q (Camuflaje Social)',               shortLabel: 'CAT-Q',                          group: 'Espectro autista (TEA / CEA)', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'gsq',              name: 'GSQ (Perfil Sensorial de Glasgow)',      shortLabel: 'GSQ (Sensorial)',                group: 'Espectro autista (TEA / CEA)', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'diva5',            name: 'DIVA-5 (Entrevista Diagnóstica TDAH)',   shortLabel: 'DIVA-5 (En consulta)',           group: 'TDAH y Desconexión Cognitiva', modality: 'hetero', validation: 'adaptacion_local' },
    { id: 'asrs_v11',         name: 'ASRS v1.1 (Tamizaje TDAH)',              shortLabel: 'ASRS v1.1 (Tamizaje TDAH)',      group: 'TDAH y Desconexión Cognitiva', modality: 'auto',   validation: 'estandar_espanol' },
    { id: 'wurs25',           name: 'WURS-25 (Antecedentes Infantiles)',      shortLabel: 'WURS-25 (Infancia)',             group: 'TDAH y Desconexión Cognitiva', modality: 'auto',   validation: 'estandar_espanol' },
    { id: 'baars_infancia',   name: 'BAARS-IV Infancia (5–12 años)',          shortLabel: 'BAARS-IV Infancia',              group: 'TDAH y Desconexión Cognitiva', modality: 'auto',   validation: 'adaptacion_local' },
    { id: 'baars_actual',     name: 'BAARS-IV Actual + Desconexión Cognitiva (CDS)', shortLabel: 'BAARS-IV Actual + CDS',          group: 'TDAH y Desconexión Cognitiva', modality: 'auto',   validation: 'adaptacion_local' },
    { id: 'aci_cds',          name: 'ACI (Desconexión Cognitiva / CDS)',      shortLabel: 'ACI (CDS)',                      group: 'TDAH y Desconexión Cognitiva', modality: 'auto',   validation: 'adaptacion_local' },
    { id: 'bdefs_lf',         name: 'BDEFS-LF (Funciones Ejecutivas)',        shortLabel: 'BDEFS-LF (Funciones Ejecutivas)',group: 'TDAH y Desconexión Cognitiva', modality: 'auto',   validation: 'adaptacion_local' },
    { id: 'bfis_lf',          name: 'BFIS-LF (Deterioro Funcional)',          shortLabel: 'BFIS-LF (Impacto Funcional)',    group: 'TDAH y Desconexión Cognitiva', modality: 'auto',   validation: 'adaptacion_local' },
    { id: 'audit',            name: 'AUDIT (Consumo de Alcohol)',             shortLabel: 'AUDIT',                          group: 'Tamizajes diferenciales', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'dast10',           name: 'DAST-10 (Consumo de Sustancias)',        shortLabel: 'DAST-10',                        group: 'Tamizajes diferenciales', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'msi_bpd',          name: 'MSI-BPD (Tamizaje TLP)',                 shortLabel: 'MSI-BPD',                        group: 'Tamizajes diferenciales', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'bes',              name: 'BES (Atracones Alimentarios)',           shortLabel: 'BES',                            group: 'Tamizajes diferenciales', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'who5',             name: 'WHO-5 (Índice de Bienestar OMS)',        shortLabel: 'WHO-5',                          group: 'Seguimiento psicofarmacológico', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'fibser',           name: 'FIBSER (Efectos Adversos)',              shortLabel: 'FIBSER',                         group: 'Seguimiento psicofarmacológico', modality: 'auto', validation: 'estandar_espanol' },
    { id: 'salsex',           name: 'PRSexDQ-SALSEX (Esfera Sexual)',         shortLabel: 'PRSexDQ-SALSEX',                 group: 'Seguimiento psicofarmacológico', modality: 'auto', validation: 'validacion_local' }
  ];

  const MASTER_SCALE_ORDER = SCALES_META.map(m => m.id);
  const SCALES_BY_ID = {}, SCALE_LABELS = {}, SCALE_VALIDATION_STATUS = {};
  SCALES_META.forEach(m => { SCALES_BY_ID[m.id] = m; SCALE_LABELS[m.id] = m.shortLabel; SCALE_VALIDATION_STATUS[m.id] = m.validation; });

  function getValidationStatusLabel(code) {
    if (code === 'validacion_local') return 'Validación local / hispanohablante';
    if (code === 'estandar_espanol') return 'Estándar en español (sin baremo argentino propio)';
    return 'Traducción / adaptación local no validada';
  }
  function getValidationBadgeMeta(code) {
    if (code === 'validacion_local') return { label: 'Validación local / hispanohablante', shortLabel: 'Validada local', cls: 'val-badge-local' };
    if (code === 'estandar_espanol') return { label: 'Estándar en español (sin baremo argentino)', shortLabel: 'Estándar español', cls: 'val-badge-std' };
    return { label: 'Traducción / adaptación local no validada', shortLabel: 'Traducción no validada', cls: 'val-badge-adapt' };
  }
  function getGroupRank(groupName) {
    const norm = groupName === 'Sueño' ? 'Sueño y cronotipo' : groupName;
    const i = MASTER_GROUPS_ORDER.indexOf(norm);
    return i === -1 ? 99 : i;
  }
  function getScaleRank(scaleId) {
    const base = String(scaleId || '').replace('_allegado', '');
    const i = MASTER_SCALE_ORDER.indexOf(base);
    return i === -1 ? 999 : i;
  }

  return {
    esc, showToast, getLocalIsoDate, compareSemver, createModal,
    MASTER_GROUPS_ORDER, GROUP_DISPLAY_TITLE, MASTER_SCALE_ORDER,
    SCALES_META, SCALES_BY_ID, SCALE_LABELS, SCALE_VALIDATION_STATUS,
    getValidationStatusLabel, getValidationBadgeMeta, getGroupRank, getScaleRank
  };
})();
