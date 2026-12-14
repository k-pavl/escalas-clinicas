/**
 * Escalas Clínicas — Capa de Datos, Persistencia Local y Nombres Protegidos (v1.1.0)
 * - Comunicación CORS-safe con Google Apps Script (text/plain)
 * - Respaldo local en IndexedDB (offline-first para borradores y entrevistas)
 * - Cifrado AES-GCM 256-bit (Web Crypto API) sincronizado para nombres reales
 * - Preferencias locales (Tema claro/oscuro, invitaciones editables)
 * - Modo demostración local automático mientras SCRIPT_URL esté vacío en config.js
 */
window.AppAPI = (function () {
  'use strict';

  const DB_NAME = 'EscalasClinicasDB';
  const DB_VERSION = 1;
  const PREFS_KEY = 'ec_prefs_v110';

  let idToken = (function () { try { return sessionStorage.getItem('ec_id_token') || ''; } catch (e) { return ''; } })();
  let dbPromise = null;

  const DEFAULT_PREFS = {
    theme: 'light',
    invitePatient: 'Hola, te comparto el enlace para completar las escalas de evaluación clínica antes de la consulta. No hace falta hacerlo todo de una vez: al finalizar cada bloque tocás "Guardar y continuar" y podés empezar en el celular y seguir en la computadora con este mismo link:\n{ENLACE}',
    inviteInformant: 'Hola, te comparto este enlace para completar un cuestionario breve como allegado para la evaluación en el consultorio de Pablo Fleitas Rumak. Podés completarlo por partes tocando "Guardar y continuar" al final de cada bloque y retomarlo desde el celular o la computadora con el mismo link:\n{ENLACE}'
  };

  function getPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) {
        // Migración suave desde v1.0.x
        const oldOled = localStorage.getItem('ec_theme_oled') === '1';
        return { ...DEFAULT_PREFS, theme: oldOled ? 'dark' : 'light' };
      }
      return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch (e) {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs(partial) {
    const next = { ...getPrefs(), ...(partial || {}) };
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch (e) {}
    return next;
  }

  function formatInvitation(rol, link) {
    const prefs = getPrefs();
    const tpl = rol === 'Allegado' ? prefs.inviteInformant : prefs.invitePatient;
    if (tpl.indexOf('{ENLACE}') !== -1) return tpl.replace(/\{ENLACE\}/g, link);
    return tpl.trim() + '\n' + link;
  }

  function isDemoMode() {
    const cfg = window.APP_CONFIG || {};
    return !cfg.SCRIPT_URL || cfg.SCRIPT_URL.trim() === '';
  }

  function setIdToken(token) {
    idToken = token || '';
    try {
      if (idToken) sessionStorage.setItem('ec_id_token', idToken);
      else sessionStorage.removeItem('ec_id_token');
    } catch (e) {}
  }

  function getIdToken() { return idToken; }

  // ===========================================================================
  // INDEXEDDB LOCAL
  // ===========================================================================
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

  async function idbGet(store, key) {
    const db = await openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(store, 'readonly');
        const req = tx.objectStore(store).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  }

  async function idbPut(store, obj) {
    const db = await openDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).put(obj);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (e) { resolve(); }
    });
  }

  async function idbDelete(store, key) {
    const db = await openDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (e) { resolve(); }
    });
  }

  // ===========================================================================
  // NOMBRES PROTEGIDOS (AES-GCM 256 + PBKDF2 150.000 iteraciones)
  // ===========================================================================
  const VaultCrypto = {
    async deriveKey(passphrase, saltBytes) {
      const enc = new TextEncoder();
      const baseKey = await crypto.subtle.importKey('raw', enc.encode(passphrase), { name: 'PBKDF2' }, false, ['deriveKey']);
      return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: saltBytes, iterations: 150000, hash: 'SHA-256' },
        baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
      );
    },
    toB64(bytes) {
      let s = '';
      bytes.forEach(b => { s += String.fromCharCode(b); });
      return btoa(s);
    },
    fromB64(str) {
      const bin = atob(str);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    },
    async encryptObject(obj, passphrase) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv   = crypto.getRandomValues(new Uint8Array(12));
      const key  = await this.deriveKey(passphrase, salt);
      const data = new TextEncoder().encode(JSON.stringify(obj));
      const ct   = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data));
      return JSON.stringify({ v: 1, alg: 'AES-GCM-256', salt: this.toB64(salt), iv: this.toB64(iv), ct: this.toB64(ct) });
    },
    async decryptObject(payloadStr, passphrase) {
      const parsed = typeof payloadStr === 'string' ? JSON.parse(payloadStr) : payloadStr;
      const key = await this.deriveKey(passphrase, this.fromB64(parsed.salt));
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: this.fromB64(parsed.iv) }, key, this.fromB64(parsed.ct));
      return JSON.parse(new TextDecoder().decode(pt));
    }
  };

  // ===========================================================================
  // COMUNICACIÓN CON GOOGLE APPS SCRIPT
  // ===========================================================================
  async function postGas(payload) {
    const url = window.APP_CONFIG.SCRIPT_URL.trim();
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); }
    catch (e) { throw new Error('Respuesta inesperada del servidor. Revisá la implementación de Google Apps Script.'); }
    if (!json.ok) {
      const err = new Error(json.error || 'Error en la operación.');
      if (json.code) err.code = json.code;
      throw err;
    }
    return json;
  }

  // ===========================================================================
  // MODO DEMOSTRACIÓN LOCAL (cuando SCRIPT_URL está vacío)
  // ===========================================================================
  function buildDemoCatalog() {
    function synthBlocks(prefix, count, blockSize) {
      const blocks = [];
      for (let i = 1; i <= count; i += blockSize) {
        const end = Math.min(count, i + blockSize - 1);
        const items = [];
        for (let k = i; k <= end; k++) items.push({ id: 'i' + k, num: k, text: `${prefix} — Ítem ${k} (texto completo en tu Google Sheet privada).` });
        blocks.push({ id: 'b' + Math.ceil(i / blockSize), title: `Bloque ${Math.ceil(i / blockSize)} (ítems ${i} a ${end})`, items });
      }
      return blocks;
    }
    const defs = [
      { scale_id: 'gad7', version: '1.1', titulo: 'GAD-7 — Ansiedad Generalizada', titulo_corto: 'GAD-7', grupo: 'Ansiedad', rol_destinatario: 'Paciente', orden: 10, scale_type: 'likert_0_3', legend_text: '0 = Nunca · 1 = Varios días · 2 = Más de la mitad · 3 = Casi todos los días', instrucciones: 'En las últimas 2 semanas, ¿con qué frecuencia te molestaron los siguientes problemas?', blocks: synthBlocks('GAD-7', 7, 7), extra_fields: [] },
      { scale_id: 'phq9', version: '1.1', titulo: 'PHQ-9 — Cuestionario de Salud del Paciente (Depresión)', titulo_corto: 'PHQ-9', grupo: 'Depresión', rol_destinatario: 'Paciente', orden: 20, scale_type: 'likert_0_3', legend_text: '0 = Nunca · 1 = Varios días · 2 = Más de la mitad · 3 = Casi todos los días', instrucciones: 'En las últimas 2 semanas, ¿con qué frecuencia te molestaron los siguientes problemas?', blocks: synthBlocks('PHQ-9', 9, 9), extra_fields: [{ id: 'impacto', label: 'Impacto funcional:', type: 'select', options: ['Nada difícil', 'Algo difícil', 'Muy difícil', 'Extremadamente difícil'] }] },
      { scale_id: 'isi', version: '1.1', titulo: 'ISI — Índice de Gravedad del Insomnio', titulo_corto: 'ISI', grupo: 'Sueño', rol_destinatario: 'Paciente', orden: 30, scale_type: 'isi_0_4', legend_text: '0 = Ninguno · 1 = Leve · 2 = Moderado · 3 = Grave · 4 = Muy grave', instrucciones: 'Evaluá la gravedad de tus problemas de sueño durante las últimas 2 semanas.', blocks: synthBlocks('ISI', 7, 7), extra_fields: [] },
      { scale_id: 'baars_infancia', version: '1.1', titulo: 'BAARS-IV — Síntomas en la infancia (5 a 12 años)', titulo_corto: 'BAARS Infancia', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 40, scale_type: 'likert_1_4', legend_text: '1 = Nunca o casi nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Indicá con qué frecuencia te ocurrían estas situaciones entre los 5 y los 12 años.', blocks: synthBlocks('BAARS Infancia', 18, 6), extra_fields: [{ id: 'ambitos', label: 'Ámbitos afectados en infancia:', type: 'checkboxes', options: ['Escuela', 'Hogar', 'Relaciones sociales'] }] },
      { scale_id: 'baars_actual', version: '1.1', titulo: 'BAARS-IV — Síntomas actuales y SCT (últimos 6 meses)', titulo_corto: 'BAARS Actual', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 41, scale_type: 'likert_1_4', legend_text: '1 = Nunca o casi nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Indicá con qué frecuencia te ocurrieron estas situaciones en los últimos 6 meses.', blocks: synthBlocks('BAARS Actual', 27, 9), extra_fields: [{ id: 'edad_inicio', label: 'Edad aproximada de inicio (en años):', type: 'age_input', allow_unknown: false, placeholder: 'Ej.: 8' }, { id: 'ambitos', label: 'Ámbitos afectados actualmente:', type: 'checkboxes', options: ['Trabajo', 'Estudio', 'Hogar', 'Relaciones sociales'] }] },
      { scale_id: 'bdefs_lf', version: '1.1', titulo: 'BDEFS-LF — Funciones Ejecutivas en la Vida Cotidiana', titulo_corto: 'BDEFS-LF', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 42, scale_type: 'likert_1_4', legend_text: '1 = Nunca o casi nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Indicá con qué frecuencia te ocurrieron estas situaciones en los últimos 6 meses.', blocks: synthBlocks('BDEFS-LF', 89, 7), extra_fields: [] },
      { scale_id: 'bfis_lf', version: '1.1', titulo: 'BFIS-LF — Deterioro Funcional', titulo_corto: 'BFIS-LF', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 43, scale_type: 'bfis_0_9_no', legend_text: '0 = Sin dificultad · 5 = Moderada · 9 = Severa · NO = No corresponde', instrucciones: 'Indicá cuánto afectaron tus dificultades cada área (0 a 9, o NO).', blocks: synthBlocks('BFIS-LF', 15, 5), extra_fields: [] },
      { scale_id: 'aci_cds', version: '1.1', titulo: 'ACI — Inventario de Concentración del Adulto (CDS)', titulo_corto: 'ACI (CDS)', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Paciente', orden: 44, scale_type: 'likert_0_3', legend_text: '0 = Nunca · 1 = A veces · 2 = A menudo · 3 = Muy a menudo', instrucciones: 'Indicá con qué frecuencia experimentaste estas situaciones en los últimos 6 meses.', blocks: synthBlocks('ACI', 16, 8), extra_fields: [] },
      { scale_id: 'baars_infancia_allegado', version: '1.1', titulo: 'BAARS-IV Infancia — Informante / Allegado', titulo_corto: 'BAARS Infancia (All.)', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Allegado', orden: 45, scale_type: 'likert_1_4', legend_text: '1 = Nunca o casi nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Indicá con qué frecuencia observabas estas situaciones entre los 5 y los 12 años.', blocks: synthBlocks('BAARS Infancia (All.)', 18, 6), extra_fields: [{ id: 'ambitos', label: 'Ámbitos afectados:', type: 'checkboxes', options: ['Escuela', 'Hogar', 'Relaciones sociales'] }] },
      { scale_id: 'baars_actual_allegado', version: '1.1', titulo: 'BAARS-IV Actual — Informante / Allegado', titulo_corto: 'BAARS Actual (All.)', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Allegado', orden: 46, scale_type: 'likert_1_4', legend_text: '1 = Nunca o casi nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Indicá con qué frecuencia observaste estas situaciones en los últimos 6 meses.', blocks: synthBlocks('BAARS Actual (All.)', 27, 9), extra_fields: [{ id: 'edad_inicio', label: 'Edad aproximada de inicio:', type: 'age_input', allow_unknown: true, placeholder: 'Ej.: 8' }, { id: 'ambitos', label: 'Ámbitos afectados:', type: 'checkboxes', options: ['Trabajo', 'Estudio', 'Hogar', 'Relaciones sociales'] }] },
      { scale_id: 'bdefs_lf_allegado', version: '1.1', titulo: 'BDEFS-LF — Informante / Allegado', titulo_corto: 'BDEFS-LF (All.)', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Allegado', orden: 47, scale_type: 'likert_1_4', legend_text: '1 = Nunca o casi nunca · 2 = A veces · 3 = A menudo · 4 = Muy a menudo', instrucciones: 'Indicá con qué frecuencia observaste estas situaciones en los últimos 6 meses.', blocks: synthBlocks('BDEFS-LF (All.)', 89, 7), extra_fields: [] },
      { scale_id: 'bfis_lf_allegado', version: '1.1', titulo: 'BFIS-LF — Informante / Allegado', titulo_corto: 'BFIS-LF (All.)', grupo: 'TDAH y Desconexión Cognitiva', rol_destinatario: 'Allegado', orden: 48, scale_type: 'bfis_0_9_no', legend_text: '0 = Sin dificultad · 5 = Moderada · 9 = Severa · NO = No corresponde', instrucciones: 'Indicá cuánto afectaron sus dificultades cada área (0 a 9, o NO).', blocks: synthBlocks('BFIS-LF (All.)', 15, 5), extra_fields: [] },
      { scale_id: 'mdq', version: '1.1', titulo: 'MDQ — Cuestionario de Trastornos del Estado de Ánimo', titulo_corto: 'MDQ', grupo: 'Trastorno bipolar', rol_destinatario: 'Paciente', orden: 50, scale_type: 'yes_no', legend_text: 'Respondé Sí o No según si alguna vez atravesaste un período así', instrucciones: '¿Alguna vez hubo un período de tiempo en el que no eras tu yo habitual y...', blocks: synthBlocks('MDQ', 13, 7), extra_fields: [
        { id: 'p2', label: '¿Varias de esas situaciones ocurrieron durante el mismo período?', type: 'select', options: ['Sí', 'No'] },
        { id: 'p3', label: '¿Qué grado de problema te ocasionó?', type: 'select', options: ['Ningún problema', 'Problema menor', 'Problema moderado', 'Problema serio'] },
        { id: 'p4', label: '¿Algún familiar biológico tuvo diagnóstico de trastorno bipolar?', type: 'select', options: ['Sí', 'No', 'No sé'] },
        { id: 'p5', label: '¿Algún profesional te dijo alguna vez que tenés trastorno bipolar?', type: 'select', options: ['Sí', 'No'] }
      ] }
    ];
    return defs.map(d => ({ ...d, activo_por_defecto: false, definicion: d }));
  }

  function buildDemoDiva5() {
    const mkCrit = (prefix, count) => Array.from({ length: count }, (_, i) => ({
      id: prefix + (i + 1), dsm_code: (prefix === 'A' ? 'A1' : 'A2') + String.fromCharCode(97 + i),
      pregunta: `Criterio ${prefix}${i + 1} (texto completo en Diva5.gs dentro de tu Apps Script privado).`,
      resumen_corto: `Criterio ${prefix}${i + 1}`,
      adulto: ['Ejemplo adulto 1 (demo)', 'Ejemplo adulto 2 (demo)'],
      infancia: ['Ejemplo infancia 1 (demo)', 'Ejemplo infancia 2 (demo)']
    }));
    return [{
      instrumento_id: 'diva5', version: '1.0',
      titulo: 'DIVA-5 — Entrevista Diagnóstica del TDAH en Adultos',
      titulo_corto: 'DIVA-5', grupo: 'TDAH y Desconexión Cognitiva', modalidad: 'Heteroadministrada',
      edicion: 'Modo demostración (textos oficiales en tu Diva5.gs privado)',
      instrucciones_previas: 'Evaluar primero la edad adulta (≥6 meses) y luego la infancia (5–12 años).',
      parte1_inatencion: mkCrit('A', 9),
      parte2_hiperactividad: mkCrit('HI', 9),
      parte3_disfuncion: [
        { id: 'trabajo_educacion', titulo_adulto: 'Trabajo / formación', titulo_infancia: 'Educación', adulto: ['Ejemplo demo'], infancia: ['Ejemplo demo'] },
        { id: 'relaciones_familia', titulo_adulto: 'Relaciones / familia', titulo_infancia: 'Familia', adulto: ['Ejemplo demo'], infancia: ['Ejemplo demo'] },
        { id: 'contactos_sociales', titulo_adulto: 'Contactos sociales', titulo_infancia: 'Contactos sociales', adulto: ['Ejemplo demo'], infancia: ['Ejemplo demo'] },
        { id: 'tiempo_libre', titulo_adulto: 'Tiempo libre / pasatiempos', titulo_infancia: 'Tiempo libre / pasatiempos', adulto: ['Ejemplo demo'], infancia: ['Ejemplo demo'] },
        { id: 'autoimagen', titulo_adulto: 'Autoimagen', titulo_infancia: 'Autoimagen', adulto: ['Ejemplo demo'], infancia: ['Ejemplo demo'] }
      ],
      diagnosticos_dsm5: [
        { code: 'NO', label: 'No cumple criterios para TDAH' },
        { code: '314.01C', label: '314.01 — TDAH, presentación combinada' },
        { code: '314.00', label: '314.00 — TDAH, presentación predominante con falta de atención' },
        { code: '314.01H', label: '314.01 — TDAH, presentación predominante hiperactiva/impulsiva' },
        { code: '314.01O', label: '314.01 — Otro TDAH especificado' },
        { code: '314.01N', label: '314.01 — TDAH no especificado' }
      ]
    }];
  }

  function makeDemoResp(count, pattern) {
    const o = {};
    for (let i = 1; i <= count; i++) o['i' + i] = pattern[(i - 1) % pattern.length];
    return o;
  }

  async function getDemoStore() {
    const saved = await idbGet('kv', 'demo_store_v110');
    if (saved && saved.data) return saved.data;
    const init = {
      pacientes: [
        { paciente_id: 'P-2026-001', anio_nacimiento: 1991, fecha_nacimiento: '1991-04-18', sexo: 'Masculino', baremo_bdefs: 'Masculino', identidad_genero: 'Varón', notas_clinicas: 'Paciente demo v1.1.0.', activo: 'TRUE', creado_en: '2026-05-10T14:00:00Z' }
      ],
      asignaciones: [
        { token: 'demo-pac-t1', paciente_id: 'P-2026-001', rol: 'Paciente', vinculo: '', escalas: ['baars_infancia', 'baars_actual', 'bdefs_lf', 'bfis_lf', 'aci_cds', 'gad7', 'mdq', 'isi'], estado: 'Enviado', creado_en: '2026-05-10T14:05:00Z', actualizado_en: '2026-05-12T18:30:00Z', enviado_en: '2026-05-12T18:30:00Z', notas_asignacion: 'Evaluación inicial' },
        { token: 'demo-pac-borrador', paciente_id: 'P-2026-001', rol: 'Paciente', vinculo: '', escalas: ['baars_actual', 'bfis_lf', 'aci_cds'], estado: 'Borrador', creado_en: '2026-12-10T10:00:00Z', actualizado_en: '2026-12-10T10:00:00Z', enviado_en: '', notas_asignacion: 'Borrador de prueba' }
      ],
      respuestas: [
        {
          token: 'demo-pac-t1', paciente_id: 'P-2026-001', rol: 'Paciente', vinculo: '', fecha_envio: '2026-05-12T18:30:00Z',
          versiones: { baars_infancia: '1.1', baars_actual: '1.1', bdefs_lf: '1.1', bfis_lf: '1.1', aci_cds: '1.1', gad7: '1.1', mdq: '1.1', isi: '1.1' },
          respuestas: {
            baars_infancia: { ...makeDemoResp(18, [3, 4, 3, 2, 4, 3, 3, 2, 3]), ambitos: ['Escuela', 'Hogar'] },
            baars_actual: { ...makeDemoResp(27, [4, 3, 4, 3, 2, 3, 4, 3, 2]), edad_inicio: '7', ambitos: ['Trabajo', 'Hogar'] },
            bdefs_lf: makeDemoResp(89, [3, 4, 3, 2, 3, 4, 2]),
            bfis_lf: { i1: 6, i2: 7, i3: 8, i4: 3, i5: 2, i6: 'NO', i7: 7, i8: 5, i9: 8, i10: 4, i11: 2, i12: 8, i13: 5, i14: 6, i15: 'NO' },
            aci_cds: makeDemoResp(16, [2, 1, 3, 2, 2, 1, 2, 3]),
            gad7: makeDemoResp(7, [2, 1, 2, 1, 1, 2, 1]),
            mdq: { ...makeDemoResp(13, ['No', 'No', 'Sí', 'No', 'No']), p2: 'No', p3: 'Problema menor', p4: 'No', p5: 'No' },
            isi: makeDemoResp(7, [2, 1, 2, 2, 2, 1, 2])
          },
          comentarios: { 'baars_actual.i6': 'Me cuesta mucho arrancar con tareas largas.' },
          metadatos: { demo: true }
        }
      ],
      evaluaciones_clinicas: [
        { eval_id: 'cgi_demo_1', paciente_id: 'P-2026-001', fecha: '2026-05-15', cgi_s: 4, cgi_i: '', notas: 'Inicio de seguimiento.', creado_en: '2026-05-15T15:00:00Z' }
      ],
      entrevistas_clinicas: [],
      vault: null
    };
    await idbPut('kv', { key: 'demo_store_v110', data: init });
    return init;
  }

  async function saveDemoStore(store) {
    await idbPut('kv', { key: 'demo_store_v110', data: store });
  }

  function mergeDrafts(serverDraft, localDraft) {
    const s = serverDraft || { respuestas: {}, comentarios: {}, metadatos: {} };
    const l = localDraft || { respuestas: {}, comentarios: {}, metadatos: {} };
    const mergedResp = { ...(s.respuestas || {}) };
    Object.keys(l.respuestas || {}).forEach(sid => {
      mergedResp[sid] = { ...(mergedResp[sid] || {}), ...(l.respuestas[sid] || {}) };
    });
    return {
      respuestas: mergedResp,
      comentarios: { ...(s.comentarios || {}), ...(l.comentarios || {}) },
      metadatos: { ...(s.metadatos || {}), ...(l.metadatos || {}) }
    };
  }

  return {
    isDemoMode, setIdToken, getIdToken, VaultCrypto,
    DEFAULT_PREFS, getPrefs, savePrefs, formatInvitation,
    idbGet, idbPut, idbDelete,

    async patientLoad(token) {
      const local = await idbGet('drafts', token);
      if (isDemoMode()) {
        const st = await getDemoStore();
        const asig = st.asignaciones.find(a => a.token === token);
        if (!asig) throw new Error('Enlace no encontrado en modo demostración.');
        if (asig.estado === 'Enviado') return { ok: true, locked: true, estado: 'Enviado', enviado_en: asig.enviado_en, rol: asig.rol };
        const cat = buildDemoCatalog();
        const scales = asig.escalas.map(sid => { const c = cat.find(x => x.scale_id === sid); return c ? c.definicion : null; }).filter(Boolean);
        const existingResp = st.respuestas.find(r => r.token === token);
        const serverDraft = existingResp ? { respuestas: existingResp.respuestas, comentarios: existingResp.comentarios, metadatos: existingResp.metadatos } : { respuestas: {}, comentarios: {}, metadatos: {} };
        return { ok: true, locked: false, estado: asig.estado, assignment: asig, scales, draft: mergeDrafts(serverDraft, local ? local.draft : null) };
      }
      const res = await postGas({ action: 'patient_load', token });
      if (!res.locked && local && local.draft) res.draft = mergeDrafts(res.draft, local.draft);
      return res;
    },

    async patientSaveDraft(token, draft, skipRemote) {
      await idbPut('drafts', { token, draft, updatedAt: new Date().toISOString() });
      if (skipRemote) return { ok: true, localOnly: true };
      if (isDemoMode()) {
        const st = await getDemoStore();
        const nowIso = new Date().toISOString();
        const asig = st.asignaciones.find(a => a.token === token);
        if (asig) asig.actualizado_en = nowIso;
        let r = st.respuestas.find(x => x.token === token);
        if (!r && asig) { r = { token, paciente_id: asig.paciente_id, rol: asig.rol, vinculo: asig.vinculo, fecha_envio: '', versiones: {} }; st.respuestas.push(r); }
        if (r) { r.respuestas = draft.respuestas; r.comentarios = draft.comentarios; r.metadatos = draft.metadatos; }
        await saveDemoStore(st);
        return { ok: true, estado: 'Borrador', guardado_en: nowIso };
      }
      return postGas({ action: 'patient_save_draft', token, ...draft });
    },

    async patientSubmit(token, draft) {
      await idbPut('drafts', { token, draft, updatedAt: new Date().toISOString() });
      if (isDemoMode()) {
        const st = await getDemoStore();
        const nowIso = new Date().toISOString();
        const asig = st.asignaciones.find(a => a.token === token);
        if (asig) { asig.estado = 'Enviado'; asig.actualizado_en = nowIso; asig.enviado_en = nowIso; }
        let r = st.respuestas.find(x => x.token === token);
        if (!r && asig) { r = { token, paciente_id: asig.paciente_id, rol: asig.rol, vinculo: asig.vinculo, versiones: {} }; st.respuestas.push(r); }
        if (r) { r.fecha_envio = nowIso; r.respuestas = draft.respuestas; r.comentarios = draft.comentarios; r.metadatos = draft.metadatos; }
        await saveDemoStore(st);
        await idbDelete('drafts', token);
        return { ok: true, estado: 'Enviado', guardado_en: nowIso };
      }
      const res = await postGas({ action: 'patient_submit', token, ...draft });
      await idbDelete('drafts', token);
      return res;
    },

    async clinicianBootstrap() {
      if (isDemoMode()) {
        const st = await getDemoStore();
        return { ok: true, ...st, catalogo: buildDemoCatalog(), entrevistas_catalogo: buildDemoDiva5() };
      }
      return postGas({ action: 'clinician_bootstrap', id_token: idToken });
    },

    async clinicianUpsertPatient(paciente) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        const idx = st.pacientes.findIndex(p => p.paciente_id === paciente.paciente_id);
        const rec = { ...paciente, activo: paciente.activo === false ? 'FALSE' : 'TRUE', creado_en: idx >= 0 ? st.pacientes[idx].creado_en : new Date().toISOString() };
        if (idx >= 0) st.pacientes[idx] = rec; else st.pacientes.push(rec);
        await saveDemoStore(st);
        return { ok: true, paciente_id: paciente.paciente_id };
      }
      return postGas({ action: 'clinician_upsert_patient', id_token: idToken, paciente });
    },

    async clinicianCreateAssignment(payload) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        const nowIso = new Date().toISOString();
        const asig = { token: 'demo-' + Math.random().toString(36).slice(2, 10), ...payload, estado: 'Borrador', creado_en: nowIso, actualizado_en: nowIso, enviado_en: '' };
        st.asignaciones.push(asig);
        await saveDemoStore(st);
        return { ok: true, asignacion: asig };
      }
      return postGas({ action: 'clinician_create_assignment', id_token: idToken, ...payload });
    },

    async clinicianDeleteAssignment(token) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        st.asignaciones = st.asignaciones.filter(a => a.token !== token);
        st.respuestas = st.respuestas.filter(r => r.token !== token);
        await saveDemoStore(st);
        return { ok: true };
      }
      return postGas({ action: 'clinician_delete_assignment', id_token: idToken, token });
    },

    async clinicianReopenAssignment(token) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        const a = st.asignaciones.find(x => x.token === token);
        if (a) { a.estado = 'Borrador'; a.actualizado_en = new Date().toISOString(); }
        await saveDemoStore(st);
        return { ok: true };
      }
      return postGas({ action: 'clinician_reopen_assignment', id_token: idToken, token });
    },

    async clinicianSaveCgi(payload) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        const ev = { eval_id: 'cgi_' + Math.random().toString(36).slice(2, 8), ...payload, creado_en: new Date().toISOString() };
        st.evaluaciones_clinicas.push(ev);
        await saveDemoStore(st);
        return { ok: true, evaluacion: ev };
      }
      return postGas({ action: 'clinician_save_cgi', id_token: idToken, ...payload });
    },

    async clinicianDeleteCgi(eval_id) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        st.evaluaciones_clinicas = st.evaluaciones_clinicas.filter(e => e.eval_id !== eval_id);
        await saveDemoStore(st);
        return { ok: true };
      }
      return postGas({ action: 'clinician_delete_cgi', id_token: idToken, eval_id });
    },

    async clinicianSaveInterview(entrevista) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        if (!st.entrevistas_clinicas) st.entrevistas_clinicas = [];
        const nowIso = new Date().toISOString();
        const entId = entrevista.entrevista_id || ('ent_' + Math.random().toString(36).slice(2, 8));
        const idx = st.entrevistas_clinicas.findIndex(e => e.entrevista_id === entId);
        const rec = { ...entrevista, entrevista_id: entId, creado_en: idx >= 0 ? st.entrevistas_clinicas[idx].creado_en : nowIso, actualizado_en: nowIso };
        if (idx >= 0) st.entrevistas_clinicas[idx] = rec; else st.entrevistas_clinicas.push(rec);
        await saveDemoStore(st);
        return { ok: true, entrevista: rec };
      }
      return postGas({ action: 'clinician_save_interview', id_token: idToken, entrevista });
    },

    async clinicianDeleteInterview(entrevista_id) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        st.entrevistas_clinicas = (st.entrevistas_clinicas || []).filter(e => e.entrevista_id !== entrevista_id);
        await saveDemoStore(st);
        return { ok: true };
      }
      return postGas({ action: 'clinician_delete_interview', id_token: idToken, entrevista_id });
    },

    async clinicianSaveVault(payload_cifrado) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        st.vault = { payload_cifrado, actualizado_en: new Date().toISOString() };
        await saveDemoStore(st);
        return { ok: true, actualizado_en: st.vault.actualizado_en };
      }
      return postGas({ action: 'clinician_save_vault', id_token: idToken, payload_cifrado });
    }
  };
})();
