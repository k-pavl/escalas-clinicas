/**
 * Escalas Clínicas — Capa de Datos, Sesión Persistente 30 días y Multi-Allegado (v1.9.1)
 */
window.AppAPI = (function () {
  'use strict';

  const DB_NAME = 'EscalasClinicasDB', DB_VERSION = 1, PREFS_KEY = 'ec_prefs_v120';
  const SESSION_KEY = 'ec_session_token_v12', SESSION_EXP_KEY = 'ec_session_exp_v12', INF_SESSIONS_KEY = 'ec_inf_local_sessions_v12';
  const VAULT_PASS_KEY = 'ec_vault_pass_v16', PATIENT_FONT_KEY = 'ec_patient_font_v16';
  const REPORT_CFG_KEY = 'ec_report_cfg_v17', SIG_IMG_KEY = 'ec_sig_img_v17';

  let idToken = (function () { try { return sessionStorage.getItem('ec_id_token') || ''; } catch (e) { return ''; } })();
  let sessionToken = (function () {
    try {
      const tok = localStorage.getItem(SESSION_KEY) || '', exp = localStorage.getItem(SESSION_EXP_KEY) || '';
      if (tok && exp && Date.now() > Date.parse(exp)) { localStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_EXP_KEY); return ''; }
      return tok;
    } catch (e) { return ''; }
  })();
  let dbPromise = null;

  const DEFAULT_CRISIS_MSG = [
    'Si estás atravesando un momento de mucho malestar o tenés pensamientos de hacerte daño, comunicate con una persona de confianza o acudí a la guardia médica más cercana.',
    '• CABA y GBA: Línea 135 (gratuita, las 24 h)',
    '• Todo el país (Argentina): 0800-345-1435',
    '• Emergencias médicas: 107 / 911'
  ].join('\n');

  const DEFAULT_PREFS = {
    theme: 'light',
    windowDays: 30,
    hideTestCases: false,
    crisisMsg: DEFAULT_CRISIS_MSG,
    invitePatient: 'Hola. Te comparto el enlace para completar las escalas de evaluación clínica antes de la consulta.\n\nNo hace falta hacerlas todas de una vez: tu avance se guarda automáticamente y podés tocar "Guardar y salir" cuando quieras. Podés empezar en el celular y seguir en la computadora con este mismo link:\n{ENLACE}',
    inviteInformant: 'Hola. Te comparto este enlace para que uno o más allegados (pareja, familia, amistades o colegas) puedan completar un cuestionario breve para la evaluación clínica.\n\nPodés reenviar este mismo link a todas las personas que elijas: cada una indica su vínculo al abrirlo y sus respuestas se registran por separado para integrarse a la evaluación clínica:\n{ENLACE}'
  };

  // Orden maestro único (jerarquía diagnóstica de Ghaemi)
  const LEGACY_SCALE_ORDER_V17 = [
    'diva5', 'asrs_v11', 'wurs25', 'baars_infancia', 'baars_actual', 'aci_cds', 'bdefs_lf', 'bfis_lf',
    'raads14', 'aq50', 'raads_r', 'cat_q', 'gsq',
    'bipolarity_index', 'ymrs', 'fast', 'mdq', 'hcl32', 'bsds',
    'cssrs', 'madrs', 'phq9',
    'gad7', 'spin', 'pdss_sr',
    'ybocs', 'ocir',
    'isi', 'rmeq', 'ess',
    'pcl5', 'itq', 'ders_sf',
    'msi_bpd', 'audit', 'dast10', 'bes',
    'who5', 'fibser', 'salsex'
  ];

  const DEFAULT_SCALE_ORDER = (window.AppRegistry && window.AppRegistry.MASTER_SCALE_ORDER) ? window.AppRegistry.MASTER_SCALE_ORDER.slice() : [];

  const DEFAULT_SCALE_PACKAGES = [
    {
      id: 'pkg_tamizaje_inicial',
      name: 'Tamizaje primera consulta',
      rol: 'Paciente',
      scales: ['mdq', 'phq9', 'isi', 'gad7', 'asrs_v11', 'who5']
    },
    {
      id: 'pkg_tdah_completo',
      name: 'Evaluación TDAH completa',
      rol: 'Paciente',
      scales: ['asrs_v11', 'wurs25', 'baars_infancia', 'baars_actual', 'aci_cds', 'bdefs_lf', 'bfis_lf']
    },
    {
      id: 'pkg_tea_cea',
      name: 'Evaluación TEA / CEA',
      rol: 'Paciente',
      scales: ['raads14', 'aq50', 'raads_r', 'cat_q', 'gsq']
    },
    {
      id: 'pkg_seguimiento',
      name: 'Control de seguimiento',
      rol: 'Paciente',
      scales: ['phq9', 'isi', 'gad7', 'who5', 'fibser', 'salsex']
    },
    {
      id: 'pkg_allegados_tdah',
      name: 'Allegados TDAH',
      rol: 'Allegado',
      scales: ['baars_infancia_allegado', 'baars_actual_allegado', 'bdefs_lf_allegado', 'bfis_lf_allegado']
    }
  ];

  const LEGACY_PAC_INTRO_V17 = 'Este informe resume de manera clara los cuestionarios completados como parte de tu evaluación y seguimiento clínico, para ordenar qué áreas hoy demandan mayor esfuerzo y cómo fueron evolucionando.';
  const LEGACY_HC_INTRO_V17 = 'Se presenta el resumen cuantitativo y evolutivo de las evaluaciones psicométricas administradas como complemento del proceso diagnóstico y de seguimiento clínico.';

  const DEFAULT_REPORT_CONFIG = {
    schema_version: 2,
    clinicianName: (window.APP_CONFIG && window.APP_CONFIG.CLINICIAN_NAME) || 'Pablo Fleitas Rumak',
    clinicianSubtitle: (window.APP_CONFIG && window.APP_CONFIG.CLINICIAN_SUBTITLE) || 'Médico psiquiatra',
    matricula: '',
    hcTitle: 'Informe de Evaluación Psicométrica',
    pacTitle: 'Informe de Devolución Clínica e Interconsulta',
    hcIntroBase: 'Se sintetizan los resultados cuantitativos de los instrumentos psicométricos administrados en el marco del proceso clínico.',
    pacIntroBase: 'El presente informe sintetiza los resultados de las evaluaciones psicométricas realizadas en el marco del proceso clínico, con el propósito de documentar los hallazgos actuales y facilitar su integración en el seguimiento o en eventuales interconsultas.',
    methodNote: 'Las escalas psicométricas constituyen herramientas cuantitativas de apoyo y seguimiento; sus hallazgos no establecen un diagnóstico nosológico por sí solos y se interpretan integrados a la anamnesis longitudinal y el examen semiológico.',
    methodNoteAdapt: 'Algunos instrumentos incluidos corresponden a versiones estándar en español o adaptaciones lingüísticas al español rioplatense que no cuentan con baremos poblacionales argentinos específicos; sus puntajes deben ponderarse en función del contexto clínico.',
    useSignatureImage: true,
    languageVariant: 'rioplatense',
    researchConsentEnabled: false,
    researchConsentScope: 'patient',
    scaleOrder: DEFAULT_SCALE_ORDER.slice(),
    scalePackages: null
  };

  function getReportConfig() {
    try {
      const raw = localStorage.getItem(REPORT_CFG_KEY);
      if (!raw) return { ...DEFAULT_REPORT_CONFIG, scaleOrder: DEFAULT_SCALE_ORDER.slice(), scalePackages: DEFAULT_SCALE_PACKAGES.map(p => ({ ...p, scales: p.scales.slice() })) };
      const parsed = JSON.parse(raw);
      const merged = { ...DEFAULT_REPORT_CONFIG, ...parsed };
      if (merged.pacIntroBase === LEGACY_PAC_INTRO_V17) merged.pacIntroBase = DEFAULT_REPORT_CONFIG.pacIntroBase;
      if (merged.hcIntroBase === LEGACY_HC_INTRO_V17) merged.hcIntroBase = DEFAULT_REPORT_CONFIG.hcIntroBase;
      if (!Array.isArray(merged.scaleOrder) || !merged.scaleOrder.length || JSON.stringify(merged.scaleOrder) === JSON.stringify(LEGACY_SCALE_ORDER_V17)) {
        merged.scaleOrder = DEFAULT_SCALE_ORDER.slice();
      } else {
        DEFAULT_SCALE_ORDER.forEach(id => { if (merged.scaleOrder.indexOf(id) === -1) merged.scaleOrder.push(id); });
      }
      if (!Array.isArray(merged.scalePackages)) {
        merged.scalePackages = DEFAULT_SCALE_PACKAGES.map(p => ({ ...p, scales: p.scales.slice() }));
      }
      return merged;
    } catch (e) {
      return { ...DEFAULT_REPORT_CONFIG, scaleOrder: DEFAULT_SCALE_ORDER.slice(), scalePackages: DEFAULT_SCALE_PACKAGES.map(p => ({ ...p, scales: p.scales.slice() })) };
    }
  }

  function getScalePackages() {
    return getReportConfig().scalePackages || DEFAULT_SCALE_PACKAGES.map(p => ({ ...p, scales: p.scales.slice() }));
  }

  function saveReportConfigLocal(partial) {
    const next = { ...getReportConfig(), ...(partial || {}) };
    try { localStorage.setItem(REPORT_CFG_KEY, JSON.stringify(next)); } catch (e) {}
    return next;
  }

  function getSignatureLocal() {
    try { return localStorage.getItem(SIG_IMG_KEY) || ''; } catch (e) { return ''; }
  }

  function saveSignatureLocal(dataUrl) {
    try {
      if (dataUrl) localStorage.setItem(SIG_IMG_KEY, String(dataUrl));
      else localStorage.removeItem(SIG_IMG_KEY);
    } catch (e) {}
  }

  async function checkForAppUpdate() {
    const localVer = String((window.APP_CONFIG && window.APP_CONFIG.APP_VERSION) || '0.0.0');
    const cmp = (window.AppRegistry && window.AppRegistry.compareSemver) || ((a, b) => (a === b ? 0 : (a > b ? 1 : -1)));
    let remoteVer = localVer;
    try {
      const resp = await fetch('config.js?_chk=' + Date.now(), { cache: 'no-store' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const txt = await resp.text();
      const m = txt.match(/APP_VERSION\s*:\s*['"]([^'"]+)['"]/);
      if (m && m[1]) remoteVer = m[1].trim();
    } catch (err) {
      throw new Error('No se pudo verificar si hay una versión nueva (' + (err && err.message ? err.message : 'sin conexión') + ').');
    }
    if (cmp(remoteVer, localVer) <= 0) return { updated: false, currentVersion: localVer, remoteVersion: remoteVer };
    try { if ('caches' in window && window.caches && window.caches.keys) { const keys = await window.caches.keys(); await Promise.all(keys.map(k => window.caches.delete(k))); } } catch (e) {}
    try { if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.unregister())); } } catch (e) {}
    try { sessionStorage.setItem('ec_just_updated_to', remoteVer); } catch (e) {}
    const url = new URL(window.location.href);
    url.searchParams.set('_upd', String(Date.now()));
    window.location.replace(url.toString());
    return { updated: true, currentVersion: localVer, remoteVersion: remoteVer };
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return fallbackCopy(text);
  }
  function fallbackCopy(text) {
    return new Promise((resolve) => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      } catch (e) {}
      resolve();
    });
  }

  const LEGACY_INVITES_PAC = [
    'Hola, te comparto el enlace para completar las escalas de evaluación clínica antes de la consulta. No hace falta hacerlo todo de una vez: al finalizar cada bloque tocás "Guardar y continuar" y podés empezar en el celular y seguir en la computadora con este mismo link:\n{ENLACE}',
    'Hola. Te comparto el enlace para completar las escalas de evaluación clínica antes de la consulta.\n\nNo hace falta hacerlas todas de una vez: al finalizar cada bloque tocás "Guardar y continuar" y podés pausar cuando quieras. Podés empezar en el celular y seguir en la computadora con este mismo link:\n{ENLACE}'
  ];
  const LEGACY_INVITES_INF = [
    'Hola, te comparto este enlace para que uno o más allegados (pareja, padres, hermanos o amigos cercanos) puedan completar un cuestionario breve para la evaluación clínica. Podés reenviar este mismo link a las personas que elijas: cada una indica su vínculo al abrirlo y sus respuestas se guardan por separado:\n{ENLACE}',
    'Hola, te comparto este enlace para que uno o más allegados (pareja, padres, hermanos, compañeros de trabajo o amigos cercanos) puedan completar un cuestionario breve para la evaluación clínica. Podés reenviar este mismo link a las personas que elijas: cada una indica su vínculo al abrirlo y sus respuestas se guardan por separado:\n{ENLACE}',
    'Hola. Te comparto este enlace para que uno o más allegados (pareja, familia, amistades o colegas) puedan completar un cuestionario breve para la evaluación clínica.\n\nPodés reenviar este mismo link a todas las personas que elijas: cada una indica su vínculo al abrirlo y sus respuestas se guardan por separado y de forma privada:\n{ENLACE}'
  ];

  function getPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY) || localStorage.getItem('ec_prefs_v110');
      if (!raw) return { ...DEFAULT_PREFS };
      const parsed = { ...DEFAULT_PREFS, ...JSON.parse(raw) };
      if (LEGACY_INVITES_PAC.indexOf(parsed.invitePatient) !== -1) parsed.invitePatient = DEFAULT_PREFS.invitePatient;
      if (LEGACY_INVITES_INF.indexOf(parsed.inviteInformant) !== -1) parsed.inviteInformant = DEFAULT_PREFS.inviteInformant;
      return parsed;
    } catch (e) { return { ...DEFAULT_PREFS }; }
  }

  let hasWrappedVaultFlag = false;
  async function getOrCreateWrapKey_() {
    if (!window.crypto || !window.crypto.subtle) return null;
    const saved = await idbGet('kv', 'vault_wrap_key_v19');
    if (saved && saved.keyObj) return saved.keyObj;
    const keyObj = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await idbPut('kv', { key: 'vault_wrap_key_v19', keyObj });
    return keyObj;
  }
  async function getRememberedVaultPassAsync() {
    try {
      const legacy = localStorage.getItem(VAULT_PASS_KEY) || '';
      if (legacy && legacy.length >= 6) {
        await setRememberedVaultPassAsync(legacy);
        try { localStorage.removeItem(VAULT_PASS_KEY); } catch (e) {}
        hasWrappedVaultFlag = true;
        return legacy;
      }
      const wrapped = await idbGet('kv', 'vault_pass_wrapped_v19');
      if (!wrapped || !wrapped.ct || !wrapped.iv) { hasWrappedVaultFlag = false; return ''; }
      const wrapKey = await getOrCreateWrapKey_();
      if (!wrapKey) return '';
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(wrapped.iv) }, wrapKey, new Uint8Array(wrapped.ct));
      const pass = new TextDecoder().decode(pt);
      hasWrappedVaultFlag = !!pass;
      return pass;
    } catch (e) { hasWrappedVaultFlag = false; return ''; }
  }
  async function setRememberedVaultPassAsync(pass) {
    try { localStorage.removeItem(VAULT_PASS_KEY); } catch (e) {}
    if (!pass || String(pass).length < 6) { hasWrappedVaultFlag = false; await idbDelete('kv', 'vault_pass_wrapped_v19'); return; }
    try {
      const wrapKey = await getOrCreateWrapKey_();
      if (!wrapKey) return;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wrapKey, new TextEncoder().encode(String(pass))));
      await idbPut('kv', { key: 'vault_pass_wrapped_v19', iv: Array.from(iv), ct: Array.from(ct) });
      hasWrappedVaultFlag = true;
    } catch (e) {}
  }
  function hasRememberedVaultPass() {
    try { if (localStorage.getItem(VAULT_PASS_KEY)) return true; } catch (e) {}
    return hasWrappedVaultFlag;
  }

  function getPatientFontStep() {
    try {
      const n = Number(localStorage.getItem(PATIENT_FONT_KEY));
      return Number.isFinite(n) ? Math.max(-1, Math.min(2, Math.round(n))) : 0;
    } catch (e) { return 0; }
  }
  function setPatientFontStep(step) {
    const n = Math.max(-1, Math.min(2, Math.round(Number(step) || 0)));
    try { localStorage.setItem(PATIENT_FONT_KEY, String(n)); } catch (e) {}
    return n;
  }

  function parseVaultEntry(val) {
    if (!val) return { nombre: '', apellido: '' };
    if (typeof val === 'object') {
      return { nombre: String(val.nombre || '').trim(), apellido: String(val.apellido || '').trim() };
    }
    const s = String(val).trim();
    if (!s) return { nombre: '', apellido: '' };
    if (s.indexOf(',') !== -1) {
      const parts = s.split(',');
      return { apellido: parts[0].trim(), nombre: parts.slice(1).join(',').trim() };
    }
    const tokens = s.split(/\s+/);
    if (tokens.length === 1) return { nombre: tokens[0], apellido: '' };
    return { nombre: tokens.slice(0, -1).join(' '), apellido: tokens[tokens.length - 1] };
  }

  function formatVaultDisplay(val, style) {
    const { nombre, apellido } = parseVaultEntry(val);
    if (!nombre && !apellido) return '';
    if (style === 'comma') {
      if (apellido && nombre) return `${apellido}, ${nombre}`;
      return apellido || nombre;
    }
    if (nombre && apellido) return `${nombre} ${apellido}`;
    return nombre || apellido;
  }

  function formatVaultSortKey(val, fallbackId) {
    const { nombre, apellido } = parseVaultEntry(val);
    if (apellido || nombre) return `${apellido} ${nombre}`.trim().toLowerCase();
    return String(fallbackId || '').toLowerCase();
  }
  function savePrefs(partial) { const next = { ...getPrefs(), ...(partial || {}) }; try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch (e) {} return next; }
  function formatInvitation(rol, link) { const p = getPrefs(), t = rol === 'Allegado' ? p.inviteInformant : p.invitePatient; return t.indexOf('{ENLACE}') !== -1 ? t.replace(/\{ENLACE\}/g, link) : (t.trim() + '\n' + link); }
  function isDemoMode() { const cfg = window.APP_CONFIG || {}; return !cfg.SCRIPT_URL || cfg.SCRIPT_URL.trim() === ''; }

  function setIdToken(token) { idToken = token || ''; try { if (idToken) sessionStorage.setItem('ec_id_token', idToken); else sessionStorage.removeItem('ec_id_token'); } catch (e) {} }
  function setSessionToken(token, expiresAt) {
    sessionToken = token || '';
    try {
      if (sessionToken) { localStorage.setItem(SESSION_KEY, sessionToken); if (expiresAt) localStorage.setItem(SESSION_EXP_KEY, expiresAt); }
      else { localStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_EXP_KEY); }
    } catch (e) {}
  }
  function clearAllAuth() { setIdToken(''); setSessionToken('', ''); setRememberedVaultPassAsync(''); }
  function hasStoredAuth() { return !!(sessionToken || idToken); }
  function getSessionExpiresAt() { try { return localStorage.getItem(SESSION_EXP_KEY) || ''; } catch (e) { return ''; } }

  function getLocalInformantSessions(parentToken) {
    try { const all = JSON.parse(localStorage.getItem(INF_SESSIONS_KEY) || '{}'); return Array.isArray(all[parentToken]) ? all[parentToken] : []; }
    catch (e) { return []; }
  }
  function saveLocalInformantSession(parentToken, entry) {
    try {
      const all = JSON.parse(localStorage.getItem(INF_SESSIONS_KEY) || '{}');
      const list = Array.isArray(all[parentToken]) ? all[parentToken] : [];
      const idx = list.findIndex(x => x.sub_token === entry.sub_token);
      if (idx >= 0) list[idx] = { ...list[idx], ...entry }; else list.unshift(entry);
      all[parentToken] = list.slice(0, 6);
      localStorage.setItem(INF_SESSIONS_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      try {
        if (!window.indexedDB) return resolve(null);
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains('drafts')) db.createObjectStore('drafts', { keyPath: 'token' });
          if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
    return dbPromise;
  }
  async function idbGet(store, key) { const db = await openDb(); if (!db) return null; return new Promise(res => { try { const req = db.transaction(store, 'readonly').objectStore(store).get(key); req.onsuccess = () => res(req.result || null); req.onerror = () => res(null); } catch (e) { res(null); } }); }
  async function idbPut(store, obj) { const db = await openDb(); if (!db) return; return new Promise(res => { try { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(obj); tx.oncomplete = () => res(); tx.onerror = () => res(); } catch (e) { res(); } }); }
  async function idbDelete(store, key) { const db = await openDb(); if (!db) return; return new Promise(res => { try { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).delete(key); tx.oncomplete = () => res(); tx.onerror = () => res(); } catch (e) { res(); } }); }

  const VaultCrypto = {
    async deriveKey(pass, salt) {
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), { name: 'PBKDF2' }, false, ['deriveKey']);
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    },
    toB64(b) { let s = ''; b.forEach(x => { s += String.fromCharCode(x); }); return btoa(s); },
    fromB64(str) { const bin = atob(str), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; },
    async encryptObject(obj, pass) {
      const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.deriveKey(pass, salt), new TextEncoder().encode(JSON.stringify(obj))));
      return JSON.stringify({ v: 1, alg: 'AES-GCM-256', salt: this.toB64(salt), iv: this.toB64(iv), ct: this.toB64(ct) });
    },
    async decryptObject(str, pass) {
      const p = typeof str === 'string' ? JSON.parse(str) : str;
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: this.fromB64(p.iv) }, await this.deriveKey(pass, this.fromB64(p.salt)), this.fromB64(p.ct));
      return JSON.parse(new TextDecoder().decode(pt));
    }
  };

  async function postGas(payload, opts) {
    const o = opts || {};
    const timeoutMs = o.timeoutMs || 25000;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const bodyStr = JSON.stringify(payload);
      const fetchOpts = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: bodyStr };
      if (ctrl) fetchOpts.signal = ctrl.signal;
      if (o.keepalive && bodyStr.length < 60000) fetchOpts.keepalive = true;
      const res = await fetch(window.APP_CONFIG.SCRIPT_URL.trim(), fetchOpts);
      const text = await res.text();
      let json;
      try { json = JSON.parse(text); } catch (e) { throw new Error('Respuesta inesperada del servidor. Revisá Apps Script.'); }
      if (!json.ok) { const err = new Error(json.error || 'Error en la operación.'); if (json.code) err.code = json.code; throw err; }
      if (json.session_token) setSessionToken(json.session_token, json.session_expires_at || '');
      return json;
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('Tiempo de espera agotado al conectar con el servidor. Verificá tu conexión y volvé a intentar.');
      throw err;
    } finally { if (timer) clearTimeout(timer); }
  }

  function clinicianAuthPayload() { const p = {}; if (sessionToken) p.session_token = sessionToken; if (idToken) p.id_token = idToken; return p; }

  function buildDemoCatalog() {
    const synth = (prefix, count, size) => {
      const blocks = [];
      for (let i = 1; i <= count; i += size) {
        const end = Math.min(count, i + size - 1), items = [];
        for (let k = i; k <= end; k++) items.push({ id: 'i' + k, num: k, text: `${prefix} — Ítem ${k} (texto completo en tu Google Sheet privada).` });
        blocks.push({ id: 'b' + Math.ceil(i / size), title: `Bloque ${Math.ceil(i / size)} (ítems ${i} a ${end})`, items });
      }
      return blocks;
    };
    const defs = [
      { scale_id: 'gad7', version: '1.2', titulo: 'GAD-7 — Ansiedad Generalizada', titulo_corto: 'GAD-7', grupo: 'Ansiedad', rol_destinatario: 'Paciente', orden: 10, scale_type: 'likert_0_3', legend_text: '0 = Nunca · 1 = Varios días · 2 = Más de la mitad · 3 = Casi todos los días', instrucciones: 'En las últimas 2 semanas...', blocks: synth('GAD-7', 7, 7), extra_fields: [] },
      { scale_id: 'phq9', version: '1.2', titulo: 'PHQ-9 — Depresión', titulo_corto: 'PHQ-9', grupo: 'Depresión', rol_destinatario: 'Paciente', orden: 20, scale_type: 'likert_0_3', legend_text: '0 = Nunca · 1 = Varios días · 2 = Más de la mitad · 3 = Casi todos los días', instrucciones: 'En las últimas 2 semanas...', blocks: synth('PHQ-9', 9, 9), extra_fields: [{ id: 'impacto', label: 'Impacto funcional:', type: 'select', options: ['Nada difícil', 'Algo difícil', 'Muy difícil', 'Extremadamente difícil'] }] },
      { scale_id: 'isi', version: '1.2', titulo: 'ISI — Índice de Gravedad del Insomnio', titulo_corto: 'ISI', grupo: 'Sueño y cronotipo', rol_destinatario: 'Paciente', orden: 30, scale_type: 'isi_0_4', legend_text: '0 = Ninguno · 1 = Leve · 2 = Moderado · 3 = Grave · 4 = Muy grave', instrucciones: 'Últimas 2 semanas...', blocks: synth('ISI', 7, 7), extra_fields: [] },
      { scale_id: 'asrs_v11', version: '1.2', titulo: 'ASRS v1.1 — Autorreporte TDAH Adultos (OMS)', titulo_corto: 'ASRS v1.1', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 39, etapa_requerida: 'actual', scale_type: 'likert_0_4', option_labels: ['Nunca', 'Rara vez', 'A veces', 'A menudo', 'Muy a menudo'], legend_text: '0 = Nunca · 1 = Rara vez · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Últimos 6 meses...', blocks: synth('ASRS v1.1', 18, 6), extra_fields: [] },
      { scale_id: 'baars_infancia', version: '1.2', titulo: 'BAARS-IV — Infancia (5 a 12 años)', titulo_corto: 'BAARS Infancia', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 40, etapa_requerida: 'infancia', scale_type: 'likert_1_4', legend_text: '1 = Nunca o casi nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Entre 5 y 12 años...', blocks: synth('BAARS Infancia', 18, 6), extra_fields: [{ id: 'ambitos', label: 'Ámbitos afectados:', type: 'checkboxes', options: ['Escuela', 'Hogar', 'Relaciones sociales'] }] },
      { scale_id: 'baars_actual', version: '1.2', titulo: 'BAARS-IV — Actual y SCT (últimos 6 meses)', titulo_corto: 'BAARS Actual', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 41, etapa_requerida: 'actual', scale_type: 'likert_1_4', legend_text: '1 = Nunca o casi nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Últimos 6 meses...', blocks: synth('BAARS Actual', 27, 9), extra_fields: [{ id: 'edad_inicio', label: 'Edad de inicio:', type: 'age_input', allow_unknown: false }, { id: 'ambitos', label: 'Ámbitos:', type: 'checkboxes', options: ['Trabajo', 'Estudio', 'Hogar', 'Relaciones sociales'] }] },
      { scale_id: 'bdefs_lf', version: '1.2', titulo: 'BDEFS-LF — Funciones Ejecutivas', titulo_corto: 'BDEFS-LF', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 42, etapa_requerida: 'actual', scale_type: 'likert_1_4', legend_text: '1 = Nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Últimos 6 meses...', blocks: synth('BDEFS-LF', 89, 7), extra_fields: [] },
      { scale_id: 'bfis_lf', version: '1.2', titulo: 'BFIS-LF — Deterioro Funcional', titulo_corto: 'BFIS-LF', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 43, etapa_requerida: 'actual', scale_type: 'bfis_0_9_no', legend_text: '0 = Sin dificultad · 5 = Moderada · 9 = Severa · NO = No corresponde', instrucciones: 'Últimos 6 meses...', blocks: synth('BFIS-LF', 15, 5), extra_fields: [] },
      { scale_id: 'aci_cds', version: '1.2', titulo: 'ACI — Inventario de Concentración (CDS)', titulo_corto: 'ACI (CDS)', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 44, etapa_requerida: 'actual', scale_type: 'likert_0_3', legend_text: '0 = Nunca · 1 = A veces · 2 = A menudo · 3 = Muy a menudo', instrucciones: 'Últimos 6 meses...', blocks: synth('ACI', 16, 8), extra_fields: [] },
      { scale_id: 'wurs25', version: '1.2', titulo: 'WURS-25 — Escala Retrospectiva de Wender Utah', titulo_corto: 'WURS-25', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 44.5, etapa_requerida: 'infancia', scale_type: 'likert_0_4', option_labels: ['Nada', 'Levemente', 'Moderadamente', 'Bastante', 'Mucho'], legend_text: '0 = Nada · 1 = Levemente · 2 = Moderadamente · 3 = Bastante · 4 = Mucho', instrucciones: 'En tu infancia...', blocks: synth('WURS-25', 25, 5), extra_fields: [] },
      { scale_id: 'baars_infancia_allegado', version: '1.2', titulo: 'BAARS-IV Infancia — Allegado', titulo_corto: 'BAARS Infancia (All.)', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Allegado', orden: 45, etapa_requerida: 'infancia', scale_type: 'likert_1_4', legend_text: '1 = Nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Infancia 5–12 años...', blocks: synth('BAARS Inf. (All.)', 18, 6), extra_fields: [{ id: 'ambitos', label: 'Ámbitos:', type: 'checkboxes', options: ['Escuela', 'Hogar', 'Relaciones sociales'] }] },
      { scale_id: 'baars_actual_allegado', version: '1.2', titulo: 'BAARS-IV Actual — Allegado', titulo_corto: 'BAARS Actual (All.)', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Allegado', orden: 46, etapa_requerida: 'actual', scale_type: 'likert_1_4', legend_text: '1 = Nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Últimos 6 meses...', blocks: synth('BAARS Act. (All.)', 27, 9), extra_fields: [{ id: 'edad_inicio', label: 'Edad de inicio:', type: 'age_input', allow_unknown: true }, { id: 'ambitos', label: 'Ámbitos:', type: 'checkboxes', options: ['Trabajo', 'Estudio', 'Hogar', 'Relaciones sociales'] }] },
      { scale_id: 'bdefs_lf_allegado', version: '1.2', titulo: 'BDEFS-LF — Allegado', titulo_corto: 'BDEFS-LF (All.)', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Allegado', orden: 47, etapa_requerida: 'actual', scale_type: 'likert_1_4', legend_text: '1 = Nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Últimos 6 meses...', blocks: synth('BDEFS (All.)', 89, 7), extra_fields: [] },
      { scale_id: 'bfis_lf_allegado', version: '1.2', titulo: 'BFIS-LF — Allegado', titulo_corto: 'BFIS-LF (All.)', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Allegado', orden: 48, etapa_requerida: 'actual', scale_type: 'bfis_0_9_no', legend_text: '0 = Sin dificultad · 5 = Moderada · 9 = Severa · NO = No corresponde', instrucciones: 'Últimos 6 meses...', blocks: synth('BFIS (All.)', 15, 5), extra_fields: [] },
      { scale_id: 'mdq', version: '1.2', titulo: 'MDQ — Cuestionario de Trastornos del Ánimo', titulo_corto: 'MDQ', grupo: 'Trastorno bipolar', rol_destinatario: 'Paciente', orden: 50, scale_type: 'yes_no', legend_text: 'Sí o No', instrucciones: '¿Alguna vez hubo un período...?', blocks: synth('MDQ', 13, 7), extra_fields: [{ id: 'p2', label: 'Concurrencia:', type: 'select', options: ['Sí', 'No'] }, { id: 'p3', label: 'Impacto:', type: 'select', options: ['Ningún problema', 'Problema menor', 'Problema moderado', 'Problema serio'] }] },
      { scale_id: 'hcl32', version: '1.2', titulo: 'HCL-32 — Lista de Hipomanía', titulo_corto: 'HCL-32', grupo: 'Trastorno bipolar', rol_destinatario: 'Paciente', orden: 51, scale_type: 'yes_no', legend_text: 'Sí o No en períodos de ánimo alto', instrucciones: 'En períodos de ánimo elevado...', blocks: synth('HCL-32', 32, 8), extra_fields: [{ id: 'duracion', label: 'Duración:', type: 'select', options: ['1 día', '2 a 3 días', '4 a 7 días', 'Más de 1 semana'] }] },
      { scale_id: 'bsds', version: '1.3', titulo: 'BSDS — Escala Diagnóstica del Espectro Bipolar', titulo_corto: 'BSDS', grupo: 'Trastorno bipolar', rol_destinatario: 'Paciente', orden: 52, scale_type: 'bsds_narrative', legend_text: 'Marcá las afirmaciones que describen tu experiencia', instrucciones: 'Tildá cada frase que se aplique a vos y elegí el ajuste final.', blocks: synth('BSDS', 19, 10), extra_fields: [{ id: 'ajuste_global', label: 'Ajuste global:', type: 'select', options: ['Me describe muy bien o casi a la perfección (+6)', 'Me describe bastante bien (+4)', 'Me describe en cierta medida (+2)', 'No me describe en absoluto (+0)'] }] },
      { scale_id: 'raads14', version: '1.3', titulo: 'RAADS-14 Screen — Tamizaje de Autismo en Adultos', titulo_corto: 'RAADS-14', grupo: 'Espectro autista (TEA / CEA)', rol_destinatario: 'Paciente', orden: 60, scale_type: 'raads_0_3', legend_text: '0 = Nunca · 1 = Solo <16 · 2 = Solo ahora · 3 = Ahora y de joven', instrucciones: 'A lo largo de tu vida...', blocks: synth('RAADS-14', 14, 7), extra_fields: [] },
      { scale_id: 'aq50', version: '1.3', titulo: 'AQ-50 — Cociente del Espectro Autista', titulo_corto: 'AQ-50', grupo: 'Espectro autista (TEA / CEA)', rol_destinatario: 'Paciente', orden: 61, scale_type: 'aq_4', legend_text: '1 = Totalmente de acuerdo · 4 = Totalmente en desacuerdo', instrucciones: 'Indicá tu grado de acuerdo...', blocks: synth('AQ-50', 50, 10), extra_fields: [] },
      { scale_id: 'raads_r', version: '1.3', titulo: 'RAADS-R — Escala Diagnóstica de Autismo Revisada', titulo_corto: 'RAADS-R', grupo: 'Espectro autista (TEA / CEA)', rol_destinatario: 'Paciente', orden: 62, scale_type: 'raads_0_3', legend_text: '0 = Nunca · 1 = Solo <16 · 2 = Solo ahora · 3 = Ahora y de joven', instrucciones: 'A lo largo de tu vida...', blocks: synth('RAADS-R', 80, 10), extra_fields: [] },
      { scale_id: 'cat_q', version: '1.3', titulo: 'CAT-Q — Rasgos de Camuflaje Autista', titulo_corto: 'CAT-Q', grupo: 'Espectro autista (TEA / CEA)', rol_destinatario: 'Paciente', orden: 63, scale_type: 'likert_1_7', legend_text: '1 = Totalmente en desacuerdo · 7 = Totalmente de acuerdo', instrucciones: 'Interacciones sociales...', blocks: synth('CAT-Q', 25, 5), extra_fields: [] },
      { scale_id: 'msi_bpd', version: '1.3', titulo: 'MSI-BPD — Tamizaje McLean para TLP', titulo_corto: 'MSI-BPD', grupo: 'Tamizajes diferenciales', rol_destinatario: 'Paciente', orden: 70, scale_type: 'yes_no', legend_text: 'Sí o No', instrucciones: 'Respondé Sí o No...', blocks: synth('MSI-BPD', 10, 5), extra_fields: [] },
      { scale_id: 'pcl5', version: '1.3', titulo: 'PCL-5 — Lista de Verificación de TEPT (DSM-5)', titulo_corto: 'PCL-5', grupo: 'Trauma y regulación emocional', rol_destinatario: 'Paciente', orden: 71, scale_type: 'likert_0_4', option_labels: ['Nada', 'Un poco', 'Moderadamente', 'Bastante', 'Extremadamente'], legend_text: '0 = Nada · 4 = Extremadamente', instrucciones: 'Durante el último mes...', blocks: synth('PCL-5', 20, 5), extra_fields: [] },
      { scale_id: 'audit', version: '1.4', titulo: 'AUDIT — Consumo de Alcohol (OMS)', titulo_corto: 'AUDIT', grupo: 'Tamizajes diferenciales', rol_destinatario: 'Paciente', orden: 72, scale_type: 'likert_0_4', legend_text: '0 a 4 según frecuencia / cantidad', instrucciones: 'Durante el último año...', blocks: synth('AUDIT', 10, 5), extra_fields: [] },
      { scale_id: 'gsq', version: '1.4', titulo: 'GSQ — Cuestionario Sensorial de Glasgow', titulo_corto: 'GSQ', grupo: 'Espectro autista (TEA / CEA)', rol_destinatario: 'Paciente', orden: 64, scale_type: 'likert_0_4', legend_text: '0 = Nunca · 4 = Siempre', instrucciones: 'Perfil sensorial...', blocks: synth('GSQ', 42, 6), extra_fields: [] },
      { scale_id: 'ocir', version: '1.4', titulo: 'OCI-R — Inventario Obsesivo-Compulsivo Revisado', titulo_corto: 'OCI-R', grupo: 'TOC', rol_destinatario: 'Paciente', orden: 55, scale_type: 'likert_0_4', legend_text: '0 = Nada · 4 = Extremadamente', instrucciones: 'Último mes...', blocks: synth('OCI-R', 18, 9), extra_fields: [] },
      { scale_id: 'spin', version: '1.4', titulo: 'SPIN — Inventario de Fobia Social', titulo_corto: 'SPIN', grupo: 'Ansiedad', rol_destinatario: 'Paciente', orden: 46, scale_type: 'likert_0_4', legend_text: '0 = Nada · 4 = Extremadamente', instrucciones: 'Última semana...', blocks: synth('SPIN', 17, 9), extra_fields: [] },
      { scale_id: 'pdss_sr', version: '1.4', titulo: 'PDSS-SR — Gravedad del Trastorno de Pánico', titulo_corto: 'PDSS-SR', grupo: 'Ansiedad', rol_destinatario: 'Paciente', orden: 47, scale_type: 'likert_0_4', legend_text: '0 a 4', instrucciones: 'Última semana...', blocks: synth('PDSS-SR', 7, 7), extra_fields: [] },
      { scale_id: 'itq', version: '1.4', titulo: 'ITQ — Cuestionario Internacional de Trauma (CIE-11)', titulo_corto: 'ITQ', grupo: 'Trauma y regulación emocional', rol_destinatario: 'Paciente', orden: 73, scale_type: 'likert_0_4', legend_text: '0 = Nada · 4 = Extremadamente', instrucciones: 'Último mes...', blocks: synth('ITQ', 18, 9), extra_fields: [] },
      { scale_id: 'ders_sf', version: '1.4', titulo: 'DERS-SF — Dificultades en la Regulación Emocional', titulo_corto: 'DERS-SF', grupo: 'Trauma y regulación emocional', rol_destinatario: 'Paciente', orden: 74, scale_type: 'likert_1_5', legend_text: '1 = Casi nunca · 5 = Casi siempre', instrucciones: 'Vida cotidiana...', blocks: synth('DERS-SF', 18, 9), extra_fields: [] },
      { scale_id: 'dast10', version: '1.4', titulo: 'DAST-10 — Consumo de Sustancias (No Alcohol)', titulo_corto: 'DAST-10', grupo: 'Tamizajes diferenciales', rol_destinatario: 'Paciente', orden: 75, scale_type: 'yes_no', legend_text: 'Sí o No', instrucciones: 'Últimos 12 meses...', blocks: synth('DAST-10', 10, 5), extra_fields: [] },
      { scale_id: 'rmeq', version: '1.4', titulo: 'rMEQ — Cronotipo', titulo_corto: 'rMEQ', grupo: 'Sueño y cronotipo', rol_destinatario: 'Paciente', orden: 49, scale_type: 'likert_1_5', legend_text: 'Ritmo biológico', instrucciones: 'Cronotipo...', blocks: synth('rMEQ', 5, 5), extra_fields: [] },
      { scale_id: 'ess', version: '1.4', titulo: 'Epworth (ESS) — Somnolencia Diurna', titulo_corto: 'Epworth (ESS)', grupo: 'Sueño y cronotipo', rol_destinatario: 'Paciente', orden: 50, scale_type: 'likert_0_3', legend_text: '0 = Nunca · 3 = Alta probabilidad', instrucciones: 'Situaciones cotidianas...', blocks: synth('ESS', 8, 8), extra_fields: [] },
      { scale_id: 'bes', version: '1.4', titulo: 'BES — Escala de Atracones Alimentarios', titulo_corto: 'BES', grupo: 'Tamizajes diferenciales', rol_destinatario: 'Paciente', orden: 76, scale_type: 'likert_0_3', legend_text: '0 a 3', instrucciones: 'Relación con la comida...', blocks: synth('BES', 16, 8), extra_fields: [] },
      { scale_id: 'salsex', version: '1.4', titulo: 'PRSexDQ-SALSEX — Disfunción Sexual por Psicofármacos', titulo_corto: 'SALSEX', grupo: 'Seguimiento psicofarmacológico', rol_destinatario: 'Paciente', orden: 80, scale_type: 'likert_0_3', legend_text: '0 a 3', instrucciones: 'Medicación actual...', blocks: synth('SALSEX', 7, 7), extra_fields: [] },
      { scale_id: 'fibser', version: '1.4', titulo: 'FIBSER — Efectos Adversos de la Medicación', titulo_corto: 'FIBSER', grupo: 'Seguimiento psicofarmacológico', rol_destinatario: 'Paciente', orden: 81, scale_type: 'likert_0_5', legend_text: '0 a 6', instrucciones: 'Última semana...', blocks: synth('FIBSER', 3, 3), extra_fields: [] },
      { scale_id: 'who5', version: '1.4', titulo: 'WHO-5 — Índice de Bienestar (OMS)', titulo_corto: 'WHO-5', grupo: 'Seguimiento psicofarmacológico', rol_destinatario: 'Paciente', orden: 82, scale_type: 'likert_0_5', legend_text: '0 a 5', instrucciones: 'Últimas 2 semanas...', blocks: synth('WHO-5', 5, 5), extra_fields: [] }
    ];
    return defs.map(d => ({ ...d, activo_por_defecto: false, definicion: d }));
  }

  function buildDemoInterviews() {
    const mkCrit = (prefix, count) => Array.from({ length: count }, (_, i) => ({ id: prefix + (i + 1), dsm_code: (prefix === 'A' ? 'A1' : 'A2') + String.fromCharCode(97 + i), pregunta: `Criterio ${prefix}${i + 1} (texto en Diva5.gs).`, resumen_corto: `Criterio ${prefix}${i + 1}`, adulto: ['Ejemplo adulto 1'], infancia: ['Ejemplo infancia 1'] }));
    return [
      { instrumento_id: 'diva5', version: '1.0', tipo_motor: 'diva5', titulo: 'DIVA-5 — Entrevista Diagnóstica del TDAH en Adultos', titulo_corto: 'DIVA-5', grupo: 'TDAH y Desconexión Cognitiva', modalidad: 'Heteroadministrada', instrucciones_previas: 'Evaluar edad adulta (≥6 m) e infancia (5–12 a).', parte1_inatencion: mkCrit('A', 9), parte2_hiperactividad: mkCrit('HI', 9), parte3_disfuncion: [{ id: 'trabajo_educacion', titulo_adulto: 'Trabajo', titulo_infancia: 'Educación', adulto: ['Ejemplo'], infancia: ['Ejemplo'] }], diagnosticos_dsm5: [{ code: 'NO', label: 'No cumple criterios' }, { code: '314.01C', label: '314.01 — TDAH combinado' }, { code: '314.00', label: '314.00 — TDAH inatento' }] },
      { instrumento_id: 'cssrs', version: '1.0', tipo_motor: 'cssrs', titulo: 'C-SSRS — Escala Columbia (Screener)', titulo_corto: 'C-SSRS', grupo: 'Depresión', modalidad: 'Heteroadministrada', instrucciones_previas: 'Último mes (Q1–Q5) y conducta (Q6).', preguntas_ideacion: [{ id: 'q1', num: 1, titulo: 'Deseo de muerte', texto: '¿Deseó estar muerto/a?' }, { id: 'q2', num: 2, titulo: 'Ideación activa', texto: '¿Tuvo pensamientos de matarse?' }, { id: 'q3', num: 3, titulo: 'Con método', texto: '¿Pensó cómo hacerlo?' }, { id: 'q4', num: 4, titulo: 'Con intención', texto: '¿Tuvo intención de actuar?' }, { id: 'q5', num: 5, titulo: 'Con plan específico', texto: '¿Elaboró un plan específico?' }], pregunta_conducta: { id_vida: 'q6_vida', id_3m: 'q6_3m', titulo: 'Conducta suicida', texto_vida: '¿Alguna vez realizó conducta suicida?', texto_3m: '¿En los últimos 3 meses?' } },
      { instrumento_id: 'madrs', version: '1.0', tipo_motor: 'rubric', titulo: 'MADRS — Escala de Depresión', titulo_corto: 'MADRS', grupo: 'Depresión', modalidad: 'Heteroadministrada', max_total: 60, instrucciones_previas: 'Puntuar 0 a 6 (última semana).', items: Array.from({ length: 10 }, (_, i) => ({ id: 'i' + (i + 1), num: i + 1, titulo: `Ítem MADRS ${i + 1}`, desc: 'Texto en Entrevistas_Animo.gs.', max: 6, anchors: { '0': 'Ausente', '2': 'Leve', '4': 'Moderado', '6': 'Grave' } })) },
      { instrumento_id: 'ymrs', version: '1.0', tipo_motor: 'rubric', titulo: 'YMRS — Escala de Manía de Young', titulo_corto: 'YMRS', grupo: 'Trastorno bipolar', modalidad: 'Heteroadministrada', max_total: 60, instrucciones_previas: 'Últimas 48 horas y observación clínica.', items: Array.from({ length: 11 }, (_, i) => { const is8 = [5, 6, 8, 9].indexOf(i + 1) !== -1; return { id: 'i' + (i + 1), num: i + 1, titulo: `Ítem YMRS ${i + 1}`, desc: 'Texto en Entrevistas_Animo.gs.', max: is8 ? 8 : 4, anchors: is8 ? { '0': 'Ausente', '4': 'Moderado', '8': 'Extremo' } : { '0': 'Ausente', '2': 'Moderado', '4': 'Extremo' } }; }) },
      { instrumento_id: 'bipolarity_index', version: '1.0', tipo_motor: 'bi', titulo: 'Bipolarity Index (BI)', titulo_corto: 'Bipolarity Index', grupo: 'Trastorno bipolar', modalidad: 'Heteroadministrada', instrucciones_previas: 'Elegí la opción de mayor puntaje por dominio (0–20).', dominios: ['episodio', 'inicio', 'curso', 'respuesta', 'familia'].map((k, idx) => ({ id: k, num: idx + 1, titulo: `${idx + 1}. Dominio ${k} (0–20)`, opciones: [{ v: 20, l: '20 pts' }, { v: 15, l: '15 pts' }, { v: 10, l: '10 pts' }, { v: 5, l: '5 pts' }, { v: 0, l: '0 pts' }] })) },
      { instrumento_id: 'ybocs', version: '1.0', tipo_motor: 'rubric', titulo: 'Y-BOCS — Escala de Obsesiones y Compulsiones', titulo_corto: 'Y-BOCS', grupo: 'TOC', modalidad: 'Heteroadministrada', max_total: 40, instrucciones_previas: 'Evaluar última semana (0 a 4 por ítem).', items: Array.from({ length: 10 }, (_, i) => ({ id: 'i' + (i + 1), num: i + 1, titulo: `Ítem Y-BOCS ${i + 1}`, desc: 'Texto en Entrevistas_Complementarias.gs.', max: 4, anchors: { '0': 'Ninguno', '2': 'Moderado', '4': 'Extremo' } })) },
      { instrumento_id: 'fast', version: '1.0', tipo_motor: 'rubric', titulo: 'FAST — Prueba Breve de Funcionamiento', titulo_corto: 'FAST', grupo: 'Trastorno bipolar', modalidad: 'Heteroadministrada', max_total: 72, instrucciones_previas: 'Últimos 15 días (0 a 3 por ítem).', items: Array.from({ length: 24 }, (_, i) => ({ id: 'i' + (i + 1), num: i + 1, titulo: `Ítem FAST ${i + 1}`, desc: 'Texto en Entrevistas_Complementarias.gs.', max: 3, anchors: { '0': 'Sin dificultad', '1': 'Leve', '2': 'Moderada', '3': 'Grave' } })) }
    ];
  }

  function makeDemoResp(count, pattern) { const o = {}; for (let i = 1; i <= count; i++) o['i' + i] = pattern[(i - 1) % pattern.length]; return o; }

  async function getDemoStore() {
    const saved = await idbGet('kv', 'demo_store_v140');
    if (saved && saved.data) return saved.data;
    const init = {
      pacientes: [{ paciente_id: 'P-2026-001', anio_nacimiento: 1991, fecha_nacimiento: '1991-04-18', sexo: 'Masculino', baremo_bdefs: 'Masculino', identidad_genero: 'Varón', notas_clinicas: 'Demo v1.2.0 con enlace multi-allegado (Pareja + Madre) y nuevas escalas.', activo: 'TRUE', creado_en: '2026-05-10T14:00:00Z' }],
      asignaciones: [
        { token: 'demo-pac-t1', paciente_id: 'P-2026-001', rol: 'Paciente', vinculo: '', escalas: ['asrs_v11', 'baars_infancia', 'baars_actual', 'bdefs_lf', 'bfis_lf', 'aci_cds', 'wurs25', 'gad7', 'mdq', 'hcl32', 'bsds', 'isi', 'phq9'], estado: 'Enviado', creado_en: '2026-05-10T14:05:00Z', actualizado_en: '2026-05-12T18:30:00Z', enviado_en: '2026-05-12T18:30:00Z', notas_asignacion: 'Evaluación inicial v1.2', max_respuestas: '', cerrada: false },
        { token: 'demo-multi-all', paciente_id: 'P-2026-001', rol: 'Allegado', vinculo: '', escalas: ['baars_infancia_allegado', 'baars_actual_allegado', 'bdefs_lf_allegado', 'bfis_lf_allegado'], estado: 'Activa (2)', creado_en: '2026-05-13T10:00:00Z', actualizado_en: '2026-05-14T15:00:00Z', enviado_en: '2026-05-14T15:00:00Z', notas_asignacion: 'Enlace compartido multi-allegado', max_respuestas: 4, cerrada: false }
      ],
      respuestas: [
        {
          token: 'demo-pac-t1', sub_token: 'demo-pac-t1', etapa_conocimiento: 'ambas', paciente_id: 'P-2026-001', rol: 'Paciente', vinculo: '', fecha_envio: '2026-05-12T18:30:00Z', versiones: {},
          respuestas: {
            asrs_v11: makeDemoResp(18, [3, 4, 3, 4, 2, 3, 3, 3, 2]), wurs25: makeDemoResp(25, [3, 2, 1, 3, 2]),
            baars_infancia: { ...makeDemoResp(18, [3, 4, 3, 2, 4, 3, 3, 2, 3]), ambitos: ['Escuela', 'Hogar'] },
            baars_actual: { ...makeDemoResp(27, [4, 3, 4, 3, 2, 3, 4, 3, 2]), edad_inicio: '7', ambitos: ['Trabajo', 'Hogar'] },
            bdefs_lf: makeDemoResp(89, [3, 4, 3, 2, 3, 4, 2]), bfis_lf: { i1: 6, i2: 7, i3: 8, i4: 3, i5: 2, i6: 'NO', i7: 7, i8: 5, i9: 8, i10: 4, i11: 2, i12: 8, i13: 5, i14: 6, i15: 'NO' },
            aci_cds: makeDemoResp(16, [2, 1, 3, 2, 2, 1, 2, 3]), gad7: makeDemoResp(7, [2, 1, 2, 1, 1, 2, 1]),
            phq9: { ...makeDemoResp(9, [1, 1, 2, 1, 0, 1, 1, 0, 0]), impacto: 'Algo difícil' }, isi: makeDemoResp(7, [2, 1, 2, 2, 2, 1, 2]),
            mdq: { ...makeDemoResp(13, ['No', 'No', 'Sí', 'No', 'No']), p2: 'No', p3: 'Problema menor', p4: 'No', p5: 'No' },
            hcl32: { ...makeDemoResp(32, ['Sí', 'No', 'No', 'Sí', 'No']), duracion: '2 a 3 días' },
            bsds: { ...makeDemoResp(19, [1, 0, 0, 1, 0]), ajuste_global: 'Me describe en cierta medida (+2)' }
          },
          comentarios: { 'baars_actual.i6': 'Me cuesta mucho arrancar con tareas largas.' }, metadatos: { demo: true }
        },
        {
          token: 'demo-multi-all', sub_token: 'demo-sub-pareja', etapa_conocimiento: 'actual', paciente_id: 'P-2026-001', rol: 'Allegado', vinculo: 'Pareja', fecha_envio: '2026-05-14T11:00:00Z', versiones: {},
          respuestas: { baars_actual_allegado: { ...makeDemoResp(27, [4, 4, 4, 3, 3, 3, 4, 3, 2]), edad_inicio: 'No sé', ambitos: ['Trabajo', 'Hogar'] }, bdefs_lf_allegado: makeDemoResp(89, [4, 4, 3, 3, 3, 3, 2]), bfis_lf_allegado: { i1: 7, i2: 8, i3: 7, i4: 3, i5: 3, i6: 'NO', i7: 'NO', i8: 6, i9: 8, i10: 5, i11: 2, i12: 8, i13: 4, i14: 5, i15: 'NO' } },
          comentarios: { 'baars_actual_allegado.i6': 'Posterga trámites importantes por semanas.' }, metadatos: { demo: true }
        },
        {
          token: 'demo-multi-all', sub_token: 'demo-sub-madre', etapa_conocimiento: 'ambas', paciente_id: 'P-2026-001', rol: 'Allegado', vinculo: 'Madre', fecha_envio: '2026-05-14T15:00:00Z', versiones: {},
          respuestas: { baars_infancia_allegado: { ...makeDemoResp(18, [4, 3, 4, 3, 4, 3, 3, 3, 3]), ambitos: ['Escuela', 'Hogar'] }, baars_actual_allegado: { ...makeDemoResp(27, [3, 3, 3, 3, 2, 4, 3, 2, 2]), edad_inicio: '6', ambitos: ['Trabajo', 'Hogar'] }, bdefs_lf_allegado: makeDemoResp(89, [3, 3, 3, 2, 3, 3, 2]), bfis_lf_allegado: { i1: 5, i2: 6, i3: 7, i4: 2, i5: 2, i6: 'NO', i7: 6, i8: 5, i9: 7, i10: 4, i11: 1, i12: 7, i13: 3, i14: 5, i15: 'NO' } },
          comentarios: { 'baars_actual_allegado.i6': 'Desde chico dejaba la tarea para última hora.' }, metadatos: { demo: true }
        }
      ],
      evaluaciones_clinicas: [{ eval_id: 'cgi_demo_1', paciente_id: 'P-2026-001', fecha: '2026-05-15', cgi_s: 4, cgi_i: '', notas: 'Inicio de seguimiento.', creado_en: '2026-05-15T15:00:00Z' }],
      entrevistas_clinicas: [], vault: null
    };
    await idbPut('kv', { key: 'demo_store_v140', data: init });
    return init;
  }
  async function saveDemoStore(store) { await idbPut('kv', { key: 'demo_store_v140', data: store }); }

  function mergeDrafts(s, l) {
    const ss = s || { respuestas: {}, comentarios: {}, metadatos: {} }, ll = l || { respuestas: {}, comentarios: {}, metadatos: {} };
    const sMeta = ss.metadatos || {}, lMeta = ll.metadatos || {};
    const sUpd = Date.parse(sMeta.updated_at || '') || 0, lUpd = Date.parse(lMeta.updated_at || '') || 0;
    const sItemTs = (sMeta.item_ts && typeof sMeta.item_ts === 'object') ? sMeta.item_ts : {};
    const lItemTs = (lMeta.item_ts && typeof lMeta.item_ts === 'object') ? lMeta.item_ts : {};
    const mr = {}, mergedItemTs = { ...sItemTs };
    new Set([...Object.keys(ss.respuestas || {}), ...Object.keys(ll.respuestas || {})]).forEach(sid => {
      const sr = (ss.respuestas && ss.respuestas[sid]) || {}, lr = (ll.respuestas && ll.respuestas[sid]) || {}, out = { ...sr };
      Object.keys(lr).forEach(k => {
        const keyTs = sid + '.' + k, tsS = Number(sItemTs[keyTs] || sUpd || 0), tsL = Number(lItemTs[keyTs] || lUpd || 0);
        if (sr[k] === undefined || sr[k] === '' || tsL >= tsS) { out[k] = lr[k]; if (tsL) mergedItemTs[keyTs] = tsL; }
      });
      mr[sid] = out;
    });
    const mc = lUpd >= sUpd ? { ...(ss.comentarios || {}), ...(ll.comentarios || {}) } : { ...(ll.comentarios || {}), ...(ss.comentarios || {}) };
    const mm = lUpd >= sUpd ? { ...sMeta, ...lMeta } : { ...lMeta, ...sMeta };
    mm.item_ts = mergedItemTs;
    return { respuestas: mr, comentarios: mc, metadatos: mm };
  }
  function demoFilterStage(scales, etapa) {
    if (!etapa || etapa === 'ambas') return scales;
    if (etapa === 'actual') return scales.filter(s => s.etapa_requerida !== 'infancia');
    if (etapa === 'infancia') return scales.filter(s => s.etapa_requerida === 'infancia');
    return scales;
  }

  return {
    isDemoMode, setIdToken, setSessionToken, clearAllAuth, hasStoredAuth, getSessionExpiresAt,
    getLocalInformantSessions, saveLocalInformantSession, VaultCrypto, DEFAULT_PREFS, DEFAULT_CRISIS_MSG, getPrefs, savePrefs, formatInvitation, copyText,
    getRememberedVaultPassAsync, setRememberedVaultPassAsync, hasRememberedVaultPass, getPatientFontStep, setPatientFontStep, parseVaultEntry, formatVaultDisplay, formatVaultSortKey,
    DEFAULT_SCALE_ORDER, DEFAULT_SCALE_PACKAGES, DEFAULT_REPORT_CONFIG, getReportConfig, getScalePackages, saveReportConfigLocal, getSignatureLocal, saveSignatureLocal, checkForAppUpdate,
    idbGet, idbPut, idbDelete,

    async patientLoad(token, subToken) {
      const local = await idbGet('drafts', subToken || token);
      if (isDemoMode()) {
        const st = await getDemoStore(), asig = st.asignaciones.find(a => a.token === token);
        if (!asig) throw new Error('Enlace no encontrado en modo demostración.');
        const cat = buildDemoCatalog(), scales = asig.escalas.map(sid => { const c = cat.find(x => x.scale_id === sid); return c ? c.definicion : null; }).filter(Boolean);
        if (asig.rol === 'Allegado') {
          if (subToken) {
            const r = st.respuestas.find(x => x.sub_token === subToken);
            if (r) {
              if (r.fecha_envio) return { ok: true, locked: true, estado: 'Enviado', enviado_en: r.fecha_envio, rol: 'Allegado', vinculo: r.vinculo };
              return { ok: true, locked: false, needs_onboarding: false, sub_token: subToken, crisis_msg: getPrefs().crisisMsg, assignment: { ...asig, vinculo: r.vinculo, etapa_conocimiento: r.etapa_conocimiento }, scales: demoFilterStage(scales, r.etapa_conocimiento), draft: mergeDrafts({ respuestas: r.respuestas, comentarios: r.comentarios, metadatos: r.metadatos }, local ? local.draft : null) };
            }
          }
          if (asig.cerrada) return { ok: true, locked: true, closed_invitation: true, rol: 'Allegado', mensaje_cierre: 'Esta invitación ya fue cerrada.' };
          const _rcO = getReportConfig(); return { ok: true, locked: false, needs_onboarding: true, patient_config: { languageVariant: _rcO.languageVariant, researchConsentEnabled: !!_rcO.researchConsentEnabled, researchConsentScope: _rcO.researchConsentScope }, assignment: { ...asig, has_infancia: scales.some(s => s.etapa_requerida === 'infancia'), has_actual: scales.some(s => s.etapa_requerida !== 'infancia'), total_scales: scales.length } };
        }
        if (asig.estado === 'Enviado') return { ok: true, locked: true, estado: 'Enviado', enviado_en: asig.enviado_en, rol: asig.rol, crisis_msg: getPrefs().crisisMsg };
        const ex = st.respuestas.find(r => r.token === token);
        const _rc = getReportConfig(); return { ok: true, locked: false, needs_onboarding: false, sub_token: token, crisis_msg: getPrefs().crisisMsg, patient_config: { languageVariant: _rc.languageVariant, researchConsentEnabled: !!_rc.researchConsentEnabled, researchConsentScope: _rc.researchConsentScope }, assignment: asig, scales, draft: mergeDrafts(ex ? { respuestas: ex.respuestas, comentarios: ex.comentarios, metadatos: ex.metadatos } : {}, local ? local.draft : null) };
      }
      const res = await postGas({ action: 'patient_load', token, sub_token: subToken || '' });
      if (!res.locked && !res.needs_onboarding && local && local.draft) res.draft = mergeDrafts(res.draft, local.draft);
      return res;
    },

    async informantStart(token, vinculo, etapa_conocimiento) {
      if (isDemoMode()) {
        const st = await getDemoStore(), asig = st.asignaciones.find(a => a.token === token);
        if (!asig) throw new Error('Enlace inválido.');
        const sub = 'demo_sub_' + Math.random().toString(36).slice(2, 10), cat = buildDemoCatalog();
        const scales = demoFilterStage(asig.escalas.map(sid => { const c = cat.find(x => x.scale_id === sid); return c ? c.definicion : null; }).filter(Boolean), etapa_conocimiento);
        st.respuestas.push({ token, sub_token: sub, etapa_conocimiento, paciente_id: asig.paciente_id, rol: 'Allegado', vinculo, fecha_envio: '', versiones: {}, respuestas: {}, comentarios: {}, metadatos: { etapa_conocimiento } });
        await saveDemoStore(st);
        const _rcI = getReportConfig(); return { ok: true, sub_token: sub, patient_config: { languageVariant: _rcI.languageVariant, researchConsentEnabled: !!_rcI.researchConsentEnabled, researchConsentScope: _rcI.researchConsentScope }, assignment: { ...asig, vinculo, etapa_conocimiento }, scales, draft: { respuestas: {}, comentarios: {}, metadatos: { etapa_conocimiento } } };
      }
      return postGas({ action: 'informant_start', token, vinculo, etapa_conocimiento });
    },

    async patientSaveDraft(token, subToken, draft, skipRemote, opts) {
      const k = subToken || token, nowIso = new Date().toISOString();
      const enriched = { ...draft, metadatos: { ...(draft.metadatos || {}), updated_at: nowIso } };
      await idbPut('drafts', { token: k, draft: enriched, updatedAt: nowIso });
      if (skipRemote) return { ok: true, localOnly: true };
      if (isDemoMode()) {
        const st = await getDemoStore(), asig = st.asignaciones.find(a => a.token === token);
        let r = st.respuestas.find(x => (subToken ? x.sub_token === subToken : x.token === token));
        if (!r && asig) { r = { token, sub_token: k, paciente_id: asig.paciente_id, rol: asig.rol, vinculo: asig.vinculo, fecha_envio: '', versiones: {} }; st.respuestas.push(r); }
        if (r) { r.respuestas = enriched.respuestas; r.comentarios = enriched.comentarios; r.metadatos = enriched.metadatos; }
        await saveDemoStore(st); return { ok: true, estado: 'Borrador', guardado_en: nowIso };
      }
      return postGas({ action: 'patient_save_draft', token, sub_token: subToken || '', ...enriched }, opts);
    },

    async patientSubmit(token, subToken, draft) {
      const k = subToken || token;
      await idbPut('drafts', { token: k, draft, updatedAt: new Date().toISOString() });
      if (isDemoMode()) {
        const st = await getDemoStore(), nowIso = new Date().toISOString(), asig = st.asignaciones.find(a => a.token === token);
        let r = st.respuestas.find(x => (subToken ? x.sub_token === subToken : x.token === token));
        if (!r && asig) { r = { token, sub_token: k, paciente_id: asig.paciente_id, rol: asig.rol, vinculo: asig.vinculo, versiones: {} }; st.respuestas.push(r); }
        if (r) { r.fecha_envio = nowIso; r.respuestas = draft.respuestas; r.comentarios = draft.comentarios; r.metadatos = draft.metadatos; }
        if (asig && asig.rol !== 'Allegado') { asig.estado = 'Enviado'; asig.enviado_en = nowIso; }
        await saveDemoStore(st); await idbDelete('drafts', k);
        return { ok: true, estado: 'Enviado', guardado_en: nowIso };
      }
      const res = await postGas({ action: 'patient_submit', token, sub_token: subToken || '', ...draft });
      await idbDelete('drafts', k); return res;
    },

    async clinicianBootstrap() {
      if (isDemoMode()) { const st = await getDemoStore(); return { ok: true, version_backend: window.APP_CONFIG.APP_VERSION, crisis_msg: getPrefs().crisisMsg, report_config: getReportConfig(), signature_img: getSignatureLocal(), ...st, catalogo: buildDemoCatalog(), entrevistas_catalogo: buildDemoInterviews() }; }
      const cached = await idbGet('kv', 'catalog_cache_v19');
      const knownHash = (cached && cached.hash && Array.isArray(cached.catalogo) && cached.catalogo.length && Array.isArray(cached.entrevistas_catalogo)) ? cached.hash : '';
      const res = await postGas({ action: 'clinician_bootstrap', ...clinicianAuthPayload(), known_catalog_hash: knownHash });
      if (res.catalog_unchanged && cached) { res.catalogo = cached.catalogo; res.entrevistas_catalogo = cached.entrevistas_catalogo; }
      else if (res.catalog_hash && Array.isArray(res.catalogo) && Array.isArray(res.entrevistas_catalogo)) {
        await idbPut('kv', { key: 'catalog_cache_v19', hash: res.catalog_hash, catalogo: res.catalogo, entrevistas_catalogo: res.entrevistas_catalogo, savedAt: new Date().toISOString() });
      }
      return res;
    },
    async clinicianUpsertPatient(paciente, isNew) {
      if (isDemoMode()) {
        const st = await getDemoStore(), idx = st.pacientes.findIndex(p => p.paciente_id === paciente.paciente_id);
        if (isNew && idx >= 0) throw new Error('Ya existe un paciente registrado con el código «' + paciente.paciente_id + '».');
        const rec = { ...paciente, activo: paciente.activo === false ? 'FALSE' : 'TRUE', creado_en: idx >= 0 ? st.pacientes[idx].creado_en : new Date().toISOString() };
        if (idx >= 0) st.pacientes[idx] = rec; else st.pacientes.push(rec);
        await saveDemoStore(st); return { ok: true, paciente_id: paciente.paciente_id, paciente: rec };
      }
      return postGas({ action: 'clinician_upsert_patient', ...clinicianAuthPayload(), paciente, is_new: !!isNew });
    },
    async clinicianCreateAssignment(payload) {
      if (isDemoMode()) {
        const st = await getDemoStore(), nowIso = new Date().toISOString();
        const asig = { token: 'demo-' + Math.random().toString(36).slice(2, 10), ...payload, estado: payload.rol === 'Allegado' ? 'Activa (0)' : 'Borrador', cerrada: false, creado_en: nowIso, actualizado_en: nowIso, enviado_en: '' };
        st.asignaciones.push(asig); await saveDemoStore(st); return { ok: true, asignacion: asig };
      }
      return postGas({ action: 'clinician_create_assignment', ...clinicianAuthPayload(), ...payload });
    },
    async clinicianDeleteAssignment(token) {
      if (isDemoMode()) { const st = await getDemoStore(); st.asignaciones = st.asignaciones.filter(a => a.token !== token); st.respuestas = st.respuestas.filter(r => r.token !== token); await saveDemoStore(st); return { ok: true }; }
      return postGas({ action: 'clinician_delete_assignment', ...clinicianAuthPayload(), token });
    },
    async clinicianDeleteResponse(sub_token) {
      if (isDemoMode()) { const st = await getDemoStore(); st.respuestas = st.respuestas.filter(r => r.sub_token !== sub_token); await saveDemoStore(st); return { ok: true }; }
      return postGas({ action: 'clinician_delete_response', ...clinicianAuthPayload(), sub_token });
    },
    async clinicianToggleAssignmentClosed(token, cerrada) {
      if (isDemoMode()) { const st = await getDemoStore(), a = st.asignaciones.find(x => x.token === token); if (a) a.cerrada = !!cerrada; await saveDemoStore(st); return { ok: true, cerrada: !!cerrada }; }
      return postGas({ action: 'clinician_toggle_assignment_closed', ...clinicianAuthPayload(), token, cerrada });
    },
    async clinicianReopenAssignment(token) {
      if (isDemoMode()) { const st = await getDemoStore(), a = st.asignaciones.find(x => x.token === token); if (a) { a.estado = 'Borrador'; a.enviado_en = ''; a.actualizado_en = new Date().toISOString(); const rr = st.respuestas.find(x => x.token === token && x.rol !== 'Allegado'); if (rr) rr.fecha_envio = ''; } await saveDemoStore(st); return { ok: true }; }
      return postGas({ action: 'clinician_reopen_assignment', ...clinicianAuthPayload(), token });
    },
    async clinicianSaveCgi(payload) {
      if (isDemoMode()) { const st = await getDemoStore(), ev = { eval_id: 'cgi_' + Math.random().toString(36).slice(2, 8), ...payload, creado_en: new Date().toISOString() }; st.evaluaciones_clinicas.push(ev); await saveDemoStore(st); return { ok: true, evaluacion: ev }; }
      return postGas({ action: 'clinician_save_cgi', ...clinicianAuthPayload(), ...payload });
    },
    async clinicianDeleteCgi(eval_id) {
      if (isDemoMode()) { const st = await getDemoStore(); st.evaluaciones_clinicas = st.evaluaciones_clinicas.filter(e => e.eval_id !== eval_id); await saveDemoStore(st); return { ok: true }; }
      return postGas({ action: 'clinician_delete_cgi', ...clinicianAuthPayload(), eval_id });
    },
    async clinicianSaveInterview(entrevista) {
      if (isDemoMode()) {
        const st = await getDemoStore(); if (!st.entrevistas_clinicas) st.entrevistas_clinicas = [];
        const nowIso = new Date().toISOString(), entId = entrevista.entrevista_id || ('ent_' + Math.random().toString(36).slice(2, 8));
        const idx = st.entrevistas_clinicas.findIndex(e => e.entrevista_id === entId);
        const rec = { ...entrevista, entrevista_id: entId, creado_en: idx >= 0 ? st.entrevistas_clinicas[idx].creado_en : nowIso, actualizado_en: nowIso };
        if (idx >= 0) st.entrevistas_clinicas[idx] = rec; else st.entrevistas_clinicas.push(rec);
        await saveDemoStore(st); return { ok: true, entrevista: rec };
      }
      return postGas({ action: 'clinician_save_interview', ...clinicianAuthPayload(), entrevista });
    },
    async clinicianDeleteInterview(entrevista_id) {
      if (isDemoMode()) { const st = await getDemoStore(); st.entrevistas_clinicas = (st.entrevistas_clinicas || []).filter(e => e.entrevista_id !== entrevista_id); await saveDemoStore(st); return { ok: true }; }
      return postGas({ action: 'clinician_delete_interview', ...clinicianAuthPayload(), entrevista_id });
    },
    async clinicianSaveVault(payload_cifrado) {
      if (isDemoMode()) { const st = await getDemoStore(); st.vault = { payload_cifrado, actualizado_en: new Date().toISOString() }; await saveDemoStore(st); return { ok: true, actualizado_en: st.vault.actualizado_en }; }
      return postGas({ action: 'clinician_save_vault', ...clinicianAuthPayload(), payload_cifrado });
    },
    async clinicianSaveCrisisMsg(crisis_msg) {
      savePrefs({ crisisMsg: crisis_msg || DEFAULT_CRISIS_MSG });
      if (isDemoMode()) return { ok: true, crisis_msg: crisis_msg || DEFAULT_CRISIS_MSG };
      return postGas({ action: 'clinician_save_crisis_msg', ...clinicianAuthPayload(), crisis_msg: crisis_msg || '' });
    },
    async clinicianImportBackup(backup) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        let inserted = 0, skipped = 0;
        const mergeArr = (key, idFn) => {
          if (!Array.isArray(backup[key])) return;
          if (!Array.isArray(st[key])) st[key] = [];
          const seen = new Set(st[key].map(idFn));
          backup[key].forEach(item => {
            const id = idFn(item);
            if (!id || seen.has(id)) { skipped++; return; }
            st[key].push(item); seen.add(id); inserted++;
          });
        };
        mergeArr('pacientes', x => String(x.paciente_id || ''));
        mergeArr('asignaciones', x => String(x.token || ''));
        mergeArr('respuestas', x => String(x.sub_token || x.token || ''));
        mergeArr('evaluaciones_clinicas', x => String(x.eval_id || ''));
        mergeArr('entrevistas_clinicas', x => String(x.entrevista_id || ''));
        await saveDemoStore(st);
        return { ok: true, inserted, skipped };
      }
      return postGas({ action: 'clinician_import_backup', ...clinicianAuthPayload(), backup });
    },
    async clinicianMarkReviewed(sub_tokens, unmark) {
      const list = Array.isArray(sub_tokens) ? sub_tokens : [sub_tokens];
      if (isDemoMode()) {
        const st = await getDemoStore(), nowIso = unmark ? '' : new Date().toISOString();
        const set = new Set(list.map(x => String(x || '').trim()));
        let updated = 0;
        (st.respuestas || []).forEach(r => {
          const k = String(r.sub_token || r.token || '').trim();
          if (set.has(k) || set.has(String(r.token || '').trim())) { r.revisado_en = nowIso; updated++; }
        });
        await saveDemoStore(st);
        return { ok: true, updated, revisado_en: nowIso };
      }
      return postGas({ action: 'clinician_mark_reviewed', ...clinicianAuthPayload(), sub_tokens: list, unmark: !!unmark });
    },
    async clinicianSaveReportConfig(report_config, signature_img) {
      if (report_config) saveReportConfigLocal(report_config);
      if (signature_img !== undefined) saveSignatureLocal(signature_img);
      if (isDemoMode()) return { ok: true, report_config: getReportConfig(), signature_img: getSignatureLocal() };
      const payload = { action: 'clinician_save_report_config', ...clinicianAuthPayload() };
      if (report_config) payload.report_config = report_config;
      if (signature_img !== undefined) payload.signature_img = signature_img;
      return postGas(payload);
    }
  };
})();
