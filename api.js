/**
 * Escalas Clínicas — Capa de Datos, Persistencia Local y Bóveda Cifrada (v1.0.1)
 * - Comunicación CORS-safe con Google Apps Script (text/plain)
 * - Respaldo local en IndexedDB (migraciones no destructivas)
 * - Bóveda cifrada AES-GCM 256-bit (Web Crypto API) sincronizada entre dispositivos
 * - Modo demostración local automático mientras SCRIPT_URL esté vacío en config.js
 */
window.AppAPI = (function () {
  'use strict';

  const DB_NAME = 'EscalasClinicasDB';
  const DB_VERSION = 1;
  let idToken = (function(){ try { return sessionStorage.getItem('ec_id_token') || ''; } catch (e) { return ''; } })();
  let dbPromise = null;

  function isDemoMode() {
    const cfg = window.APP_CONFIG || {};
    return !cfg.SCRIPT_URL || cfg.SCRIPT_URL.trim() === '';
  }

  function setIdToken(token) {
    idToken = token || '';
    try {
      if (idToken) sessionStorage.setItem('ec_id_token', idToken);
      else sessionStorage.removeItem('ec_id_token');
    } catch (e) { /* modo privado sin sessionStorage */ }
  }

  function getIdToken() { return idToken; }

  // ===========================================================================
  // INDEXEDDB LOCAL (offline-first para borradores y caché)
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
      } catch (e) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function idbGet(store, key) {
    const db = await openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }

  async function idbPut(store, obj) {
    const db = await openDb();
    if (!db) return;
    return new Promise((resolve) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(obj);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  async function idbDelete(store, key) {
    const db = await openDb();
    if (!db) return;
    return new Promise((resolve) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  // ===========================================================================
  // BÓVEDA CIFRADA (OPCIÓN A — AES-GCM 256 + PBKDF2 EN EL NAVEGADOR)
  // ===========================================================================
  const VaultCrypto = {
    async deriveKey(passphrase, saltBytes) {
      const enc = new TextEncoder();
      const baseKey = await crypto.subtle.importKey(
        'raw', enc.encode(passphrase), { name: 'PBKDF2' }, false, ['deriveKey']
      );
      return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: saltBytes, iterations: 120000, hash: 'SHA-256' },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    },

    toBase64(bytes) {
      let bin = '';
      bytes.forEach(b => { bin += String.fromCharCode(b); });
      return btoa(bin);
    },

    fromBase64(b64) {
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    },

    async encrypt(plainObj, passphrase) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await this.deriveKey(passphrase, salt);
      const data = new TextEncoder().encode(JSON.stringify(plainObj));
      const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, data);
      return JSON.stringify({
        v: 1,
        alg: 'AES-GCM-256',
        salt: this.toBase64(salt),
        iv: this.toBase64(iv),
        ct: this.toBase64(new Uint8Array(cipher))
      });
    },

    async decrypt(payloadStr, passphrase) {
      const pkg = JSON.parse(payloadStr);
      const salt = this.fromBase64(pkg.salt);
      const iv = this.fromBase64(pkg.iv);
      const ct = this.fromBase64(pkg.ct);
      const key = await this.deriveKey(passphrase, salt);
      const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ct);
      return JSON.parse(new TextDecoder().decode(plainBuf));
    }
  };

  // ===========================================================================
  // LLAMADAS HTTP A GOOGLE APPS SCRIPT (CORS SIMPLE REQUEST SIN PREFLIGHT)
  // ===========================================================================
  async function postGas(payload) {
    const url = window.APP_CONFIG.SCRIPT_URL;
    const resp = await fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) throw new Error('Error de conexión con el servidor (' + resp.status + ').');
    const data = await resp.json();
    if (!data || data.ok === false) {
      const err = new Error((data && data.error) || 'Respuesta inesperada del servidor.');
      err.code = data && data.code;
      throw err;
    }
    return data;
  }

  // ===========================================================================
  // MODO DEMOSTRACIÓN LOCAL (SOLO SI SCRIPT_URL ESTÁ VACÍO EN config.js)
  // No contiene textos de escalas con derechos de autor: usa ítems sintéticos
  // para probar todo el flujo antes de conectar tu Google Sheet privado.
  // ===========================================================================
  function buildDemoCatalog() {
    const mkOpts14 = [
      { v: 1, l: '1', d: 'Nunca o casi nunca' },
      { v: 2, l: '2', d: 'A veces' },
      { v: 3, l: '3', d: 'A menudo' },
      { v: 4, l: '4', d: 'Muy a menudo' }
    ];
    const mkOpts03 = [
      { v: 0, l: '0', d: 'Para nada' },
      { v: 1, l: '1', d: 'A veces' },
      { v: 2, l: '2', d: 'A menudo' },
      { v: 3, l: '3', d: 'Muy a menudo' }
    ];
    const mkOptsBfis = Array.from({ length: 10 }, (_, i) => ({ v: i, l: String(i), d: i === 0 ? 'Sin dificultad' : (i === 9 ? 'Severa' : '') }))
      .concat([{ v: 'NO', l: 'NO', d: 'No aplica' }]);

    function synthBlocks(prefix, count, blockSize) {
      const blocks = [];
      for (let i = 0; i < count; i += blockSize) {
        const items = [];
        for (let j = i; j < Math.min(count, i + blockSize); j++) {
          items.push({ id: 'i' + (j + 1), num: j + 1, text: prefix + ' — Ítem de demostración #' + (j + 1) + ' (los textos reales se cargan desde tu Google Sheet privado).' });
        }
        blocks.push({ id: 'b' + (blocks.length + 1), title: 'Bloque ' + (blocks.length + 1), items });
      }
      return blocks;
    }

    const list = [
      { scale_id: 'baars_infancia', version: '1.0', titulo: 'BAARS-IV — Infancia (Demo)', titulo_corto: 'BAARS-IV Infancia', grupo: 'TDAH y Atención', rol_destinatario: 'Paciente', activo_por_defecto: true, orden: 1, instrucciones: 'Modo demostración local (el texto completo se carga desde tu Google Sheet).', escala_referencia: '1 = Nunca · 4 = Muy a menudo', options: mkOpts14, blocks: synthBlocks('Infancia', 18, 6), extra_fields: [{ id: 'ambitos', label: 'Ámbitos afectados:', type: 'select', options: ['Ninguno', 'Escuela', 'Hogar', 'Escuela y Hogar', 'Todos'] }] },
      { scale_id: 'baars_actual', version: '1.0', titulo: 'BAARS-IV — Actual + SCT (Demo)', titulo_corto: 'BAARS-IV Actual + SCT', grupo: 'TDAH y Atención', rol_destinatario: 'Paciente', activo_por_defecto: true, orden: 2, instrucciones: 'Modo demostración local.', escala_referencia: '1 = Nunca · 4 = Muy a menudo', options: mkOpts14, blocks: synthBlocks('Actual', 27, 9), extra_fields: [{ id: 'ambitos', label: 'Ámbitos afectados:', type: 'select', options: ['Ninguno', 'Trabajo / Estudio', 'Hogar', 'Trabajo / Estudio y Hogar', 'Todos'] }] },
      { scale_id: 'bdefs_lf', version: '1.0', titulo: 'BDEFS-LF — Funciones Ejecutivas (Demo)', titulo_corto: 'BDEFS-LF', grupo: 'TDAH y Atención', rol_destinatario: 'Paciente', activo_por_defecto: true, orden: 3, instrucciones: 'Modo demostración local.', escala_referencia: '1 = Nunca · 4 = Muy a menudo', options: mkOpts14, blocks: synthBlocks('Ejecutiva', 89, 8), extra_fields: [{ id: 'ambitos', label: 'Ámbitos afectados:', type: 'select', options: ['Ninguno', 'Trabajo / Estudio', 'Hogar', 'Todos'] }] },
      { scale_id: 'bfis_lf', version: '1.0', titulo: 'BFIS-LF — Impacto Cotidiano (Demo)', titulo_corto: 'BFIS-LF', grupo: 'TDAH y Atención', rol_destinatario: 'Paciente', activo_por_defecto: true, orden: 4, instrucciones: 'Modo demostración local (0–9 o NO).', escala_referencia: '0 = Sin dificultad · 9 = Severa · NO = No aplica', options: mkOptsBfis, blocks: synthBlocks('Área cotidiana', 15, 5), extra_fields: [] },
      { scale_id: 'aci_cds', version: '1.0', titulo: 'ACI — Concentración (Demo)', titulo_corto: 'ACI (CDS)', grupo: 'TDAH y Atención', rol_destinatario: 'Paciente', activo_por_defecto: true, orden: 5, instrucciones: 'Modo demostración local.', escala_referencia: '0 = Para nada · 3 = Muy a menudo', options: mkOpts03, blocks: synthBlocks('ACI', 16, 8), extra_fields: [] },
      { scale_id: 'gad7', version: '1.0', titulo: 'GAD-7 — Ansiedad (Demo)', titulo_corto: 'GAD-7', grupo: 'Tamizaje Complementario', rol_destinatario: 'Paciente', activo_por_defecto: true, orden: 6, instrucciones: 'Modo demostración local.', escala_referencia: '0 = Ningún día · 3 = Casi todos los días', options: mkOpts03, blocks: synthBlocks('GAD-7', 7, 7), extra_fields: [] },
      { scale_id: 'isi', version: '1.0', titulo: 'ISI — Insomnio (Demo)', titulo_corto: 'ISI', grupo: 'Tamizaje Complementario', rol_destinatario: 'Paciente', activo_por_defecto: true, orden: 8, instrucciones: 'Modo demostración local.', escala_referencia: '0 = Ninguna · 4 = Muy grave', options: [0,1,2,3,4].map(v => ({ v, l: String(v), d: '' })), blocks: synthBlocks('ISI', 7, 7), extra_fields: [] },
      { scale_id: 'phq9', version: '1.0', titulo: 'PHQ-9 — Depresión (Demo)', titulo_corto: 'PHQ-9 (apagada por defecto)', grupo: 'Opcionales (apagadas por defecto)', rol_destinatario: 'Paciente', activo_por_defecto: false, orden: 9, instrucciones: 'Apagada por defecto.', escala_referencia: '0–3', options: mkOpts03, blocks: synthBlocks('PHQ-9', 9, 9), extra_fields: [] },
      { scale_id: 'baars_infancia_allegado', version: '1.0', titulo: 'BAARS-IV Infancia — Allegado (Demo)', titulo_corto: 'BAARS-IV Infancia (Allegado)', grupo: 'Allegado / Informante', rol_destinatario: 'Allegado', activo_por_defecto: true, orden: 10, instrucciones: 'Versión informante demo.', escala_referencia: '1–4', options: mkOpts14, blocks: synthBlocks('Infancia Allegado', 18, 6), extra_fields: [] },
      { scale_id: 'baars_actual_allegado', version: '1.0', titulo: 'BAARS-IV Actual — Allegado (Demo)', titulo_corto: 'BAARS-IV Actual (Allegado)', grupo: 'Allegado / Informante', rol_destinatario: 'Allegado', activo_por_defecto: true, orden: 11, instrucciones: 'Versión informante demo.', escala_referencia: '1–4', options: mkOpts14, blocks: synthBlocks('Actual Allegado', 27, 9), extra_fields: [] },
      { scale_id: 'bdefs_lf_allegado', version: '1.0', titulo: 'BDEFS-LF — Allegado (Demo)', titulo_corto: 'BDEFS-LF (Allegado)', grupo: 'Allegado / Informante', rol_destinatario: 'Allegado', activo_por_defecto: true, orden: 12, instrucciones: 'Versión informante demo.', escala_referencia: '1–4', options: mkOpts14, blocks: synthBlocks('BDEFS Allegado', 89, 8), extra_fields: [] },
      { scale_id: 'bfis_lf_allegado', version: '1.0', titulo: 'BFIS-LF — Allegado (Demo)', titulo_corto: 'BFIS-LF (Allegado)', grupo: 'Allegado / Informante', rol_destinatario: 'Allegado', activo_por_defecto: true, orden: 13, instrucciones: 'Versión informante demo.', escala_referencia: '0–9 o NO', options: mkOptsBfis, blocks: synthBlocks('BFIS Allegado', 15, 5), extra_fields: [] }
    ];
    return list.map(sc => ({ ...sc, definicion: sc }));
  }

  function makeDemoResp(count, pattern) {
    const o = {};
    for (let i = 1; i <= count; i++) o['i' + i] = pattern[(i - 1) % pattern.length];
    return o;
  }

  async function getDemoStore() {
    const saved = await idbGet('kv', 'demo_store_v1');
    if (saved && saved.data) return saved.data;
    const init = {
      pacientes: [
        { paciente_id: 'P-2026-001', anio_nacimiento: 1991, sexo: 'Masculino', notas_clinicas: 'Caso de demostración local con seguimiento longitudinal y contraste con allegado.', activo: 'TRUE', creado_en: '2026-05-10T14:00:00Z' }
      ],
      asignaciones: [
        { token: 'demo-t1', paciente_id: 'P-2026-001', rol: 'Paciente', vinculo: '', escalas: ['baars_infancia', 'baars_actual', 'bdefs_lf', 'bfis_lf', 'aci_cds', 'gad7', 'isi'], estado: 'Enviado', creado_en: '2026-05-10T14:00:00Z', actualizado_en: '2026-05-12T18:30:00Z', enviado_en: '2026-05-12T18:30:00Z', notas_asignacion: 'Evaluación inicial' },
        { token: 'demo-inf1', paciente_id: 'P-2026-001', rol: 'Allegado', vinculo: 'Pareja', escalas: ['baars_actual_allegado', 'bdefs_lf_allegado', 'bfis_lf_allegado'], estado: 'Enviado', creado_en: '2026-05-11T10:00:00Z', actualizado_en: '2026-05-13T11:00:00Z', enviado_en: '2026-05-13T11:00:00Z', notas_asignacion: 'Contraste conviviente' },
        { token: 'demo-t2', paciente_id: 'P-2026-001', rol: 'Paciente', vinculo: '', escalas: ['baars_actual', 'bdefs_lf', 'bfis_lf', 'aci_cds', 'gad7', 'isi'], estado: 'Enviado', creado_en: '2026-11-15T14:00:00Z', actualizado_en: '2026-11-18T19:00:00Z', enviado_en: '2026-11-18T19:00:00Z', notas_asignacion: 'Control a los 6 meses' },
        { token: 'demo-borrador', paciente_id: 'P-2026-001', rol: 'Paciente', vinculo: '', escalas: ['baars_actual', 'bfis_lf', 'aci_cds'], estado: 'Borrador', creado_en: '2026-12-10T10:00:00Z', actualizado_en: '2026-12-10T10:00:00Z', enviado_en: '', notas_asignacion: 'Borrador abierto para probar la vista paciente' }
      ],
      respuestas: [
        {
          token: 'demo-t1', paciente_id: 'P-2026-001', rol: 'Paciente', vinculo: '', fecha_envio: '2026-05-12T18:30:00Z',
          versiones: { baars_infancia: '1.0', baars_actual: '1.0', bdefs_lf: '1.0', bfis_lf: '1.0', aci_cds: '1.0', gad7: '1.0', isi: '1.0' },
          respuestas: {
            baars_infancia: { ...makeDemoResp(18, [3, 4, 3, 2, 3, 3, 2, 3, 4, 2, 2, 3, 2, 3, 2, 3, 2, 2]), ambitos: 'Escuela y Hogar' },
            baars_actual:   { ...makeDemoResp(27, [4, 3, 3, 4, 3, 4, 3, 3, 2, 2, 2, 3, 2, 3, 2, 3, 3, 2, 3, 3, 2, 3, 3, 2, 2, 1, 3]), ambitos: 'Trabajo / Estudio y Hogar' },
            bdefs_lf:       { ...makeDemoResp(89, [4, 3, 4, 3, 3, 2, 3, 4, 3, 2]), ambitos: 'Trabajo / Estudio y Hogar' },
            bfis_lf:        { i1: 5, i2: 7, i3: 8, i4: 3, i5: 2, i6: 'NO', i7: 7, i8: 5, i9: 7, i10: 4, i11: 2, i12: 8, i13: 3, i14: 5, i15: 'NO' },
            aci_cds:        makeDemoResp(16, [2, 2, 2, 1, 3, 2, 1, 2, 1, 2, 1, 2, 3, 1, 2, 1]),
            gad7:           makeDemoResp(7, [2, 2, 2, 1, 1, 2, 1]),
            isi:            makeDemoResp(7, [3, 2, 1, 3, 2, 2, 3])
          },
          comentarios: { 'baars_actual.i6': 'Me pasa especialmente con informes largos del trabajo.' },
          metadatos: {}
        },
        {
          token: 'demo-inf1', paciente_id: 'P-2026-001', rol: 'Allegado', vinculo: 'Pareja', fecha_envio: '2026-05-13T11:00:00Z',
          versiones: { baars_actual_allegado: '1.0', bdefs_lf_allegado: '1.0', bfis_lf_allegado: '1.0' },
          respuestas: {
            baars_actual_allegado: { ...makeDemoResp(27, [4, 4, 3, 4, 4, 3, 4, 3, 3, 3, 2, 3, 2, 3, 3, 3, 3, 3, 2, 2, 2, 3, 3, 2, 2, 1, 2]), ambitos: 'Todos' },
            bdefs_lf_allegado:     { ...makeDemoResp(89, [4, 4, 3, 3, 4, 3, 3, 4, 3, 3]), ambitos: 'Hogar' },
            bfis_lf_allegado:      { i1: 6, i2: 8, i3: 7, i4: 3, i5: 3, i6: 'NO', i7: 'NO', i8: 6, i9: 8, i10: 5, i11: 3, i12: 8, i13: 4, i14: 6, i15: 'NO' }
          },
          comentarios: { 'bfis_lf_allegado.i2': 'Suele dejar tareas de la casa empezadas y olvidarse.' },
          metadatos: {}
        },
        {
          token: 'demo-t2', paciente_id: 'P-2026-001', rol: 'Paciente', vinculo: '', fecha_envio: '2026-11-18T19:00:00Z',
          versiones: { baars_actual: '1.0', bdefs_lf: '1.0', bfis_lf: '1.0', aci_cds: '1.0', gad7: '1.0', isi: '1.0' },
          respuestas: {
            baars_actual: { ...makeDemoResp(27, [2, 2, 2, 3, 2, 3, 2, 2, 2, 2, 1, 2, 1, 2, 2, 2, 2, 1, 2, 2, 1, 2, 2, 1, 1, 1, 2]), ambitos: 'Trabajo / Estudio' },
            bdefs_lf:     { ...makeDemoResp(89, [3, 2, 2, 2, 2, 2, 2, 3, 2, 2]), ambitos: 'Trabajo / Estudio' },
            bfis_lf:      { i1: 2, i2: 4, i3: 4, i4: 2, i5: 1, i6: 'NO', i7: 3, i8: 2, i9: 3, i10: 2, i11: 1, i12: 4, i13: 1, i14: 3, i15: 'NO' },
            aci_cds:      makeDemoResp(16, [1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0]),
            gad7:         makeDemoResp(7, [1, 1, 1, 1, 0, 1, 0]),
            isi:          makeDemoResp(7, [1, 1, 0, 1, 1, 1, 1])
          },
          comentarios: {},
          metadatos: {}
        }
      ],
      evaluaciones_clinicas: [
        { eval_id: 'cgi_demo1', paciente_id: 'P-2026-001', fecha: '2026-05-14', cgi_s: 4, cgi_i: '', notas: 'Inicio de plan terapéutico.', creado_en: '2026-05-14T15:00:00Z' },
        { eval_id: 'cgi_demo2', paciente_id: 'P-2026-001', fecha: '2026-11-20', cgi_s: 2, cgi_i: 2, notas: 'Buena respuesta funcional sostenida.', creado_en: '2026-11-20T15:00:00Z' }
      ],
      vault: null
    };
    await idbPut('kv', { key: 'demo_store_v1', data: init });
    return init;
  }

  async function saveDemoStore(store) {
    await idbPut('kv', { key: 'demo_store_v1', data: store });
  }

  // ===========================================================================
  // API PÚBLICA UNIFICADA (FUNCIONA IGUAL EN PRODUCCIÓN Y EN MODO DEMO)
  // ===========================================================================
  return {
    isDemoMode,
    setIdToken,
    getIdToken,
    VaultCrypto,
    idbGet,
    idbPut,
    idbDelete,

    async patientLoad(token) {
      const localDraft = await idbGet('drafts', token);
      if (isDemoMode()) {
        const st = await getDemoStore();
        const asig = st.asignaciones.find(a => a.token === token);
        if (!asig) throw new Error('Enlace de demostración no encontrado.');
        if (asig.estado === 'Enviado') return { ok: true, locked: true, estado: 'Enviado', enviado_en: asig.enviado_en, rol: asig.rol };
        const cat = buildDemoCatalog();
        const scales = asig.escalas.map(sid => cat.find(c => c.scale_id === sid)).filter(Boolean).map(c => c.definicion);
        const respRow = st.respuestas.find(r => r.token === token);
        const serverDraft = respRow ? { respuestas: respRow.respuestas, comentarios: respRow.comentarios, metadatos: respRow.metadatos } : { respuestas: {}, comentarios: {}, metadatos: {} };
        return { ok: true, locked: false, estado: asig.estado, assignment: asig, scales, draft: mergeDrafts(serverDraft, localDraft) };
      }
      const res = await postGas({ action: 'patient_load', token });
      if (!res.locked && localDraft) {
        res.draft = mergeDrafts(res.draft || {}, localDraft);
      }
      return res;
    },

    async patientSaveDraft(token, respuestas, comentarios, metadatos) {
      const nowIso = new Date().toISOString();
      await idbPut('drafts', { token, respuestas, comentarios, metadatos, updatedAt: nowIso });
      if (isDemoMode()) {
        const st = await getDemoStore();
        const asig = st.asignaciones.find(a => a.token === token);
        if (!asig || asig.estado === 'Enviado') throw new Error('Cuestionario bloqueado.');
        asig.actualizado_en = nowIso;
        const idx = st.respuestas.findIndex(r => r.token === token);
        const row = { token, paciente_id: asig.paciente_id, rol: asig.rol, vinculo: asig.vinculo, fecha_envio: '', versiones: {}, respuestas, comentarios, metadatos };
        if (idx >= 0) st.respuestas[idx] = row; else st.respuestas.push(row);
        await saveDemoStore(st);
        return { ok: true, estado: 'Borrador', guardado_en: nowIso };
      }
      return postGas({ action: 'patient_save_draft', token, respuestas, comentarios, metadatos });
    },

    async patientSubmit(token, respuestas, comentarios, metadatos) {
      const nowIso = new Date().toISOString();
      if (isDemoMode()) {
        const st = await getDemoStore();
        const asig = st.asignaciones.find(a => a.token === token);
        if (!asig || asig.estado === 'Enviado') throw new Error('Cuestionario ya enviado.');
        asig.estado = 'Enviado';
        asig.enviado_en = nowIso;
        asig.actualizado_en = nowIso;
        const idx = st.respuestas.findIndex(r => r.token === token);
        const row = { token, paciente_id: asig.paciente_id, rol: asig.rol, vinculo: asig.vinculo, fecha_envio: nowIso, versiones: {}, respuestas, comentarios, metadatos };
        if (idx >= 0) st.respuestas[idx] = row; else st.respuestas.push(row);
        await saveDemoStore(st);
        await idbDelete('drafts', token);
        return { ok: true, estado: 'Enviado', guardado_en: nowIso };
      }
      const res = await postGas({ action: 'patient_submit', token, respuestas, comentarios, metadatos });
      await idbDelete('drafts', token);
      return res;
    },

    async clinicianBootstrap() {
      if (isDemoMode()) {
        const st = await getDemoStore();
        return { ok: true, ...st, catalogo: buildDemoCatalog() };
      }
      return postGas({ action: 'clinician_bootstrap', id_token: idToken });
    },

    async clinicianUpsertPatient(paciente) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        const idx = st.pacientes.findIndex(p => p.paciente_id === paciente.paciente_id);
        const row = { ...paciente, activo: paciente.activo === false ? 'FALSE' : 'TRUE', creado_en: idx >= 0 ? st.pacientes[idx].creado_en : new Date().toISOString() };
        if (idx >= 0) st.pacientes[idx] = row; else st.pacientes.push(row);
        await saveDemoStore(st);
        return { ok: true, paciente_id: paciente.paciente_id };
      }
      return postGas({ action: 'clinician_upsert_patient', id_token: idToken, paciente });
    },

    async clinicianCreateAssignment(payload) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        const token = 'demo-' + Math.random().toString(36).slice(2, 10);
        const nowIso = new Date().toISOString();
        const asig = { token, ...payload, estado: 'Borrador', creado_en: nowIso, actualizado_en: nowIso, enviado_en: '' };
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
        if (a) a.estado = 'Borrador';
        await saveDemoStore(st);
        return { ok: true };
      }
      return postGas({ action: 'clinician_reopen_assignment', id_token: idToken, token });
    },

    async clinicianSaveCgi(payload) {
      if (isDemoMode()) {
        const st = await getDemoStore();
        const ev = { eval_id: 'cgi_' + Date.now(), ...payload, creado_en: new Date().toISOString() };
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

  function mergeDrafts(serverDraft, localDraft) {
    if (!localDraft) return serverDraft;
    // Fusión no destructiva: prioriza valores locales más recientes sin perder los de otro dispositivo
    const mergedResp = JSON.parse(JSON.stringify(serverDraft.respuestas || {}));
    Object.keys(localDraft.respuestas || {}).forEach(sid => {
      mergedResp[sid] = { ...(mergedResp[sid] || {}), ...(localDraft.respuestas[sid] || {}) };
    });
    const mergedComm = { ...(serverDraft.comentarios || {}), ...(localDraft.comentarios || {}) };
    const mergedMeta = { ...(serverDraft.metadatos || {}), ...(localDraft.metadatos || {}) };
    return { respuestas: mergedResp, comentarios: mergedComm, metadatos: mergedMeta };
  }
})();
