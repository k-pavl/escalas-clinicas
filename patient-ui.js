/**
 * Escalas Clínicas — Vista Paciente y Enlace Multi-Allegado (v1.9.1)
 * - Un cuestionario por pantalla (Opción 1) con botón «Ver lista» e índice de progreso.
 * - Sin instrucciones duplicadas: barra fija compacta visible únicamente al desplazarse.
 * - Avance inteligente (Opción A): scroll suave a la siguiente pregunta en respuestas bajas
 *   (dejando visible el comentario recién contestado); quieto en respuestas altas para facilitar ejemplos.
 * - Botón «Guardar y salir» + autoguardado silencioso en la nube (cada 15 s).
 * - Doble variante lingüística (Español rioplatense / Español estándar) y aviso transparente para allegados.
 * - Consentimiento optativo para investigación anonimizada (Opción C, apagado por defecto en Configuración).
 */
window.PatientUI = (function () {
  'use strict';

  const SCALE_OPTIONS = {
    likert_1_4: [
      { v: 1, l: 'Nunca o casi nunca' }, { v: 2, l: 'A veces' },
      { v: 3, l: 'A menudo' }, { v: 4, l: 'Muy a menudo' }
    ],
    likert_0_3: [
      { v: 0, l: 'Nunca' }, { v: 1, l: 'Varios días / A veces' },
      { v: 2, l: 'Más de la mitad / A menudo' }, { v: 3, l: 'Casi siempre / Muy a menudo' }
    ],
    likert_0_4: [
      { v: 0, l: 'Nunca' }, { v: 1, l: 'Rara vez' }, { v: 2, l: 'A veces' },
      { v: 3, l: 'A menudo' }, { v: 4, l: 'Muy a menudo' }
    ],
    likert_1_5: [
      { v: 1, l: 'Casi nunca' }, { v: 2, l: 'A veces' }, { v: 3, l: 'La mitad' },
      { v: 4, l: 'Mayoría' }, { v: 5, l: 'Casi siempre' }
    ],
    likert_0_5: [
      { v: 0, l: 'Nunca' }, { v: 1, l: 'De vez en cuando' }, { v: 2, l: '< mitad' },
      { v: 3, l: '> mitad' }, { v: 4, l: 'Mayor parte' }, { v: 5, l: 'Todo el tiempo' }
    ],
    isi_0_4: [
      { v: 0, l: '0 · Ninguno' }, { v: 1, l: '1 · Leve' }, { v: 2, l: '2 · Moderado' },
      { v: 3, l: '3 · Grave' }, { v: 4, l: '4 · Muy grave' }
    ],
    yes_no: [{ v: 'Sí', l: 'Sí' }, { v: 'No', l: 'No' }],
    raads_0_3: [
      { v: 0, l: 'Nunca fue cierto' }, { v: 1, l: 'Solo <16 años' },
      { v: 2, l: 'Solo ahora' }, { v: 3, l: 'Ahora y de joven' }
    ],
    aq_4: [
      { v: 1, l: 'Totalmente de acuerdo' }, { v: 2, l: 'Parcialmente de acuerdo' },
      { v: 3, l: 'Parcialmente en desacuerdo' }, { v: 4, l: 'Totalmente en desacuerdo' }
    ],
    likert_1_7: [
      { v: 1, l: 'Totalm. desac.' }, { v: 2, l: 'Desac.' }, { v: 3, l: 'Algo desac.' },
      { v: 4, l: 'Neutro' }, { v: 5, l: 'Algo ac.' }, { v: 6, l: 'De acuerdo' }, { v: 7, l: 'Totalm. ac.' }
    ],
    bfis_0_9_no: [
      { v: 0, l: '0' }, { v: 1, l: '1' }, { v: 2, l: '2' }, { v: 3, l: '3' },
      { v: 4, l: '4' }, { v: 5, l: '5' }, { v: 6, l: '6' }, { v: 7, l: '7' },
      { v: 8, l: '8' }, { v: 9, l: '9' }, { v: 'NO', l: 'NO' }
    ]
  };

  const NEUTRAL_TITLES = {
    asrs_v11: 'Cuestionario breve de atención y actividad',
    baars_infancia: 'Cuestionario sobre atención y actividad en la infancia',
    baars_actual: 'Cuestionario de atención, actividad y ritmo mental',
    bdefs_lf: 'Cuestionario de organización y autorregulación cotidiana',
    bfis_lf: 'Cuestionario de impacto en la vida diaria',
    aci_cds: 'Cuestionario de concentración y alerta mental',
    wurs25: 'Cuestionario sobre experiencias en la infancia',
    baars_infancia_allegado: 'Cuestionario sobre la infancia (5 a 12 años)',
    baars_actual_allegado: 'Cuestionario sobre la actualidad (últimos 6 meses)',
    bdefs_lf_allegado: 'Cuestionario de organización y autorregulación observada',
    bfis_lf_allegado: 'Cuestionario de impacto en la vida cotidiana observado',
    gad7: 'Cuestionario de preocupación y tensión',
    phq9: 'Cuestionario de estado de ánimo y energía',
    isi: 'Cuestionario sobre el descanso nocturno',
    mdq: 'Cuestionario de variaciones de energía y ánimo',
    hcl32: 'Cuestionario sobre períodos de mayor actividad',
    bsds: 'Relato sobre cambios en el estado de ánimo',
    raads14: 'Cuestionario breve de estilo social y comunicación',
    aq50: 'Cuestionario de preferencias y estilo social',
    raads_r: 'Cuestionario extenso de experiencias sociales y sensoriales',
    cat_q: 'Cuestionario de adaptación en interacciones sociales',
    gsq: 'Cuestionario de sensibilidad sensorial cotidiana',
    msi_bpd: 'Cuestionario breve de vínculos y emociones',
    pcl5: 'Cuestionario sobre vivencias estresantes',
    audit: 'Cuestionario sobre consumo de alcohol',
    ocir: 'Cuestionario de pensamientos repetitivos y rutinas',
    spin: 'Cuestionario sobre comodidad en situaciones sociales',
    pdss_sr: 'Cuestionario sobre episodios de ansiedad aguda',
    itq: 'Cuestionario sobre experiencias difíciles y bienestar personal',
    ders_sf: 'Cuestionario sobre manejo cotidiano de las emociones',
    dast10: 'Cuestionario sobre consumo de sustancias',
    rmeq: 'Cuestionario de ritmo biológico y horarios',
    ess: 'Cuestionario de alerta y sueño diurno',
    bes: 'Cuestionario sobre hábitos y experiencias con la alimentación',
    salsex: 'Cuestionario sobre medicación y esfera sexual',
    fibser: 'Cuestionario sobre tolerabilidad del tratamiento',
    who5: 'Cuestionario breve de bienestar general'
  };

  const TIMEFRAME_META = {
    asrs_v11:                { period: 'Últimos 6 meses',              distractors: ['Últimas 2 semanas', 'Infancia (5 a 12 años)'] },
    baars_infancia:          { period: 'Infancia (5 a 12 años)',       distractors: ['Últimos 6 meses', 'Últimas 2 semanas'] },
    baars_actual:            { period: 'Últimos 6 meses',              distractors: ['Infancia (5 a 12 años)', 'Últimas 2 semanas'] },
    bdefs_lf:                { period: 'Últimos 6 meses',              distractors: ['Últimas 2 semanas', 'Infancia (5 a 12 años)'] },
    bfis_lf:                 { period: 'Últimos 6 meses',              distractors: ['Últimos 7 días', 'Infancia (5 a 12 años)'] },
    aci_cds:                 { period: 'Últimos 6 meses',              distractors: ['Últimas 2 semanas', 'Último mes'] },
    wurs25:                  { period: 'Infancia (escuela primaria)',  distractors: ['Últimos 6 meses', 'Últimas 2 semanas'] },
    baars_infancia_allegado: { period: 'Infancia (5 a 12 años)',       distractors: ['Últimos 6 meses', 'Últimas 2 semanas'] },
    baars_actual_allegado:   { period: 'Últimos 6 meses',              distractors: ['Infancia (5 a 12 años)', 'Último mes'] },
    bdefs_lf_allegado:       { period: 'Últimos 6 meses',              distractors: ['Últimas 2 semanas', 'Infancia (5 a 12 años)'] },
    bfis_lf_allegado:        { period: 'Últimos 6 meses',              distractors: ['Últimos 7 días', 'Infancia (5 a 12 años)'] },
    gad7:                    { period: 'Últimas 2 semanas',            distractors: ['Últimos 6 meses', 'Infancia (5 a 12 años)'] },
    phq9:                    { period: 'Últimas 2 semanas',            distractors: ['Últimos 6 meses', 'Últimos 12 meses'] },
    isi:                     { period: 'Últimas 2 semanas',            distractors: ['Últimos 6 meses', 'Últimos 7 días'] },
    mdq:                     { period: 'Alguna vez en tu vida',        distractors: ['Últimas 2 semanas', 'Últimos 7 días'] },
    hcl32:                   { period: 'Períodos de ánimo elevado en tu vida', distractors: ['Últimas 2 semanas', 'Últimos 7 días'] },
    bsds:                    { period: 'Alguna vez en tu vida',        distractors: ['Últimas 2 semanas', 'Último mes'] },
    raads14:                 { period: 'A lo largo de tu vida',        distractors: ['Últimas 2 semanas', 'Últimos 7 días'] },
    aq50:                    { period: 'Cómo sos habitualmente',       distractors: ['Últimas 2 semanas', 'Últimos 7 días'] },
    raads_r:                 { period: 'A lo largo de tu vida',        distractors: ['Últimas 2 semanas', 'Últimos 6 meses'] },
    cat_q:                   { period: 'Cómo te manejás habitualmente', distractors: ['Últimas 2 semanas', 'Infancia (5 a 12 años)'] },
    gsq:                     { period: 'Tu vida cotidiana actual',     distractors: ['Últimos 7 días', 'Infancia (5 a 12 años)'] },
    msi_bpd:                 { period: 'A lo largo de tu vida',        distractors: ['Últimas 2 semanas', 'Últimos 7 días'] },
    pcl5:                    { period: 'Último mes',                   distractors: ['Últimas 2 semanas', 'Últimos 6 meses'] },
    audit:                   { period: 'Último año (12 meses)',        distractors: ['Últimas 2 semanas', 'Últimos 7 días'] },
    ocir:                    { period: 'Último mes',                   distractors: ['Últimos 6 meses', 'Últimas 2 semanas'] },
    spin:                    { period: 'Última semana (7 días)',       distractors: ['Últimos 6 meses', 'Último mes'] },
    pdss_sr:                 { period: 'Última semana (7 días)',       distractors: ['Último mes', 'Últimos 6 meses'] },
    itq:                     { period: 'Último mes y forma habitual',  distractors: ['Últimas 2 semanas', 'Últimos 7 días'] },
    ders_sf:                 { period: 'Cómo te pasa habitualmente',   distractors: ['Últimas 2 semanas', 'Últimos 7 días'] },
    dast10:                  { period: 'Últimos 12 meses',             distractors: ['Últimas 2 semanas', 'Últimos 7 días'] },
    rmeq:                    { period: 'Tu reloj biológico natural',   distractors: ['Últimas 2 semanas', 'Últimos 6 meses'] },
    ess:                     { period: 'Tu vida cotidiana actual',     distractors: ['Últimos 7 días', 'Infancia (5 a 12 años)'] },
    bes:                     { period: 'Tu experiencia habitual',      distractors: ['Últimos 7 días', 'Últimos 6 meses'] },
    salsex:                  { period: 'Tratamiento farmacológico actual', distractors: ['Infancia (5 a 12 años)', 'Últimos 12 meses'] },
    fibser:                  { period: 'Últimos 7 días',               distractors: ['Últimos 6 meses', 'Últimos 12 meses'] },
    who5:                    { period: 'Últimas 2 semanas',            distractors: ['Últimos 6 meses', 'Últimos 12 meses'] }
  };

  // Normalización clínica Rioplatense -> Español estándar (tuteo neutro) cuando la variante es 'estandar'
  const RIO_TO_STD_PAIRS = [
    [/\bvos\b/gi, 'tú'], [/\bsos\b/gi, 'eres'], [/\btenés\b/gi, 'tienes'], [/\bpodés\b/gi, 'puedes'],
    [/\bsentís\b/gi, 'sientes'], [/\bquerés\b/gi, 'quieres'], [/\bhacés\b/gi, 'haces'], [/\bpensás\b/gi, 'piensas'],
    [/\bdormís\b/gi, 'duermes'], [/\bponés\b/gi, 'pones'], [/\bencontrás\b/gi, 'encuentras'], [/\bdisfrutás\b/gi, 'disfrutas'],
    [/\bpreocupás\b/gi, 'preocupas'], [/\bmanejás\b/gi, 'manejas'], [/\bconocés\b/gi, 'conoces'], [/\bnecesitás\b/gi, 'necesitas'],
    [/\bpreferís\b/gi, 'prefieres'], [/\btomás\b/gi, 'tomas'], [/\bhablás\b/gi, 'hablas'], [/\bcambiás\b/gi, 'cambias'],
    [/\bdejás\b/gi, 'dejas'], [/\busás\b/gi, 'usas'], [/\bolvidás\b/gi, 'olvidas'], [/\bperdés\b/gi, 'pierdes'],
    [/\bsabés\b/gi, 'sabes'], [/\bves\b/gi, 'ves'], [/\bvenís\b/gi, 'vienes'], [/\bsalís\b/gi, 'sales'],
    [/\brespondé\b/gi, 'responde'], [/\bfijate\b/gi, 'fíjate'], [/\btocá\b/gi, 'toca'], [/\bmarcá\b/gi, 'marca'],
    [/\btildá\b/gi, 'marca'], [/\belegí\b/gi, 'elige'], [/\bseleccioná\b/gi, 'selecciona'], [/\bindicá\b/gi, 'indica'],
    [/\bespecificá\b/gi, 'especifica'], [/\bretomá\b/gi, 'retoma'], [/\babrí\b/gi, 'abre'], [/\bvolvé\b/gi, 'vuelve'],
    [/\bcopiá\b/gi, 'copia'], [/\bcomunicate\b/gi, 'comunícate'], [/\bacudí\b/gi, 'acude'], [/\bestás\b/gi, 'estás'],
    [/\bchico\/a\b/gi, 'pequeño/a'], [/\bcelular\b/gi, 'teléfono móvil'], [/\bcomputadora\b/gi, 'ordenador']
  ];

  function preserveCaseReplace(match, replacement) {
    if (!match) return replacement;
    if (match === match.toUpperCase() && match.length > 1) return replacement.toUpperCase();
    if (match[0] === match[0].toUpperCase()) return replacement[0].toUpperCase() + replacement.slice(1);
    return replacement;
  }

  function localizeText(str) {
    const s = String(str == null ? '' : str);
    if (state.langVariant !== 'estandar') return s;
    let out = s;
    for (let i = 0; i < RIO_TO_STD_PAIRS.length; i++) {
      const [rx, rep] = RIO_TO_STD_PAIRS[i];
      out = out.replace(rx, m => preserveCaseReplace(m, rep));
    }
    return out;
  }

  let state = {
    token: '', subToken: '', assignment: null, scales: [], flatBlocks: [], activeBlockKey: '',
    activeScaleIdx: 0,
    draft: { respuestas: {}, comentarios: {}, metadatos: {} }, missingWarnBlocks: {},
    syncStatus: 'Listo', isSaving: false, isSubmitting: false, crisisMsg: '',
    showWelcome: false, checkOptionsCache: {}, scrollListenerAttached: false,
    langVariant: 'rioplatense',
    patientConfig: { languageVariant: 'rioplatense', researchConsentEnabled: false, researchConsentScope: 'patient' },
    dirtyRemote: false, lifecycleAttached: false,
    autoSaveTimer: null
  };

  const FONT_SCALES = { '-1': 0.9, '0': 1, '1': 1.12, '2': 1.24 };

  function applyPatientFontScale() {
    const step = window.AppAPI.getPatientFontStep();
    const scale = FONT_SCALES[String(step)] || 1;
    document.documentElement.style.setProperty('--pt-scale', String(scale));
    document.querySelectorAll('[data-pt-font]').forEach(btn => {
      const dir = btn.getAttribute('data-pt-font');
      btn.disabled = (dir === 'dec' && step <= -1) || (dir === 'inc' && step >= 2);
    });
  }

  function renderFontControlsHtml() {
    const step = window.AppAPI.getPatientFontStep();
    return `<div class="pt-font-controls" role="group" aria-label="Tamaño de letra">
      <button type="button" class="btn btn-sm pt-font-btn" data-pt-font="dec" title="Achicar letra" ${step <= -1 ? 'disabled' : ''}>A−</button>
      <button type="button" class="btn btn-sm pt-font-btn" data-pt-font="inc" title="Agrandar letra" ${step >= 2 ? 'disabled' : ''}>A+</button>
    </div>`;
  }

  function bindFontControls() {
    applyPatientFontScale();
    document.querySelectorAll('[data-pt-font]').forEach(btn => {
      if (btn.dataset.fontBound) return;
      btn.dataset.fontBound = '1';
      btn.addEventListener('click', () => {
        const cur = window.AppAPI.getPatientFontStep();
        const delta = btn.getAttribute('data-pt-font') === 'inc' ? 1 : -1;
        window.AppAPI.setPatientFontStep(cur + delta);
        applyPatientFontScale();
      });
    });
  }

  const esc = s => window.AppRegistry.esc(s);
  const showToast = msg => window.AppRegistry.showToast(localizeText(msg));
  function getNeutralTitle(sc) {
    if (!sc) return '';
    return localizeText(NEUTRAL_TITLES[sc.scale_id] || String(sc.titulo || '').replace(/\(.*apagada.*\)/i, '').trim());
  }
  function getTimeframe(sc) {
    if (!sc) return { period: 'Según las indicaciones', distractors: ['Últimas 2 semanas', 'Últimos 6 meses'] };
    const raw = TIMEFRAME_META[sc.scale_id] || { period: 'Según las indicaciones', distractors: ['Últimas 2 semanas', 'Últimos 6 meses'] };
    return { period: localizeText(raw.period), distractors: raw.distractors.map(localizeText) };
  }
  function getEffectiveInstructions(sc) {
    if (!sc) return '';
    const tf = getTimeframe(sc);
    const raw = String(sc.instrucciones || '').trim();
    if (!raw) return localizeText(`Respondé pensando en: ${tf.period}.`);
    let out = raw;
    if (sc.scale_id === 'audit' && out.toLowerCase().indexOf('año') === -1 && out.toLowerCase().indexOf('12 mes') === -1) {
      out = `Durante el último año (12 meses): ${out}`;
    }
    if (sc.scale_id === 'msi_bpd' && out.toLowerCase().indexOf('vida') === -1) {
      out = `Pensando en tu experiencia a lo largo de tu vida: ${out}`;
    }
    return sc.applied_variant ? out : localizeText(out);
  }
  function getPersonalLink() {
    const base = window.location.origin + window.location.pathname;
    const params = [`t=${encodeURIComponent(state.token)}`];
    if (state.assignment && state.assignment.rol === 'Allegado' && state.subToken && state.subToken !== state.token) {
      params.push(`s=${encodeURIComponent(state.subToken)}`);
    }
    return `${base}?${params.join('&')}`;
  }
  function updateBrowserUrl() {
    try {
      if (state.assignment && state.assignment.rol === 'Allegado' && state.subToken && state.subToken !== state.token) {
        window.history.replaceState({}, '', `${window.location.pathname}?t=${encodeURIComponent(state.token)}&s=${encodeURIComponent(state.subToken)}`);
      }
    } catch (e) {}
  }
  function getScaleLegend(sc) {
    if (!sc) return '';
    const rawLeg = sc.legend_text || sc.escala_referencia || ''; return sc.applied_variant ? rawLeg : localizeText(rawLeg);
  }
  function getScaleOptions(sc) {
    if (Array.isArray(sc.option_labels) && sc.option_labels.length) {
      const startVal = (sc.scale_type && sc.scale_type.indexOf('likert_1_') === 0) ? 1 : 0;
      return sc.option_labels.map((l, idx) => ({ v: idx + startVal, l: sc.applied_variant ? l : localizeText(l) }));
    }
    if (Array.isArray(sc.options) && sc.options.length) {
      return sc.options.map(o => ({ v: o.v, l: localizeText(o.d || o.l || String(o.v)) }));
    }
    if (sc.scale_id === 'aci_cds') return [{ v: 0, l: 'Para nada' }, { v: 1, l: 'A veces' }, { v: 2, l: 'A menudo' }, { v: 3, l: 'Muy a menudo' }];
    if (sc.scale_id === 'phq9' || sc.scale_id === 'gad7') return [{ v: 0, l: 'Ningún día' }, { v: 1, l: 'Varios días' }, { v: 2, l: 'Más de la mitad de los días' }, { v: 3, l: 'Casi todos los días' }];
    return SCALE_OPTIONS[sc.scale_type] || SCALE_OPTIONS.likert_1_4;
  }
  function isHighScore(sc, val) {
    if (val === undefined || val === null || val === '' || val === 'NO') return false;
    if (sc.scale_type === 'bsds_narrative') return Number(val) === 1;
    if (sc.scale_type === 'yes_no') return /^s[ií]$/i.test(String(val).trim());
    const n = Number(val); if (Number.isNaN(n)) return false;
    if (sc.scale_type === 'likert_1_4') return n >= 3;
    if (sc.scale_type === 'bfis_0_9_no') return n >= 5;
    if (sc.scale_type === 'likert_0_3') return n >= 2;
    if (sc.scale_type === 'likert_0_4' || sc.scale_type === 'isi_0_4' || sc.scale_type === 'custom_options') return n >= 3;
    if (sc.scale_type === 'raads_0_3') return n >= 2;
    if (sc.scale_type === 'likert_1_7') return n >= 6;
    if (sc.scale_type === 'likert_1_5') return n >= 4;
    if (sc.scale_type === 'likert_0_5') return n >= 4;
    if (sc.scale_type === 'aq_4') return n === 1 || n === 4;
    return false;
  }
  function ensureScaleResp(scaleId) {
    if (!state.draft.respuestas[scaleId]) state.draft.respuestas[scaleId] = {};
    return state.draft.respuestas[scaleId];
  }
  function stampItem(scaleId, itemId) {
    if (!state.draft.metadatos) state.draft.metadatos = {};
    if (!state.draft.metadatos.item_ts || typeof state.draft.metadatos.item_ts !== 'object') state.draft.metadatos.item_ts = {};
    state.draft.metadatos.item_ts[scaleId + '.' + itemId] = Date.now();
    state.dirtyRemote = true;
  }
  function attachLifecycleSave() {
    if (state.lifecycleAttached) return;
    state.lifecycleAttached = true;
    const flushNow = () => {
      if (state.dirtyRemote && !state.isSubmitting && state.token) {
        saveDraft(true, true, { keepalive: true, timeoutMs: 8000 });
      }
    };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('online', () => { if (state.dirtyRemote && !state.isSubmitting && state.token) saveDraft(true, true); });
  }
  function ensureVerifiedMap() {
    if (!state.draft.metadatos) state.draft.metadatos = {};
    if (!state.draft.metadatos.verified_scales || typeof state.draft.metadatos.verified_scales !== 'object') {
      state.draft.metadatos.verified_scales = {};
    }
    return state.draft.metadatos.verified_scales;
  }
  function needsPeriodVerification(scaleIdx) {
    if (scaleIdx < 0 || scaleIdx >= state.scales.length) return false;
    const sc = state.scales[scaleIdx];
    const verified = ensureVerifiedMap();
    if (verified[sc.scale_id]) return false;
    const r = state.draft.respuestas[sc.scale_id] || {};
    if (Object.keys(r).some(k => r[k] !== '' && r[k] !== null && r[k] !== undefined)) {
      verified[sc.scale_id] = true; return false;
    }
    if (scaleIdx > 0) {
      const prevSc = state.scales[scaleIdx - 1];
      if (getTimeframe(prevSc).period === getTimeframe(sc).period && verified[prevSc.scale_id]) {
        verified[sc.scale_id] = true; return false;
      }
    }
    return true;
  }
  function getShuffledPeriodOptions(sc) {
    if (state.checkOptionsCache[sc.scale_id]) return state.checkOptionsCache[sc.scale_id];
    const tf = getTimeframe(sc);
    const arr = [{ label: tf.period, correct: true }, ...tf.distractors.slice(0, 2).map(d => ({ label: d, correct: false }))];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    state.checkOptionsCache[sc.scale_id] = arr;
    return arr;
  }
  function countBlockProgress(scale, block) {
    const r = state.draft.respuestas[scale.scale_id] || {};
    if (scale.scale_type === 'bsds_narrative') {
      const checked = block.items.filter(it => Number(r[it.id]) === 1).length;
      return { answered: checked, total: block.items.length, missingIds: [], isChecklist: true };
    }
    let answered = 0; const missingIds = [];
    block.items.forEach(it => {
      const v = r[it.id];
      if (v !== undefined && v !== null && String(v).trim() !== '') answered++;
      else missingIds.push(it.id);
    });
    return { answered, total: block.items.length, missingIds, isChecklist: false };
  }
  function countScaleProgress(scale) {
    let answered = 0, total = 0;
    (scale.blocks || []).forEach(b => {
      const p = countBlockProgress(scale, b);
      if (p.isChecklist) {
        total += 1;
        const r = state.draft.respuestas[scale.scale_id] || {};
        if (r.ajuste_global) answered += 1;
      } else { answered += p.answered; total += p.total; }
    });
    return { answered, total };
  }
  function computeTotalProgress() {
    let answered = 0, total = 0;
    state.flatBlocks.forEach(fb => {
      if (fb.scale.scale_type === 'bsds_narrative') {
        total += 1;
        const r = state.draft.respuestas[fb.scale.scale_id] || {};
        if (r.ajuste_global) answered += 1;
      } else {
        const p = countBlockProgress(fb.scale, fb.block);
        answered += p.answered; total += p.total;
      }
    });
    return { answered, total, pct: total ? Math.round((answered / total) * 100) : 0 };
  }
  function findFirstMissingGlobal() {
    for (let i = 0; i < state.flatBlocks.length; i++) {
      const fb = state.flatBlocks[i];
      if (fb.scale.scale_type === 'bsds_narrative') {
        const r = state.draft.respuestas[fb.scale.scale_id] || {};
        if (!r.ajuste_global) return { fb, itemId: fb.block.items[0] ? fb.block.items[0].id : '' };
        continue;
      }
      const p = countBlockProgress(fb.scale, fb.block);
      if (p.missingIds.length) return { fb, itemId: p.missingIds[0] };
    }
    return null;
  }
  function estimateMinutes() {
    let totalItems = 0;
    state.scales.forEach(sc => (sc.blocks || []).forEach(b => { totalItems += (b.items || []).length; }));
    const min = Math.max(2, Math.round(totalItems / 7));
    const max = Math.max(min + 2, Math.round(totalItems / 4.5));
    return `${min} a ${max} minutos`;
  }
  function hasRiskFlagInDraft(draftObj) {
    const r = (draftObj && draftObj.respuestas) || {};
    if (r.phq9 && Number(r.phq9.i9) >= 1) return true;
    if (r.msi_bpd && /^s[ií]$/i.test(String(r.msi_bpd.i2 || '').trim())) return true;
    if (r.bsds && (Number(r.bsds.i6) === 1 || r.bsds.i6 === true)) return true;
    return false;
  }
  function buildFlatBlocks() {
    const flat = [];
    state.scales.forEach((sc, si) => {
      const blks = sc.blocks || [];
      blks.forEach((b, bi) => {
        flat.push({ key: sc.scale_id + '__' + b.id, scaleIdx: si, blockIdx: bi, scale: sc, block: b, isFirstOfScale: bi === 0, isLastOfScale: bi === blks.length - 1 });
      });
    });
    state.flatBlocks = flat;
    const firstPending = flat.find(fb => {
      if (fb.scale.scale_type === 'bsds_narrative') return !(state.draft.respuestas[fb.scale.scale_id] && state.draft.respuestas[fb.scale.scale_id].ajuste_global);
      return countBlockProgress(fb.scale, fb.block).missingIds.length > 0;
    });
    const targetFb = firstPending || flat[0] || null;
    state.activeBlockKey = targetFb ? targetFb.key : '';
    state.activeScaleIdx = targetFb ? targetFb.scaleIdx : 0;
  }
  function getActiveScale() {
    return state.scales[state.activeScaleIdx] || state.scales[0] || null;
  }
  function selectScaleIdx(si) {
    const clamped = Math.max(0, Math.min(state.scales.length - 1, si));
    state.activeScaleIdx = clamped;
    const sBlocks = state.flatBlocks.filter(fb => fb.scaleIdx === clamped);
    const firstPending = sBlocks.find(fb => {
      if (fb.scale.scale_type === 'bsds_narrative') return !(state.draft.respuestas[fb.scale.scale_id] && state.draft.respuestas[fb.scale.scale_id].ajuste_global);
      return countBlockProgress(fb.scale, fb.block).missingIds.length > 0;
    });
    state.activeBlockKey = (firstPending || sBlocks[0] || {}).key || '';
    renderForm();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function attachStickyCompactScroll() {
    if (state.scrollListenerAttached) return;
    state.scrollListenerAttached = true;
    window.addEventListener('scroll', () => {
      const box = document.getElementById('patient-sticky-legend');
      const hdr = document.querySelector('.scale-header-card');
      if (!box) return;
      if (hdr) {
        const rect = hdr.getBoundingClientRect();
        box.classList.toggle('is-hidden-top', rect.bottom > 70);
      } else {
        box.classList.toggle('is-hidden-top', window.scrollY < 160);
      }
    }, { passive: true });
  }
  function updateFooterUI() {
    const prog = computeTotalProgress();
    const txt = document.getElementById('pt-progress-text'), fill = document.getElementById('pt-progress-fill'), syncEl = document.getElementById('pt-sync-label');
    if (txt) txt.textContent = `${prog.answered} de ${prog.total} (${prog.pct}%)`;
    if (fill) fill.style.width = prog.pct + '%';
    if (syncEl) syncEl.textContent = state.syncStatus;
    if (state.assignment && state.assignment.rol === 'Allegado' && state.subToken) {
      window.AppAPI.saveLocalInformantSession(state.token, {
        sub_token: state.subToken, vinculo: state.assignment.vinculo || 'Allegado',
        pct: prog.pct, status: 'Borrador', updatedAt: new Date().toISOString()
      });
    }
  }
  function scheduleRemoteAutoSave() {
    if (state.autoSaveTimer) clearTimeout(state.autoSaveTimer);
    state.autoSaveTimer = setTimeout(() => {
      state.autoSaveTimer = null;
      if (!state.isSubmitting) saveDraft(true, true);
    }, 15000);
  }
  async function saveDraft(remote, silent, opts) {
    if (remote && state.isSaving) return null;
    if (remote && state.autoSaveTimer) { clearTimeout(state.autoSaveTimer); state.autoSaveTimer = null; }
    if (remote) {
      state.isSaving = true;
      if (!silent) { state.syncStatus = 'Guardando...'; updateFooterUI(); }
    }
    try {
      if (!state.draft.metadatos) state.draft.metadatos = {};
      state.draft.metadatos.language_variant = state.langVariant;
      const payload = { ...state.draft, vinculo: state.assignment ? state.assignment.vinculo : '', etapa_conocimiento: state.assignment ? state.assignment.etapa_conocimiento : 'ambas' };
      const res = await window.AppAPI.patientSaveDraft(state.token, state.subToken, payload, !remote, opts);
      if (remote) {
        state.dirtyRemote = false;
        const hhmm = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
        state.syncStatus = `Guardado en la nube (${hhmm})`;
      } else {
        state.syncStatus = 'Guardado en este dispositivo';
      }
      return res || { ok: true };
    } catch (err) {
      state.syncStatus = 'Guardado local (sin señal)';
      if (remote && !silent) showToast('Sin conexión: tu avance quedó guardado en este dispositivo.');
      return null;
    } finally {
      if (remote) state.isSaving = false;
      updateFooterUI();
    }
  }

  function shouldShowResearchConsent() {
    if (!state.patientConfig || !state.patientConfig.researchConsentEnabled) return false;
    const isInformant = state.assignment && state.assignment.rol === 'Allegado';
    return state.patientConfig.researchConsentScope === 'all' ? true : !isInformant;
  }

  function renderPatientWelcome() {
    const app = document.getElementById('app');
    const prog = computeTotalProgress(), isResume = prog.answered > 0;
    app.innerHTML = `
      <header class="topbar"><div class="topbar-inner">
        <div style="display:flex;align-items:center;gap:9px;">
          <img src="icon-192.png" alt="" style="width:28px;height:28px;border-radius:7px;flex-shrink:0;">
          <div>
            <h1 class="brand-title">${esc(window.APP_CONFIG.APP_SHORT_NAME)}</h1>
            <p class="brand-sub">${esc(window.APP_CONFIG.CLINICIAN_NAME)}</p>
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">${renderFontControlsHtml()}<span class="badge badge-primary">Cuestionario personal</span></div>
      </div></header>
      <main class="container">
        <div class="welcome-role-banner role-patient"><strong>Cuestionario personal</strong> · ${esc(localizeText('Destinado únicamente a vos'))}</div>
        <div class="card">
          <h2 class="card-title" style="font-size:1.2rem;">${esc(localizeText(isResume ? 'Retomá tu evaluación donde la dejaste' : 'Antes de empezar'))}</h2>
          <p class="card-desc" style="margin-top:6px;">Son <strong>${state.scales.length} cuestionario(s)</strong> (tiempo aproximado: <strong>${esc(estimateMinutes())}</strong> en total). Se muestran de a uno para mayor comodidad y no hace falta completarlo todo de una sola vez.</p>
          <div class="welcome-grid" style="margin-top:16px;">
            <div class="welcome-item"><strong>1. Privacidad</strong><p class="small muted">Tus respuestas llegan únicamente al profesional tratante.</p></div>
            <div class="welcome-item"><strong>2. Guardado automático</strong><p class="small muted">${esc(localizeText('Tu avance se guarda automáticamente. Podés tocar «Guardar y salir» en cualquier momento y seguir después desde este mismo enlace (celular o computadora).'))}</p></div>
            <div class="welcome-item"><strong>3. Atención al período de tiempo</strong><p class="small muted">${esc(localizeText('Cada cuestionario pregunta sobre un plazo distinto (por ejemplo, últimas 2 semanas, últimos 6 meses o infancia). Fijate en el recuadro destacado antes de responder.'))}</p></div>
            <div class="welcome-item"><strong>4. Comentarios opcionales</strong><p class="small muted">${esc(localizeText('Debajo de cada pregunta tenés un espacio opcional para anotar ejemplos concretos de lo que te ocurre en la vida cotidiana. No es obligatorio completarlo, pero agregar ejemplos en los puntos que consideres relevantes ayuda mucho a aprovechar mejor la entrevista clínica.'))}</p></div>
          </div>
          <div class="alert-banner alert-info" style="margin-top:14px;font-size:0.84rem;"><strong>Importante:</strong> este cuestionario no se revisa en tiempo real ni reemplaza una atención de guardia o urgencia.</div>
          <div style="margin-top:18px;"><button type="button" class="btn btn-primary" id="pw-start-btn" style="width:100%;min-height:44px;">${isResume ? `Continuar mi cuestionario (${prog.pct}%) →` : 'Comenzar cuestionario →'}</button></div>
        </div>
      </main>`;
    bindFontControls();
    document.getElementById('pw-start-btn').addEventListener('click', () => {
      if (!state.draft.metadatos) state.draft.metadatos = {};
      state.draft.metadatos.welcome_done = true; state.showWelcome = false;
      saveDraft(false); renderForm(); window.scrollTo({ top: 0 });
    });
  }

  function renderInformantOnboarding(asig) {
    const app = document.getElementById('app');
    const localSessions = window.AppAPI.getLocalInformantSessions(state.token).filter(s => s.status !== 'Enviado');
    const showStageChoice = asig.has_infancia && asig.has_actual;
    app.innerHTML = `
      <header class="topbar"><div class="topbar-inner">
        <div style="display:flex;align-items:center;gap:9px;">
          <img src="icon-192.png" alt="" style="width:28px;height:28px;border-radius:7px;flex-shrink:0;">
          <div>
            <h1 class="brand-title">${esc(window.APP_CONFIG.APP_SHORT_NAME)}</h1>
            <p class="brand-sub">${esc(window.APP_CONFIG.CLINICIAN_NAME)}</p>
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">${renderFontControlsHtml()}<span class="badge badge-accent">Allegado</span></div>
      </div></header>
      <main class="container">
        <div class="welcome-role-banner role-informant"><strong>Cuestionario para familiar / allegado</strong> · ${esc(localizeText('Si sos el paciente, no respondas este enlace'))}</div>
        ${localSessions.length ? `
          <div class="card" style="border-left:4px solid var(--accent);">
            <h2 class="card-title">${esc(localizeText('Tenés un cuestionario en curso en este dispositivo'))}</h2>
            <p class="card-desc">${esc(localizeText('Podés retomarlo donde lo dejaste, o iniciar uno nuevo si sos otra persona.'))}</p>
            <div style="display:grid;gap:8px;margin-top:12px;">
              ${localSessions.map(s => `<button type="button" class="btn btn-primary" data-resume-sub="${esc(s.sub_token)}">Continuar mi cuestionario (${esc(s.vinculo)} · ${s.pct || 0}%)</button>`).join('')}
            </div>
          </div>` : ''}
        <div class="card">
          <h2 class="card-title">${localSessions.length ? 'Completar como otra persona' : 'Antes de comenzar'}</h2>
          <p class="card-desc">Tus respuestas llegan directamente al profesional tratante (otros allegados no pueden verlas). Como forman parte de la evaluación clínica, el profesional podrá comentarlas o contrastarlas con el paciente en consulta e integrarlas en informes clínicos cuando resulte pertinente.</p>
          <div class="alert-banner alert-info" style="font-size:0.83rem;margin-top:12px;">${esc(localizeText('Si necesitás guardar y continuar luego, retomá desde este mismo dispositivo o tocá «Copiar mi link» arriba para abrir tu sesión personal en otro equipo.'))}</div>
          <div class="field" style="margin-top:14px;">
            <label>Tu relación o vínculo con la persona evaluada *</label>
            <select id="onb-rel-sel" class="select">
              <option value="">${esc(localizeText('Seleccioná tu vínculo...'))}</option>
              <option value="Pareja">Pareja / Conviviente</option>
              <option value="Madre">Madre</option>
              <option value="Padre">Padre</option>
              <option value="Hermano/a">Hermano/a</option>
              <option value="Hijo/a">Hijo/a</option>
              <option value="Compañero/a de trabajo / Estudio">Compañero/a de trabajo / Estudio</option>
              <option value="Amigo/a">Amigo/a cercano/a</option>
              <option value="Otro">Otro (especificar)</option>
            </select>
          </div>
          <div class="field hidden" id="onb-rel-other-wrap"><label>${esc(localizeText('Especificá el vínculo *'))}</label><input type="text" id="onb-rel-other" class="input" placeholder="Ej.: Tía, Primo, Jefe/a, Vecino/a..."></div>
          ${showStageChoice ? `
            <div class="field" style="margin-top:12px;">
              <label>${esc(localizeText('¿En qué etapa de su vida conocés a la persona? *'))}</label>
              <p class="small muted" style="margin:0 0 8px;">${esc(localizeText('Esto permite mostrarte solo las preguntas que realmente podés responder.'))}</p>
              <div style="display:grid;gap:8px;">
                <label class="checkbox-pill" style="justify-content:flex-start;"><input type="radio" name="onb-etapa" value="ambas" checked><span><strong>Infancia y actualidad</strong> (${esc(localizeText('la conozco desde chico/a y en la actualidad'))})</span></label>
                <label class="checkbox-pill" style="justify-content:flex-start;"><input type="radio" name="onb-etapa" value="actual"><span><strong>Solo actualidad (adultez)</strong> — oculta las preguntas de infancia</span></label>
                <label class="checkbox-pill" style="justify-content:flex-start;"><input type="radio" name="onb-etapa" value="infancia"><span><strong>Solo infancia (5 a 12 años)</strong> — muestra únicamente infancia</span></label>
              </div>
            </div>` : ''}
          <p class="small muted" style="margin-top:10px;">Las respuestas no se revisan en tiempo real ni reemplazan una atención de guardia.</p>
          <p id="onb-err" class="small" style="color:var(--alert-text);"></p>
          <div style="margin-top:16px;"><button type="button" class="btn btn-primary" id="onb-start-btn" style="width:100%;min-height:44px;">Comenzar cuestionario →</button></div>
        </div>
      </main>`;

    bindFontControls();
    document.querySelectorAll('[data-resume-sub]').forEach(btn => btn.addEventListener('click', () => init(state.token, btn.getAttribute('data-resume-sub'))));
    const relSel = document.getElementById('onb-rel-sel'), otherWrap = document.getElementById('onb-rel-other-wrap');
    relSel.addEventListener('change', () => { otherWrap.classList.toggle('hidden', relSel.value !== 'Otro'); });
    document.getElementById('onb-start-btn').addEventListener('click', async (ev) => {
      const errEl = document.getElementById('onb-err'); errEl.textContent = '';
      let vinc = relSel.value;
      if (vinc === 'Otro') vinc = document.getElementById('onb-rel-other').value.trim();
      if (!vinc) { errEl.textContent = localizeText('Indicá tu relación con la persona evaluada para continuar.'); return; }
      const etapaEl = document.querySelector('input[name="onb-etapa"]:checked');
      const etapa = etapaEl ? etapaEl.value : 'ambas';
      ev.target.disabled = true; ev.target.textContent = 'Preparando tus cuestionarios...';
      try {
        const res = await window.AppAPI.informantStart(state.token, vinc, etapa);
        state.subToken = res.sub_token; state.assignment = res.assignment; state.scales = res.scales || [];
        if (res.patient_config) state.patientConfig = { ...state.patientConfig, ...res.patient_config };
        state.crisisMsg = res.crisis_msg || state.crisisMsg || window.AppAPI.DEFAULT_CRISIS_MSG;
        state.draft = res.draft || { respuestas: {}, comentarios: {}, metadatos: {} };
        updateBrowserUrl();
        window.AppAPI.saveLocalInformantSession(state.token, { sub_token: state.subToken, vinculo: state.assignment.vinculo, pct: 0, status: 'Borrador', updatedAt: new Date().toISOString() });
        buildFlatBlocks(); renderForm(); window.scrollTo({ top: 0 });
      } catch (e) {
        errEl.textContent = e.message || 'No se pudo iniciar el cuestionario.';
        ev.target.disabled = false; ev.target.textContent = 'Comenzar cuestionario →';
      }
    });
  }

  function renderExtraFields(sc) {
    const extras = sc.extra_fields || []; if (!extras.length) return '';
    const r = state.draft.respuestas[sc.scale_id] || {};
    return `
      <div class="card-subtle" style="margin-top:14px;margin-bottom:4px;">
        <div class="small" style="font-weight:700;color:var(--primary);margin-bottom:8px;">Preguntas de cierre de esta sección</div>
        ${extras.map(ef => {
          const cur = r[ef.id];
          if (ef.type === 'checkboxes') {
            const arr = Array.isArray(cur) ? cur : (cur ? [cur] : []);
            return `<div class="field" style="margin-bottom:10px;"><label>${esc(sc.applied_variant ? ef.label : localizeText(ef.label))}</label><div class="checkbox-group">${(ef.options || []).map(opt => `<label class="checkbox-pill"><input type="checkbox" data-extra-cb="${esc(sc.scale_id)}" data-field="${esc(ef.id)}" value="${esc(opt)}" ${arr.indexOf(opt) !== -1 ? 'checked' : ''}><span>${esc(sc.applied_variant ? opt : localizeText(opt))}</span></label>`).join('')}</div></div>`;
          }
          if (ef.type === 'age_input') {
            const isUnk = String(cur || '') === 'No sé';
            return `<div class="field" style="margin-bottom:10px;"><label>${esc(sc.applied_variant ? ef.label : localizeText(ef.label))}</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;"><input type="number" min="2" max="90" class="input" style="max-width:130px;" data-extra-age="${esc(sc.scale_id)}" data-field="${esc(ef.id)}" value="${isUnk ? '' : esc(cur || '')}" ${isUnk ? 'disabled' : ''} placeholder="${esc(ef.placeholder || 'Ej.: 8')}">${ef.allow_unknown ? `<label class="checkbox-pill"><input type="checkbox" data-extra-age-unk="${esc(sc.scale_id)}" data-field="${esc(ef.id)}" ${isUnk ? 'checked' : ''}><span>No sé</span></label>` : ''}</div></div>`;
          }
          return `<div class="field" style="margin-bottom:10px;"><label>${esc(sc.applied_variant ? ef.label : localizeText(ef.label))}</label><select class="select" data-extra-sel="${esc(sc.scale_id)}" data-field="${esc(ef.id)}"><option value="">${esc(localizeText('Seleccioná una opción...'))}</option>${(ef.options || []).map(o => `<option value="${esc(o)}" ${cur === o ? 'selected' : ''}>${esc(sc.applied_variant ? o : localizeText(o))}</option>`).join('')}</select></div>`;
        }).join('')}
      </div>`;
  }

  function renderLockedScreen(enviadoEn, rol, customMsg, showCrisis) {
    const fecha = enviadoEn ? window.AppScoring.formatDateAR(enviadoEn) : '';
    const crisisText = localizeText(state.crisisMsg || window.AppAPI.DEFAULT_CRISIS_MSG);
    document.getElementById('app').innerHTML = `
      <header class="topbar"><div class="topbar-inner">
        <div style="display:flex;align-items:center;gap:9px;">
          <img src="icon-192.png" alt="" style="width:28px;height:28px;border-radius:7px;flex-shrink:0;">
          <div>
            <h1 class="brand-title">${esc(window.APP_CONFIG.APP_SHORT_NAME)}</h1>
            <p class="brand-sub">${rol === 'Allegado' ? 'Cuestionario para familiar / allegado' : 'Cuestionario personal'}</p>
          </div>
        </div>
        ${renderFontControlsHtml()}
      </div></header>
      <main class="container">
        <div class="card" style="text-align:center;padding:30px 22px;">
          <span class="badge badge-ok" style="margin-bottom:12px;">${customMsg ? 'Invitación cerrada' : 'Cuestionario enviado'}</span>
          <h2 class="card-title" style="font-size:1.25rem;">${customMsg ? 'Enlace finalizado' : 'Muchas gracias por completar las escalas'}</h2>
          <p class="card-desc" style="max-width:520px;margin:10px auto 0;">${esc(customMsg || `Tus respuestas fueron recibidas${fecha ? ' el ' + fecha : ''} y quedaron guardadas en modo de solo lectura para revisión del profesional.`)}</p>
        </div>
        ${showCrisis ? `<div class="crisis-box"><h3 class="crisis-title">Recursos de acompañamiento y guardia</h3><p class="crisis-text">${esc(crisisText)}</p></div>` : ''}
      </main>`;
    bindFontControls();
  }

  function renderErrorScreen(msg) {
    document.getElementById('app').innerHTML = `<main class="container"><div class="card"><h2 class="card-title">No se pudo abrir el cuestionario</h2><p class="card-desc">${esc(msg)}</p></div></main>`;
  }

  function renderMicroCheckCard(sc) {
    const tf = getTimeframe(sc), opts = getShuffledPeriodOptions(sc);
    return `
      <div class="microcheck-box" data-microcheck="${esc(sc.scale_id)}">
        <div class="microcheck-kicker">Antes de responder esta sección</div>
        <div class="timeframe-badge timeframe-badge-lg">PERÍODO A EVALUAR: ${esc(tf.period.toUpperCase())}</div>
        <p class="small" style="margin:8px 0 12px;line-height:1.45;">${esc(getEffectiveInstructions(sc))}</p>
        <p class="microcheck-prompt">${esc(localizeText('Para abrir las preguntas, tocá el período correcto:'))}</p>
        <div class="microcheck-options">
          ${opts.map(o => `<button type="button" class="microcheck-opt" data-mc-scale="${esc(sc.scale_id)}" data-mc-correct="${o.correct ? '1' : '0'}">${esc(o.label)}</button>`).join('')}
        </div>
        <p class="microcheck-feedback small" id="mc-fb-${esc(sc.scale_id)}"></p>
      </div>`;
  }

  function openScaleListModal() {
    const _mWrap = window.AppRegistry.createModal({}); const modal = _mWrap.el;
    modal.innerHTML = `
      <div class="modal-card modal-card-sticky-foot" style="max-width:560px;">
        <div class="modal-sticky-head">
          <div class="card-header" style="margin-bottom:0;">
            <div>
              <h3 class="card-title">Lista de cuestionarios (${state.scales.length})</h3>
              <p class="card-desc">${esc(localizeText('Tocá cualquiera para ir directamente a esa sección.'))}</p>
            </div>
            <button type="button" class="btn btn-sm btn-ghost" id="ptl-x">✕</button>
          </div>
        </div>
        <div class="modal-scroll-body">
          <div class="pt-list-drawer">
            ${state.scales.map((sc, idx) => {
              const p = countScaleProgress(sc);
              const done = p.total > 0 && p.answered >= p.total;
              const isCur = idx === state.activeScaleIdx;
              const statusTxt = done ? 'Completo ✓' : (isCur ? 'En curso' : (p.answered > 0 ? 'Iniciado' : 'Pendiente'));
              const statusCls = done ? 'badge-ok' : (isCur ? 'badge-primary' : (p.answered > 0 ? 'badge-warn' : ''));
              return `<button type="button" class="pt-list-item ${isCur ? 'is-current' : ''}" data-pick-scale-idx="${idx}">
                <div class="pt-list-item-left">
                  <span class="pt-list-num">${idx + 1}</span>
                  <div>
                    <div class="pt-list-title">${esc(getNeutralTitle(sc))}</div>
                    <div class="small muted">${esc(getTimeframe(sc).period)} · ${p.answered}/${p.total}</div>
                  </div>
                </div>
                <span class="badge ${statusCls}">${statusTxt}</span>
              </button>`;
            }).join('')}
          </div>
        </div>
        <div class="modal-sticky-foot">
          <button type="button" class="btn btn-primary" id="ptl-close">Cerrar</button>
        </div>
      </div>`;
    const close = () => _mWrap.close();
    modal.querySelector('#ptl-x').addEventListener('click', close);
    modal.querySelector('#ptl-close').addEventListener('click', close);
    modal.querySelectorAll('[data-pick-scale-idx]').forEach(btn => btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-pick-scale-idx'));
      close();
      selectScaleIdx(idx);
    }));
  }

  function renderForm() {
    const isInformant = state.assignment.rol === 'Allegado';
    const si = state.activeScaleIdx;
    const sc = getActiveScale();
    if (!sc) return;

    const totalScales = state.scales.length;
    const isLastScale = si === totalScales - 1;
    const isBsds = sc.scale_type === 'bsds_narrative';
    const opts = isBsds ? [] : getScaleOptions(sc);
    const optClass = sc.scale_type === 'bfis_0_9_no' ? 'opt-bfis' : (sc.scale_type === 'yes_no' ? 'opt-2' : (sc.scale_type === 'likert_1_7' ? 'opt-7' : (sc.scale_type === 'likert_0_5' ? 'opt-6' : (sc.scale_type === 'custom_options' ? 'opt-custom' : ((sc.scale_type === 'isi_0_4' || sc.scale_type === 'likert_0_4' || sc.scale_type === 'likert_1_5') ? 'opt-5' : '')))));
    const scaleBlocks = state.flatBlocks.filter(fb => fb.scaleIdx === si);
    const tf = getTimeframe(sc), scProg = countScaleProgress(sc), lockedByCheck = needsPeriodVerification(si);
    const scaleResp = state.draft.respuestas[sc.scale_id] || {};

    // Ensure at least one block of the active scale is open
    if (!scaleBlocks.some(fb => fb.key === state.activeBlockKey) && scaleBlocks.length) {
      state.activeBlockKey = scaleBlocks[0].key;
    }

    const blocksHtml = scaleBlocks.map(fb => {
      const b = fb.block, prog = countBlockProgress(sc, b), isComplete = !prog.isChecklist && prog.missingIds.length === 0;
      const isOpen = fb.key === state.activeBlockKey, warnMissing = state.missingWarnBlocks[fb.key] || [];
      const isVeryLast = state.flatBlocks.findIndex(x => x.key === fb.key) === state.flatBlocks.length - 1;
      const nextBtnText = isVeryLast
        ? 'Revisar y enviar →'
        : (fb.isLastOfScale ? 'Siguiente cuestionario →' : 'Guardar y continuar →');

      return `
        <div class="block-card ${isComplete ? 'is-complete' : ''} ${isOpen ? '' : 'is-collapsed'}" data-block-card="${esc(fb.key)}" data-scale-id="${esc(sc.scale_id)}">
          ${scaleBlocks.length > 1 ? `
            <button type="button" class="block-head" data-toggle-block="${esc(fb.key)}">
              <div class="block-title-wrap">
                <span class="block-title">${esc(localizeText(b.title))}</span>
                <span class="block-meta">${prog.isChecklist ? `${prog.answered} de ${prog.total} marcada(s)` : `${prog.answered} de ${prog.total} respondidas`}</span>
              </div>
              <span class="badge ${isComplete ? 'badge-ok' : (isOpen ? 'badge-primary' : '')}">${isComplete ? 'Completo ✓' : (isOpen ? 'En curso' : 'Pendiente')}</span>
            </button>` : ''}
          <div class="block-body">
            ${isOpen && lockedByCheck ? renderMicroCheckCard(sc) : `
              ${b.items.map(it => {
                const curVal = scaleResp[it.id], isAns = curVal !== undefined && curVal !== null && String(curVal).trim() !== '';
                const commKey = sc.scale_id + '.' + it.id, commVal = state.draft.comentarios[commKey] || '';
                const high = isHighScore(sc, curVal), isMissingWarn = warnMissing.indexOf(it.id) !== -1 && !isAns;
                const itemText = sc.applied_variant ? it.text : localizeText(it.text);
                if (isBsds) {
                  const checked = Number(curVal) === 1;
                  return `<div class="q-item ${checked ? 'answered' : ''}" data-q-item="${esc(sc.scale_id)}__${esc(it.id)}">
                    <button type="button" class="bsds-item-btn ${checked ? 'checked' : ''}" data-bsds-toggle="${esc(sc.scale_id)}" data-bsds-item="${esc(it.id)}" data-bsds-block="${esc(fb.key)}">
                      <span class="bsds-check-box">${checked ? '✓' : ''}</span><span><strong>${it.num}.</strong> ${esc(itemText)}</span>
                    </button>
                    <div class="item-comment-always"><textarea class="item-comment-input ${checked ? 'encourage-high' : ''}" rows="1" data-comm-key="${esc(commKey)}" placeholder="Ejemplo o aclaración breve (opcional)">${esc(commVal)}</textarea></div>
                  </div>`;
                }
                const itemOpts = Array.isArray(it.options) ? it.options.map(o => ({ v: o.v, l: sc.applied_variant ? o.l : localizeText(o.l) })) : opts;
                return `<div class="q-item ${isAns ? 'answered' : ''} ${isMissingWarn ? 'missing-gentle' : ''}" data-q-item="${esc(sc.scale_id)}__${esc(it.id)}">
                  <div class="q-top"><span class="q-num">${esc(it.num)}</span><p class="q-text">${esc(itemText)}</p></div>
                  <div class="opt-row ${Array.isArray(it.options) ? 'opt-custom' : optClass}">
                    ${itemOpts.map(o => `<button type="button" class="opt-btn ${String(curVal) === String(o.v) ? 'selected' : ''}" data-ans-scale="${esc(sc.scale_id)}" data-ans-item="${esc(it.id)}" data-ans-val="${esc(o.v)}" data-ans-block="${esc(fb.key)}"><span class="opt-val">${esc(o.v)}</span>${sc.scale_type !== 'bfis_0_9_no' && sc.scale_type !== 'yes_no' ? `<span class="opt-lbl">${esc(o.l)}</span>` : ''}</button>`).join('')}
                  </div>
                  <div class="item-comment-always"><textarea class="item-comment-input ${high ? 'encourage-high' : ''}" rows="1" data-comm-key="${esc(commKey)}" placeholder="${esc(localizeText(high ? 'Ejemplo concreto de lo que te ocurre (opcional)' : 'Ejemplo o comentario breve (opcional)'))}">${esc(commVal)}</textarea></div>
                </div>`;
              }).join('')}
              ${fb.isLastOfScale ? renderExtraFields(sc) : ''}
              <div class="block-footer-bar">
                ${warnMissing.length ? `<div class="block-missing-banner">Quedaron <strong>${warnMissing.length} pregunta(s) sin responder</strong> en este bloque.<button type="button" class="btn btn-sm" style="margin-left:8px;" data-jump-missing="${esc(fb.key)}">Ir a la primera sin responder</button></div>` : ''}
                <div class="block-footer-actions">
                  ${warnMissing.length ? `<button type="button" class="btn btn-sm btn-ghost" data-skip-block="${esc(fb.key)}">Continuar sin responderlas</button>` : `<span class="small muted">Tu avance se guarda automáticamente.</span>`}
                  <button type="button" class="btn btn-primary" data-next-block="${esc(fb.key)}">${nextBtnText}</button>
                </div>
              </div>
            `}
          </div>
        </div>`;
    }).join('');

    document.getElementById('app').innerHTML = `
      <header class="topbar"><div class="topbar-inner">
        <div style="display:flex;align-items:center;gap:9px;min-width:0;">
          <img src="icon-192.png" alt="" style="width:28px;height:28px;border-radius:7px;flex-shrink:0;">
          <div style="min-width:0;">
            <h1 class="brand-title">${esc(window.APP_CONFIG.APP_SHORT_NAME)}</h1>
            <p class="brand-sub">${isInformant ? `Familiar / Allegado (${esc(state.assignment.vinculo || 'Informante')})` : 'Cuestionario personal'}</p>
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-shrink:0;">
          ${renderFontControlsHtml()}${isInformant ? `<button type="button" class="btn btn-sm" id="pt-copy-personal" title="Para continuar en otra computadora o dispositivo">Copiar mi link</button>` : ''}
        </div>
      </div></header>

      <main class="container">
        <div id="patient-sticky-legend" class="patient-sticky-legend is-compact is-hidden-top">
          <div class="patient-sticky-row">
            <span class="timeframe-badge timeframe-badge-sticky">PERÍODO: ${esc(tf.period.toUpperCase())}</span>
            <span class="badge badge-primary" id="pt-sticky-scale-prog" style="font-size:0.7rem;padding:1px 7px;">${scProg.answered}/${scProg.total}</span>
            ${getScaleLegend(sc) ? `<span class="patient-sticky-scale-inline">${esc(getScaleLegend(sc))}</span>` : ''}
          </div>
        </div>

        <div class="pt-scale-nav">
          <div class="pt-scale-nav-left">
            ${si > 0 ? `<button type="button" class="btn btn-sm btn-ghost" id="pt-prev-scale">← Anterior</button>` : ''}
            <span class="pt-scale-counter">Cuestionario <strong>${si + 1}</strong> de <strong>${totalScales}</strong></span>
          </div>
          ${totalScales > 1 ? `<button type="button" class="btn btn-sm" id="pt-open-list">Ver lista</button>` : ''}
        </div>

        <section class="scale-section" data-scale-section="${esc(sc.scale_id)}">
          <div class="card scale-header-card" style="margin-top:0;">
            <div class="scale-header-top">
              <h2 class="card-title">${esc(getNeutralTitle(sc))}</h2>
              <span class="badge ${scProg.answered >= scProg.total && scProg.total > 0 ? 'badge-ok' : 'badge-primary'}" id="pt-cur-scale-prog">${scProg.answered}/${scProg.total}</span>
            </div>
            <div class="timeframe-badge">PERÍODO A EVALUAR: ${esc(tf.period.toUpperCase())}</div>
            <p class="card-desc" style="margin-top:8px;">${esc(getEffectiveInstructions(sc))}</p>
            ${getScaleLegend(sc) ? `<div class="scale-ref">${esc(getScaleLegend(sc))}</div>` : ''}
          </div>
          ${blocksHtml}
        </section>

        ${isLastScale ? `
          <div class="card" style="margin-top:16px;">
            <h3 class="card-title">Comentarios generales (opcional)</h3>
            <textarea id="pt-general-comment" class="textarea" style="margin-top:8px;" placeholder="Aclaraciones o ejemplos generales para la entrevista...">${esc(state.draft.comentarios._general || '')}</textarea>
          </div>` : ''}
      </main>

      <footer class="sticky-footer"><div class="sticky-footer-inner">
        <div class="progress-wrap">
          <div class="progress-top"><span id="pt-progress-text">0 de 0</span><span id="pt-sync-label">${esc(state.syncStatus)}</span></div>
          <div class="progress-bar"><div id="pt-progress-fill" class="progress-fill" style="width:0%"></div></div>
        </div>
        <div style="display:flex;gap:8px;flex-shrink:0;">
          <button type="button" class="btn btn-sm" id="pt-btn-pause">Guardar y salir</button>
          <button type="button" class="btn btn-sm btn-accent" id="pt-btn-submit">Enviar</button>
        </div>
      </div></footer>`;

    updateFooterUI(); attachStickyCompactScroll(); attachLifecycleSave(); bindFontControls(); bindFormEvents();
  }

  function jumpToItem(scaleId, blockKey, itemId) {
    const fb = state.flatBlocks.find(x => x.key === blockKey);
    if (fb) state.activeScaleIdx = fb.scaleIdx;
    state.activeBlockKey = blockKey;
    renderForm();
    setTimeout(() => {
      const el = itemId ? document.querySelector(`[data-q-item="${scaleId}__${itemId}"]`) : document.querySelector(`[data-block-card="${blockKey}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }

  async function advanceFromBlock(blockKey, allowMissing) {
    const idx = state.flatBlocks.findIndex(x => x.key === blockKey); if (idx === -1) return;
    const fb = state.flatBlocks[idx], prog = countBlockProgress(fb.scale, fb.block);
    if (prog.isChecklist && fb.scale.scale_type === 'bsds_narrative' && !allowMissing) {
      const rB = state.draft.respuestas[fb.scale.scale_id] || {};
      if (!rB.ajuste_global) { showToast('Seleccioná la opción de ajuste global al final de esta sección antes de continuar.'); const selB = document.querySelector(`[data-extra-sel="${fb.scale.scale_id}"][data-field="ajuste_global"]`); if (selB) { selB.scrollIntoView({ behavior: 'smooth', block: 'center' }); selB.focus(); } return; }
    }
    if (!prog.isChecklist && prog.missingIds.length > 0 && !allowMissing) {
      state.missingWarnBlocks[blockKey] = prog.missingIds; renderForm();
      const qEl = document.querySelector(`[data-q-item="${fb.scale.scale_id}__${prog.missingIds[0]}"]`);
      if (qEl) qEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    delete state.missingWarnBlocks[blockKey];
    await saveDraft(true, false);
    const nextFb = state.flatBlocks[idx + 1];
    if (nextFb) {
      const enteringNewScale = nextFb.scaleIdx !== fb.scaleIdx;
      state.activeScaleIdx = nextFb.scaleIdx;
      state.activeBlockKey = nextFb.key;
      renderForm();
      setTimeout(() => {
        if (enteringNewScale) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          const target = document.querySelector(`[data-block-card="${nextFb.key}"]`);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    } else {
      openSubmitModal();
    }
  }

  async function handlePauseAndConfirm() {
    const btn = document.getElementById('pt-btn-pause');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
    const res = await saveDraft(true, false);
    if (btn) { btn.disabled = false; btn.textContent = 'Guardar y salir'; }
    const hhmm = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    const fecha = window.AppScoring.formatDateAR(new Date().toISOString());
    const isInformant = state.assignment && state.assignment.rol === 'Allegado';
    const _mWrap = window.AppRegistry.createModal({}); const modal = _mWrap.el;
    modal.innerHTML = `<div class="modal-card">
      <span class="badge ${res ? 'badge-ok' : 'badge-warn'}" style="margin-bottom:8px;">${res ? 'Avance guardado en la nube' : 'Guardado en este dispositivo'}</span>
      <h3 class="card-title">${esc(localizeText('Ya podés cerrar esta ventana'))}</h3>
      <p class="card-desc" style="margin-top:8px;">Tu progreso quedó guardado el <strong>${esc(fecha)} a las ${esc(hhmm)}</strong>. ${esc(localizeText(isInformant ? 'Para retomar, abrí nuevamente este mismo dispositivo o copiá tu enlace personal abajo.' : 'Para continuar después, volvé a abrir el mismo enlace desde WhatsApp, el celular o la computadora.'))}</p>
      ${!res ? '<p class="small" style="color:var(--warn-text);margin-top:8px;">No había conexión en este momento, por lo que se guardó localmente. Al volver a abrir el enlace con señal se sincronizará solo.</p>' : ''}
      <div class="modal-actions">${isInformant ? `<button type="button" class="btn" id="pause-copy">Copiar mi link</button>` : ''}<button type="button" class="btn btn-primary" id="pause-ok">Seguir respondiendo</button></div>
    </div>`;
    const cp = modal.querySelector('#pause-copy');
    if (cp) cp.addEventListener('click', () => { window.AppAPI.copyText(getPersonalLink()).then(() => showToast('Enlace personal copiado.')); });
    modal.querySelector('#pause-ok').addEventListener('click', () => _mWrap.close());
  }

  function openSubmitModal() {
    const prog = computeTotalProgress(), missing = Math.max(0, prog.total - prog.answered);
    const firstMiss = missing > 0 ? findFirstMissingGlobal() : null;
    const showResearch = shouldShowResearchConsent();
    const _mWrap = window.AppRegistry.createModal({}); const modal = _mWrap.el;
    modal.innerHTML = `<div class="modal-card">
      <h3 class="card-title">Confirmar envío definitivo</h3>
      ${missing > 0 ? `<div class="alert-banner alert-warn" style="margin-top:10px;">${esc(localizeText(`Quedaron ${missing} pregunta(s) sin responder. Si fue por descuido podés volver a completarlas; si preferís enviar así, quedarán en blanco.`))}</div>`
        : `<p class="card-desc" style="margin-top:8px;">Completaste el cuestionario. Una vez enviado quedará cerrado en modo de solo lectura para revisión del profesional.</p>`}
      ${showResearch ? `
        <div class="research-consent-box">
          <label class="report-opt-chk" style="align-items:flex-start;">
            <input type="checkbox" id="sub-research-consent" style="margin-top:3px;">
            <span><strong>Autorización opcional para docencia o investigación:</strong> autorizo que mis respuestas, estrictamente anonimizadas y sin ningún dato que permita identificarme, puedan ser utilizadas con fines académicos o de investigación clínica. No marcar esta casilla no modifica en nada la atención médica.</span>
          </label>
        </div>` : ''}
      <p id="sub-err" class="small" style="color:var(--alert-text);margin-top:6px;"></p>
      <div class="modal-actions">
        ${firstMiss ? `<button type="button" class="btn btn-primary" id="sub-jump-first">Ir a la primera sin responder</button><button type="button" class="btn" id="sub-cancel">Cancelar</button>` : `<button type="button" class="btn" id="sub-cancel">Volver a revisar</button>`}
        <button type="button" class="btn btn-accent" id="sub-confirm">${missing > 0 ? 'Enviar de todos modos' : 'Enviar cuestionario'}</button>
      </div>
    </div>`;
    modal.querySelector('#sub-cancel').addEventListener('click', () => _mWrap.close());
    const jb = modal.querySelector('#sub-jump-first');
    if (jb && firstMiss) jb.addEventListener('click', () => {
      _mWrap.close();
      state.missingWarnBlocks[firstMiss.fb.key] = countBlockProgress(firstMiss.fb.scale, firstMiss.fb.block).missingIds;
      jumpToItem(firstMiss.fb.scale.scale_id, firstMiss.fb.key, firstMiss.itemId);
    });
    modal.querySelector('#sub-confirm').addEventListener('click', async ev => {
      if (state.isSubmitting) return;
      state.isSubmitting = true;
      if (state.autoSaveTimer) { clearTimeout(state.autoSaveTimer); state.autoSaveTimer = null; }
      const errEl = modal.querySelector('#sub-err'); errEl.textContent = '';
      ev.target.disabled = true; ev.target.textContent = 'Enviando...';
      if (!state.draft.metadatos) state.draft.metadatos = {};
      state.draft.metadatos.language_variant = state.langVariant;
      if (showResearch) {
        const rcEl = modal.querySelector('#sub-research-consent');
        state.draft.metadatos.research_consent = !!(rcEl && rcEl.checked);
        state.draft.metadatos.research_consent_at = new Date().toISOString();
      }
      const showCrisis = hasRiskFlagInDraft(state.draft);
      try {
        const res = await window.AppAPI.patientSubmit(state.token, state.subToken, { ...state.draft, vinculo: state.assignment.vinculo || '', etapa_conocimiento: state.assignment.etapa_conocimiento || 'ambas' });
        if (state.assignment.rol === 'Allegado' && state.subToken) {
          window.AppAPI.saveLocalInformantSession(state.token, { sub_token: state.subToken, vinculo: state.assignment.vinculo, pct: 100, status: 'Enviado', updatedAt: new Date().toISOString() });
        }
        state.isSubmitting = false; _mWrap.close();
        renderLockedScreen(res.guardado_en, state.assignment.rol, '', showCrisis);
        window.scrollTo({ top: 0 });
      } catch (err) {
        state.isSubmitting = false;
        errEl.textContent = localizeText('No se pudo conectar en este momento. Tus respuestas siguen guardadas en este dispositivo; tocá reintentar cuando vuelva la señal.');
        ev.target.disabled = false; ev.target.textContent = 'Reintentar sin perder tus respuestas';
      }
    });
  }

  function scrollNextQuestionSmart(qCard) {
    const nextItem = qCard && qCard.nextElementSibling;
    if (!nextItem || !nextItem.classList.contains('q-item')) return;
    const rect = nextItem.getBoundingClientRect();
    // Dejamos espacio arriba (~135px) para que el cuadro de comentario recién contestado siga visible justo encima
    const targetTop = Math.max(0, window.scrollY + rect.top - 135);
    if (rect.top > window.innerHeight * 0.42 || rect.bottom > window.innerHeight - 96) {
      window.scrollTo({ top: targetTop, behavior: 'smooth' });
    }
  }

  function bindFormEvents() {
    const copyP = document.getElementById('pt-copy-personal');
    if (copyP) copyP.addEventListener('click', () => { window.AppAPI.copyText(getPersonalLink()).then(() => showToast('Enlace personal copiado para seguir en otro dispositivo.')); });

    const bPrev = document.getElementById('pt-prev-scale');
    if (bPrev) bPrev.addEventListener('click', () => selectScaleIdx(state.activeScaleIdx - 1));
    const bList = document.getElementById('pt-open-list');
    if (bList) bList.addEventListener('click', openScaleListModal);

    document.querySelectorAll('[data-mc-scale]').forEach(btn => btn.addEventListener('click', () => {
      const sid = btn.getAttribute('data-mc-scale'), isOk = btn.getAttribute('data-mc-correct') === '1';
      if (isOk) {
        ensureVerifiedMap()[sid] = true; saveDraft(false); renderForm();
        setTimeout(() => { const sec = document.querySelector(`[data-scale-section="${sid}"]`); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 40);
      } else {
        const sc = state.scales.find(x => x.scale_id === sid), tf = getTimeframe(sc);
        btn.classList.add('is-wrong'); setTimeout(() => btn.classList.remove('is-wrong'), 450);
        const fb = document.getElementById('mc-fb-' + sid);
        if (fb) fb.textContent = localizeText(`Casi — fijate arriba: esta sección se responde pensando en «${tf.period}».`);
      }
    }));

    document.querySelectorAll('[data-toggle-block]').forEach(btn => btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-toggle-block');
      state.activeBlockKey = (state.activeBlockKey === k) ? '' : k; renderForm();
      if (state.activeBlockKey) { const c = document.querySelector(`[data-block-card="${k}"]`); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    }));

    document.querySelectorAll('[data-jump-missing]').forEach(btn => btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-jump-missing'), fb = state.flatBlocks.find(x => x.key === k); if (!fb) return;
      const p = countBlockProgress(fb.scale, fb.block);
      if (p.missingIds.length) jumpToItem(fb.scale.scale_id, k, p.missingIds[0]);
    }));

    document.querySelectorAll('[data-bsds-toggle]').forEach(btn => btn.addEventListener('click', () => {
      const sid = btn.getAttribute('data-bsds-toggle'), iid = btn.getAttribute('data-bsds-item'), bKey = btn.getAttribute('data-bsds-block');
      const r = ensureScaleResp(sid), next = Number(r[iid]) === 1 ? 0 : 1; r[iid] = next; stampItem(sid, iid);
      btn.classList.toggle('checked', next === 1); btn.querySelector('.bsds-check-box').textContent = next === 1 ? '✓' : '';
      btn.closest('.q-item').classList.toggle('answered', next === 1);
      const fb = state.flatBlocks.find(x => x.key === bKey);
      if (fb) {
        const p = countBlockProgress(fb.scale, fb.block), bc = document.querySelector(`[data-block-card="${bKey}"] .block-meta`);
        if (bc) bc.textContent = `${p.answered} de ${p.total} marcada(s)`;
        const sp = countScaleProgress(fb.scale), spEl = document.getElementById('pt-cur-scale-prog'), stEl = document.getElementById('pt-sticky-scale-prog');
        if (spEl) spEl.textContent = `${sp.answered}/${sp.total}`; if (stEl) stEl.textContent = `${sp.answered}/${sp.total}`;
      }
      saveDraft(false); scheduleRemoteAutoSave(); updateFooterUI();
    }));

    document.querySelectorAll('[data-ans-scale]').forEach(btn => btn.addEventListener('click', () => {
      const sid = btn.getAttribute('data-ans-scale'), iid = btn.getAttribute('data-ans-item'), rawVal = btn.getAttribute('data-ans-val'), bKey = btn.getAttribute('data-ans-block');
      const val = (rawVal === 'Sí' || rawVal === 'No' || rawVal === 'NO') ? rawVal : Number(rawVal);
      ensureScaleResp(sid)[iid] = val; stampItem(sid, iid);
      if (state.missingWarnBlocks[bKey]) state.missingWarnBlocks[bKey] = state.missingWarnBlocks[bKey].filter(x => x !== iid);
      const qCard = btn.closest('.q-item'); qCard.classList.add('answered'); qCard.classList.remove('missing-gentle');
      qCard.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('selected')); btn.classList.add('selected');
      const sc = state.scales.find(s => s.scale_id === sid), commEl = qCard.querySelector('.item-comment-input');
      const high = sc ? isHighScore(sc, val) : false;
      if (commEl) {
        commEl.classList.toggle('encourage-high', high);
        commEl.placeholder = localizeText(high ? 'Ejemplo concreto de lo que te ocurre (opcional)' : 'Ejemplo o comentario breve (opcional)');
      }
      const fb = state.flatBlocks.find(x => x.key === bKey);
      if (fb) {
        const p = countBlockProgress(fb.scale, fb.block), bc = document.querySelector(`[data-block-card="${bKey}"]`);
        if (bc) {
          const m = bc.querySelector('.block-meta');
          if (m) m.textContent = `${p.answered} de ${p.total} respondidas`;
          if (!p.missingIds.length) { bc.classList.add('is-complete'); const bn = bc.querySelector('.block-missing-banner'); if (bn) bn.remove(); }
        }
        const sp = countScaleProgress(fb.scale), spEl = document.getElementById('pt-cur-scale-prog'), stEl = document.getElementById('pt-sticky-scale-prog');
        if (spEl) { spEl.textContent = `${sp.answered}/${sp.total}`; spEl.classList.toggle('badge-ok', sp.answered >= sp.total && sp.total > 0); } if (stEl) stEl.textContent = `${sp.answered}/${sp.total}`;
      }
      saveDraft(false); scheduleRemoteAutoSave(); updateFooterUI();
      // Opción A: avanzar suavemente solo en respuestas bajas; en respuestas altas quedarse quieto para facilitar ejemplos
      if (!high) {
        setTimeout(() => scrollNextQuestionSmart(qCard), 110);
      }
    }));

    document.querySelectorAll('[data-comm-key]').forEach(ta => ta.addEventListener('input', () => { state.draft.comentarios[ta.getAttribute('data-comm-key')] = ta.value; state.dirtyRemote = true; saveDraft(false); scheduleRemoteAutoSave(); }));
    const gc = document.getElementById('pt-general-comment'); if (gc) gc.addEventListener('input', () => { state.draft.comentarios._general = gc.value; state.dirtyRemote = true; saveDraft(false); scheduleRemoteAutoSave(); });
    document.querySelectorAll('[data-extra-cb]').forEach(cb => cb.addEventListener('change', () => { const r = ensureScaleResp(cb.getAttribute('data-extra-cb')), f = cb.getAttribute('data-field'), cur = Array.isArray(r[f]) ? r[f] : (r[f] ? [r[f]] : []); r[f] = cb.checked ? Array.from(new Set([...cur, cb.value])) : cur.filter(x => x !== cb.value); stampItem(cb.getAttribute('data-extra-cb'), f); saveDraft(false); scheduleRemoteAutoSave(); }));
    document.querySelectorAll('[data-extra-age]').forEach(inp => inp.addEventListener('input', () => { ensureScaleResp(inp.getAttribute('data-extra-age'))[inp.getAttribute('data-field')] = inp.value; stampItem(inp.getAttribute('data-extra-age'), inp.getAttribute('data-field')); saveDraft(false); scheduleRemoteAutoSave(); }));
    document.querySelectorAll('[data-extra-age-unk]').forEach(cb => cb.addEventListener('change', () => { const s = cb.getAttribute('data-extra-age-unk'), f = cb.getAttribute('data-field'), inp = document.querySelector(`[data-extra-age="${s}"][data-field="${f}"]`); if (cb.checked) { ensureScaleResp(s)[f] = 'No sé'; if (inp) { inp.value = ''; inp.disabled = true; } } else { ensureScaleResp(s)[f] = ''; if (inp) inp.disabled = false; } stampItem(s, f); saveDraft(false); scheduleRemoteAutoSave(); }));
    document.querySelectorAll('[data-extra-sel]').forEach(sel => sel.addEventListener('change', () => {
      const sid = sel.getAttribute('data-extra-sel'), f = sel.getAttribute('data-field');
      ensureScaleResp(sid)[f] = sel.value; stampItem(sid, f);
      const curSc = getActiveScale();
      if (curSc && curSc.scale_id === sid) { const sp = countScaleProgress(curSc), spEl = document.getElementById('pt-cur-scale-prog'), stEl = document.getElementById('pt-sticky-scale-prog'); if (spEl) { spEl.textContent = `${sp.answered}/${sp.total}`; spEl.classList.toggle('badge-ok', sp.answered >= sp.total && sp.total > 0); } if (stEl) stEl.textContent = `${sp.answered}/${sp.total}`; }
      saveDraft(false); scheduleRemoteAutoSave(); updateFooterUI();
    }));
    document.querySelectorAll('[data-next-block]').forEach(btn => btn.addEventListener('click', () => advanceFromBlock(btn.getAttribute('data-next-block'), false)));
    document.querySelectorAll('[data-skip-block]').forEach(btn => btn.addEventListener('click', () => advanceFromBlock(btn.getAttribute('data-skip-block'), true)));
    document.getElementById('pt-btn-pause').addEventListener('click', handlePauseAndConfirm);
    document.getElementById('pt-btn-submit').addEventListener('click', openSubmitModal);
  }

  async function init(token, subToken) {
    applyPatientFontScale();
    state.token = token; state.subToken = subToken || '';
    try {
      const res = await window.AppAPI.patientLoad(token, subToken || '');
      if (res.patient_config) state.patientConfig = { ...state.patientConfig, ...res.patient_config };
      const asigVar = (res.assignment && res.assignment.variante_idioma) || '';
      state.langVariant = (asigVar === 'estandar' || asigVar === 'rioplatense') ? asigVar : (state.patientConfig.languageVariant || 'rioplatense');
      state.crisisMsg = res.crisis_msg || window.AppAPI.DEFAULT_CRISIS_MSG;
      if (res.locked) { renderLockedScreen(res.enviado_en, res.rol, res.mensaje_cierre || '', false); return; }
      if (res.needs_onboarding) { renderInformantOnboarding(res.assignment); return; }
      state.subToken = res.sub_token || subToken || token; state.assignment = res.assignment; state.scales = res.scales || [];
      state.draft = res.draft || { respuestas: {}, comentarios: {}, metadatos: {} };
      if (!state.draft.respuestas) state.draft.respuestas = {};
      if (!state.draft.comentarios) state.draft.comentarios = {};
      if (!state.draft.metadatos) state.draft.metadatos = {};
      updateBrowserUrl(); buildFlatBlocks();
      const prog = computeTotalProgress(), isPatient = state.assignment.rol !== 'Allegado';
      if (isPatient && !state.draft.metadatos.welcome_done && prog.answered === 0) { state.showWelcome = true; renderPatientWelcome(); }
      else { renderForm(); }
    } catch (err) { renderErrorScreen(err.message || 'No se pudo cargar el cuestionario.'); }
  }

  return { init };
})();
