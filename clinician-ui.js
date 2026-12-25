/**
 * Escalas Clínicas — Panel Profesional Núcleo (v1.8.0)
 * - Módulo liviano: delega Resultados a results-ui.js y Respuestas a responses-ui.js.
 * - Escalas asignadas con estados claros (Sin empezar · En proceso · Finalizada),
 *   filtros rápidos y desglose de avance por cada escala incluida.
 */
window.ClinicianUI = (function () {
  'use strict';

  const DISORDER_ORDER = [
    'Trastorno bipolar',
    'Depresión',
    'Sueño y cronotipo',
    'Sueño',
    'Ansiedad',
    'TOC',
    'Trauma y regulación emocional',
    'Espectro autista (TEA / CEA)',
    'TDAH y Desconexión Cognitiva',
    'Tamizajes diferenciales',
    'Seguimiento psicofarmacológico'
  ];
  const MONTHS_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const MONTHS_FULL_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  const state = {
    authenticated: false,
    data: null,
    activeNav: 'pacientes',
    selectedPatientId: '',
    mobileDetailOpen: false,
    activeTab: 'resumen',
    asigFilter: 'todas',
    selectedPacSubToken: '',
    includeAllDates: false,
    longMetric: 'baars_act_inat',
    searchQuery: '',
    vaultUnlocked: false,
    vaultPassphrase: '',
    vaultNames: {},
    lastSyncAt: '',
    isSyncing: false,
    configSubTab: 'general'
  };

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function showToast(msg) {
    const box = document.getElementById('toast-container'); if (!box) return;
    const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = `<span>${esc(msg)}</span>`;
    box.appendChild(el); setTimeout(() => { if (el.parentNode) el.remove(); }, 3400);
  }

  function displayPatientName(pid) {
    if (state.vaultUnlocked && state.vaultNames[pid]) {
      const s = window.AppAPI.formatVaultDisplay(state.vaultNames[pid], 'natural');
      if (s) return s;
    }
    return pid;
  }
  function displayPatientListName(pid) {
    if (state.vaultUnlocked && state.vaultNames[pid]) {
      const s = window.AppAPI.formatVaultDisplay(state.vaultNames[pid], 'comma');
      if (s) return s;
    }
    return pid;
  }
  function hasVisibleRealName(pid) {
    return state.vaultUnlocked && !!(state.vaultNames[pid] && window.AppAPI.formatVaultDisplay(state.vaultNames[pid], 'natural'));
  }
  function formatSyncTime(iso) {
    if (!iso) return '';
    try {
      const dt = new Date(iso), now = new Date();
      const hhmm = dt.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
      const sameDay = dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth() && dt.getDate() === now.getDate();
      if (sameDay) return `hoy ${hhmm}`;
      const dd = String(dt.getDate()).padStart(2, '0'), mm = String(dt.getMonth() + 1).padStart(2, '0');
      return `${dd}/${mm} ${hhmm}`;
    } catch (e) { return ''; }
  }
  function getUnreviewedSubmissions(pidOrNull) {
    const hideTests = !!window.AppAPI.getPrefs().hideTestCases;
    return (state.data && state.data.respuestas || [])
      .filter(r => {
        if (!r.fecha_envio || String(r.revisado_en || '').trim() !== '') return false;
        if (pidOrNull) return r.paciente_id === pidOrNull;
        if (hideTests && String(r.paciente_id || '').indexOf('TEST-') === 0) return false;
        return true;
      })
      .sort((a, b) => String(b.fecha_envio).localeCompare(String(a.fecha_envio)));
  }
  function syncRemoteReportConfig(res) {
    if (!res) return;
    if (res.report_config && typeof res.report_config === 'object' && Object.keys(res.report_config).length) {
      window.AppAPI.saveReportConfigLocal(res.report_config);
    }
    if (res.signature_img !== undefined) {
      window.AppAPI.saveSignatureLocal(res.signature_img);
    }
  }

  async function tryAutoUnlockVault() {
    if (state.vaultUnlocked) return;
    const savedPass = window.AppAPI.getRememberedVaultPass();
    if (!savedPass || !state.data || !state.data.vault || !state.data.vault.payload_cifrado) return;
    try {
      state.vaultNames = await window.AppAPI.VaultCrypto.decryptObject(state.data.vault.payload_cifrado, savedPass);
      state.vaultPassphrase = savedPass;
      state.vaultUnlocked = true;
    } catch (e) {
      window.AppAPI.setRememberedVaultPass('');
    }
  }
  function getPatientLink(token, opts) {
    const o = opts || {};
    const rcfg = window.AppAPI.getReportConfig();
    const variant = o.variante_idioma || rcfg.languageVariant || 'rioplatense';
    let url = window.location.origin + window.location.pathname + '?t=' + encodeURIComponent(token);
    if (variant === 'estandar') url += '&v=est';
    if (rcfg.researchConsentEnabled && (rcfg.researchConsentScope === 'all' || o.rol !== 'Allegado')) {
      url += '&rc=1';
    }
    return url;
  }

  function getPatientSafetyAlerts(pid) {
    const S = window.AppScoring, alerts = [];
    const subs = (state.data && state.data.respuestas || []).filter(r => r.paciente_id === pid && r.fecha_envio);
    subs.forEach(s => {
      const sc = S.scoreSubmission(s);
      if (sc.phq9 && sc.phq9.alertSafety) alerts.push(`PHQ-9 (${S.formatDateAR(s.fecha_envio)}): Ítem 9 = ${sc.phq9.item9}/3 (ideación de muerte o autolesión).`);
      if (sc.bsds && sc.bsds.item6Flag) alerts.push(`BSDS (${S.formatDateAR(s.fecha_envio)}): marcó la frase 6 (desesperanza o ideas de suicidio en fases bajas).`);
      if (sc.msi_bpd && sc.msi_bpd.alertSafety) alerts.push(`MSI-BPD (${S.formatDateAR(s.fecha_envio)}): Ítem 2 positivo (autolesiones deliberadas o intento de suicidio).`);
    });
    const ents = (state.data && state.data.entrevistas_clinicas || []).filter(e => e.paciente_id === pid);
    ents.forEach(e => {
      const r = S.scoreInterview(e.instrumento_id, e.datos);
      if (e.instrumento_id === 'cssrs' && r.alertSafety) alerts.push(`C-SSRS (${S.formatDateAR(e.fecha)}): ${r.label}.`);
      if (e.instrumento_id === 'madrs' && r.alertSafety) alerts.push(`MADRS (${S.formatDateAR(e.fecha)}): Ítem 10 = ${r.item10}/6.`);
    });
    return alerts;
  }

  // ===========================================================================
  // AUTENTICACIÓN AUTOMÁTICA (30 DÍAS + login_hint + button_auto_select)
  // ===========================================================================
  let authAttemptFailed = false;
  let isAuthenticating = false;

  function renderRenderErrorScreen(err) {
    document.body.classList.remove('mobile-detail-open');
    const msg = (err && err.message) ? err.message : String(err || 'Error desconocido');
    document.getElementById('app').innerHTML = `
      <header class="topbar"><div class="topbar-inner">
        <div><h1 class="brand-title">${esc(window.APP_CONFIG.APP_SHORT_NAME)}</h1><p class="brand-sub">Error de visualización</p></div>
      </div></header>
      <main class="container">
        <div class="card" style="max-width:520px;margin:28px auto;">
          <h2 class="card-title">No se pudo mostrar el panel</h2>
          <p class="card-desc" style="margin-top:6px;">La sesión inició correctamente, pero ocurrió un error al dibujar la pantalla (suele ocurrir si algún archivo quedó incompleto en caché).</p>
          <div class="alert-banner alert-danger" style="margin-top:12px;font-family:monospace;font-size:0.82rem;word-break:break-word;">${esc(msg)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
            <button type="button" class="btn btn-primary" id="btn-retry-render">Reintentar</button>
            <button type="button" class="btn" id="btn-force-reload">Recargar página</button>
          </div>
        </div>
      </main>`;
    const rr = document.getElementById('btn-retry-render');
    if (rr) rr.addEventListener('click', () => { try { renderApp(); } catch (e) { renderRenderErrorScreen(e); } });
    const fr = document.getElementById('btn-force-reload');
    if (fr) fr.addEventListener('click', () => window.location.reload());
  }

  function renderAuthScreen(errMsg) {
    document.body.classList.remove('mobile-detail-open');
    isAuthenticating = false;
    const cfg = window.APP_CONFIG;
    const disableAuto = !!errMsg || authAttemptFailed;
    document.getElementById('app').innerHTML = `
      <header class="topbar"><div class="topbar-inner">
        <div><h1 class="brand-title">${esc(cfg.APP_HEADER_TITLE)}</h1><p class="brand-sub">Acceso exclusivo para el profesional</p></div>
      </div></header>
      <main class="container">
        <div class="card auth-box">
          <img src="icon-192.png" alt="Escalas Clínicas" style="width:64px;height:64px;border-radius:16px;margin:0 auto 12px;display:block;">
          <h2 class="card-title">Ingresá con tu cuenta de Google</h2>
          <p class="card-desc" style="margin-bottom:18px;">Una vez iniciada la sesión, este dispositivo recordará tu acceso y tu cuenta automáticamente durante 30 días.</p>
          ${errMsg ? `<div class="alert-banner alert-danger" style="text-align:left;">${esc(errMsg)}</div>` : ''}
          <div id="gsi-button-slot" style="display:flex;justify-content:center;margin:16px 0;"></div>
          <p class="small muted">Los pacientes y allegados ingresan únicamente mediante su enlace individual.</p>
        </div>
      </main>`;

    let tries = 0;
    const initGsi = () => {
      if (!document.getElementById('gsi-button-slot')) return;
      if (!window.google || !window.google.accounts || !window.google.accounts.id) {
        if (++tries < 40) setTimeout(initGsi, 250);
        return;
      }
      if (disableAuto) {
        try { window.google.accounts.id.cancel(); window.google.accounts.id.disableAutoSelect(); } catch (e) {}
      }
      let savedHint = '';
      try { savedHint = localStorage.getItem('ec_last_email') || ''; } catch (e) {}
      const initOpts = {
        client_id: cfg.GOOGLE_CLIENT_ID,
        auto_select: !disableAuto,
        button_auto_select: !disableAuto,
        itp_support: true,
        callback: async (response) => {
          if (isAuthenticating || !response || !response.credential) return;
          isAuthenticating = true;
          try {
            const payload = JSON.parse(atob(response.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
            if (payload && payload.email) localStorage.setItem('ec_last_email', payload.email);
          } catch (e) {}
          window.AppAPI.setIdToken(response.credential);
          await loadBootstrap();
        }
      };
      if (savedHint) initOpts.login_hint = savedHint;
      window.google.accounts.id.initialize(initOpts);
      const slot = document.getElementById('gsi-button-slot');
      if (slot) window.google.accounts.id.renderButton(slot, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular' });
      if (!disableAuto) {
        try { window.google.accounts.id.prompt(); } catch (e) {}
      }
    };
    initGsi();
  }

  async function loadBootstrap() {
    document.getElementById('app').innerHTML = '<div class="boot-screen"><div class="spinner"></div><p>Cargando panel clínico...</p></div>';
    let res;
    try {
      res = await window.AppAPI.clinicianBootstrap();
    } catch (err) {
      authAttemptFailed = true;
      isAuthenticating = false;
      if (err && err.code === 'UNAUTHORIZED') {
        window.AppAPI.clearAllAuth();
        renderAuthScreen(err.message);
      } else {
        renderAuthScreen('No se pudo conectar con el servidor: ' + (err && err.message ? err.message : String(err)));
      }
      return;
    }
    authAttemptFailed = false;
    isAuthenticating = false;
    state.data = res;
    state.authenticated = true;
    state.lastSyncAt = new Date().toISOString();
    syncRemoteReportConfig(res);
    await tryAutoUnlockVault();
    if (!state._exportSelectedIds && res.pacientes) state._exportSelectedIds = res.pacientes.map(p => p.paciente_id);
    if (!state.selectedPatientId && res.pacientes && res.pacientes.length) {
      const sortedInit = res.pacientes.slice().sort((a, b) => {
        const ka = state.vaultUnlocked ? window.AppAPI.formatVaultSortKey(state.vaultNames[a.paciente_id], a.paciente_id) : String(a.paciente_id).toLowerCase();
        const kb = state.vaultUnlocked ? window.AppAPI.formatVaultSortKey(state.vaultNames[b.paciente_id], b.paciente_id) : String(b.paciente_id).toLowerCase();
        return ka.localeCompare(kb, 'es', { sensitivity: 'base', numeric: true });
      });
      state.selectedPatientId = sortedInit[0].paciente_id;
    }
    try {
      renderApp();
    } catch (renderErr) {
      console.error('Error al renderizar panel clínico:', renderErr);
      renderRenderErrorScreen(renderErr);
    }
  }

  async function syncInPlace() {
    if (state.isSyncing) return;
    state.isSyncing = true;
    const btn = document.getElementById('btn-refresh');
    if (btn) { btn.disabled = true; btn.classList.add('is-syncing'); const lbl = btn.querySelector('.sync-btn-label'); if (lbl) lbl.textContent = 'Sincronizando...'; }
    const prevSubKeys = new Set((state.data && state.data.respuestas || []).filter(r => r.fecha_envio).map(r => String(r.sub_token || r.token)));
    try {
      const res = await window.AppAPI.clinicianBootstrap();
      state.data = res;
      state.lastSyncAt = new Date().toISOString();
      syncRemoteReportConfig(res);
      await tryAutoUnlockVault();
      const newSubs = (res.respuestas || []).filter(r => r.fecha_envio && !prevSubKeys.has(String(r.sub_token || r.token)));
      state.isSyncing = false;
      renderApp();
      showToast(newSubs.length ? `Sincronizado · ${newSubs.length} escala(s) nueva(s).` : `Al día · actualizado ${formatSyncTime(state.lastSyncAt)}.`);
    } catch (err) {
      state.isSyncing = false;
      if (err && err.code === 'UNAUTHORIZED') {
        window.AppAPI.clearAllAuth();
        renderAuthScreen(err.message);
        return;
      }
      renderApp();
      showToast('No se pudo sincronizar: ' + (err && err.message ? err.message : 'revisá tu conexión'));
    }
  }

  // ===========================================================================
  // ENCABEZADO + NAVEGACIÓN
  // ===========================================================================
  function renderTopbar() {
    const cfg = window.APP_CONFIG, isDemo = window.AppAPI.isDemoMode();
    return `
      <header class="topbar">
        <div class="topbar-inner">
          <div style="display:flex;align-items:center;gap:9px;min-width:0;">
            <img src="icon-192.png" alt="" style="width:28px;height:28px;border-radius:7px;flex-shrink:0;">
            <div style="min-width:0;">
              <h1 class="brand-title">${esc(cfg.APP_SHORT_NAME)} ${isDemo ? '<span class="badge badge-warn" style="margin-left:4px;">Demo</span>' : ''}</h1>
              <p class="brand-sub">${esc(cfg.CLINICIAN_NAME)} · v${esc(cfg.APP_VERSION)}</p>
            </div>
          </div>
          <nav class="top-nav" aria-label="Navegación principal">
            <button type="button" class="top-nav-btn ${state.activeNav === 'pacientes' ? 'active' : ''}" data-nav="pacientes">Pacientes</button>
            <button type="button" class="top-nav-btn ${state.activeNav === 'escalas' ? 'active' : ''}" data-nav="escalas">Escalas</button>
            <button type="button" class="top-nav-btn ${state.activeNav === 'config' ? 'active' : ''}" data-nav="config">Configuración</button>
          </nav>
          <div class="topbar-actions">
            <div class="sync-wrap">
              <button type="button" class="btn btn-sm btn-sync-topbar ${state.isSyncing ? 'is-syncing' : ''}" id="btn-refresh" ${state.isSyncing ? 'disabled' : ''}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                <span class="sync-btn-label"><span class="sync-lbl-full">Sincronizar escalas</span><span class="sync-lbl-short">Sincronizar</span></span>
              </button>
              ${state.lastSyncAt ? `<span class="sync-time-label">Últ. act.: ${esc(formatSyncTime(state.lastSyncAt))}</span>` : ''}
            </div>
          </div>
        </div>
      </header>`;
  }

  function renderMobileBottomNav() {
    return `
      <nav class="mobile-bottom-nav" aria-label="Navegación móvil">
        <button type="button" class="mbn-btn ${state.activeNav === 'pacientes' ? 'active' : ''}" data-nav="pacientes">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span>Pacientes</span>
        </button>
        <button type="button" class="mbn-btn ${state.activeNav === 'escalas' ? 'active' : ''}" data-nav="escalas">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          <span>Escalas</span>
        </button>
        <button type="button" class="mbn-btn ${state.activeNav === 'config' ? 'active' : ''}" data-nav="config">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/></svg>
          <span>Config.</span>
        </button>
      </nav>`;
  }

  function renderApp() {
    window.SettingsUI.applyTheme(window.AppAPI.getPrefs().theme);
    document.body.classList.toggle('mobile-detail-open', state.activeNav === 'pacientes' && state.mobileDetailOpen);

    let contentHtml = '';
    if (state.activeNav === 'pacientes') contentHtml = renderPatientsWorkspace();
    if (state.activeNav === 'escalas')   contentHtml = window.ManualUI.renderPage(state);
    if (state.activeNav === 'config')    contentHtml = window.SettingsUI.renderPage(state);

    document.getElementById('app').innerHTML = renderTopbar() + contentHtml + renderMobileBottomNav();
    bindGlobalEvents();

    if (state.activeNav === 'pacientes') bindWorkspaceEvents();
    if (state.activeNav === 'escalas')   window.ManualUI.bindEvents(state, { showToast, rerender: renderApp });
    if (state.activeNav === 'config')    window.SettingsUI.bindEvents(state, { showToast, rerender: renderApp, reloadAll: loadBootstrap, onLogout: doLogout });
  }

  function doLogout() {
    window.AppAPI.clearAllAuth();
    state.vaultUnlocked = false; state.vaultNames = {}; state.vaultPassphrase = '';
    try { if (window.google && window.google.accounts && window.google.accounts.id) window.google.accounts.id.disableAutoSelect(); } catch (e) {}
    renderAuthScreen('Sesión cerrada en este dispositivo.');
  }

  function bindGlobalEvents() {
    document.querySelectorAll('[data-nav]').forEach(btn => btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-nav');
      if (target === 'pacientes' && state.activeNav === 'pacientes') state.mobileDetailOpen = false;
      state.activeNav = target;
      renderApp();
      window.scrollTo({ top: 0 });
    }));
    const refBtn = document.getElementById('btn-refresh');
    if (refBtn) refBtn.addEventListener('click', () => syncInPlace());

    document.querySelectorAll('[data-help-key]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation(); e.preventDefault();
      window.ManualUI.showHelpModal(btn.getAttribute('data-help-key'));
    }));
  }

  // ===========================================================================
  // ÁREA DE PACIENTES
  // ===========================================================================
  function renderPatientsWorkspace() {
    const q = state.searchQuery.trim().toLowerCase();
    const hideTests = !!window.AppAPI.getPrefs().hideTestCases;
    const allPacs = state.data.pacientes || [];
    const hasTests = allPacs.some(p => String(p.paciente_id).indexOf('TEST-') === 0);
    const pacientes = allPacs.filter(p => {
      if (hideTests && String(p.paciente_id).indexOf('TEST-') === 0) return false;
      if (!q) return true;
      const dn = displayPatientListName(p.paciente_id).toLowerCase();
      const dnNat = displayPatientName(p.paciente_id).toLowerCase();
      return dn.indexOf(q) !== -1 || dnNat.indexOf(q) !== -1 || String(p.paciente_id).toLowerCase().indexOf(q) !== -1 || String(p.notas_clinicas || '').toLowerCase().indexOf(q) !== -1;
    }).sort((a, b) => {
      const ka = state.vaultUnlocked ? window.AppAPI.formatVaultSortKey(state.vaultNames[a.paciente_id], a.paciente_id) : String(a.paciente_id).toLowerCase();
      const kb = state.vaultUnlocked ? window.AppAPI.formatVaultSortKey(state.vaultNames[b.paciente_id], b.paciente_id) : String(b.paciente_id).toLowerCase();
      return ka.localeCompare(kb, 'es', { sensitivity: 'base', numeric: true });
    });
    const current = (state.data.pacientes || []).find(p => p.paciente_id === state.selectedPatientId) || null;
    const unrevAll = getUnreviewedSubmissions(null);
    const S = window.AppScoring;

    const novedadesHtml = unrevAll.length ? `
      <div class="card novedades-card">
        <div class="novedades-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="badge badge-accent">Novedades</span>
            <strong style="font-size:0.92rem;">${unrevAll.length} escala(s) completada(s) sin revisar</strong>
          </div>
          <button type="button" class="btn btn-sm btn-ghost" id="btn-mark-all-reviewed">Marcar todas como revisadas</button>
        </div>
        <div class="novedades-list">
          ${unrevAll.slice(0, 8).map(r => {
            const pLabel = displayPatientListName(r.paciente_id);
            const who = r.rol === 'Allegado' ? (r.vinculo || 'Allegado') : 'Paciente';
            return `<button type="button" class="novedad-chip" data-open-novedad-pid="${esc(r.paciente_id)}" data-open-novedad-tok="${esc(r.rol === 'Paciente' ? r.token : '')}">
              <strong>${esc(pLabel)}</strong> · ${esc(who)} <span class="muted">(${S.formatDateAR(r.fecha_envio)})</span>
            </button>`;
          }).join('')}
          ${unrevAll.length > 8 ? `<span class="small muted" style="align-self:center;">+${unrevAll.length - 8} más</span>` : ''}
        </div>
      </div>` : '';

    return `
      <main class="container-wide">
        ${novedadesHtml}
        <div class="clinician-layout">
          <aside class="card sidebar-card">
            <div class="card-header" style="margin-bottom:8px;">
              <h2 class="card-title">Pacientes (${pacientes.length})</h2>
              <button type="button" class="btn btn-sm btn-primary" id="btn-new-patient">Nuevo</button>
            </div>
            <input type="search" id="inp-search-patient" class="input" placeholder="Buscar por apellido, nombre o código..." value="${esc(state.searchQuery)}">${hasTests ? `<label class="hide-tests-toggle"><input type="checkbox" id="chk-hide-tests" ${hideTests ? 'checked' : ''}><span>Ocultar casos de prueba (TEST-*)</span></label>` : ''}
            <div class="patient-list">
              ${pacientes.length === 0 ? '<p class="small muted" style="padding:10px 4px;">No hay pacientes registrados.</p>' : pacientes.map(p => {
                const pid = p.paciente_id, dn = displayPatientListName(pid);
                const pacRespList = (state.data.respuestas || []).filter(r => r.paciente_id === pid && r.fecha_envio && r.rol === 'Paciente');
                const infRespList = (state.data.respuestas || []).filter(r => r.paciente_id === pid && r.fecha_envio && r.rol === 'Allegado');
                const entList = (state.data.entrevistas_clinicas || []).filter(e => e.paciente_id === pid);
                const scaleTotal = pacRespList.reduce((acc, r) => acc + Object.keys(r.respuestas || {}).length, 0);
                const infCount = infRespList.length;
                const entCount = entList.length;
                const allDates = [
                  ...pacRespList.map(r => r.fecha_envio),
                  ...infRespList.map(r => r.fecha_envio),
                  ...entList.map(e => e.fecha)
                ].filter(Boolean).sort((a, b) => String(b).localeCompare(String(a)));
                const lastDateStr = allDates.length ? S.formatDateAR(allDates[0]) : '';
                const alerts = getPatientSafetyAlerts(pid);
                const unrevCount = getUnreviewedSubmissions(pid).length;
                const countParts = [];
                if (scaleTotal) countParts.push(`${scaleTotal} ${scaleTotal === 1 ? 'escala' : 'escalas'}`);
                if (infCount) countParts.push(`${infCount} ${infCount === 1 ? 'allegado' : 'allegados'}`);
                if (entCount) countParts.push(`${entCount} ${entCount === 1 ? 'entrevista' : 'entrevistas'}`);
                return `
                  <button type="button" class="patient-item ${pid === state.selectedPatientId ? 'active' : ''}" data-select-patient="${esc(pid)}">
                    <div class="patient-item-top">
                      <span class="patient-item-name">${esc(dn)}</span>
                      <div style="display:flex;gap:4px;flex-shrink:0;">
                        ${unrevCount ? `<span class="badge badge-accent" style="padding:1px 7px;font-size:0.7rem;">${unrevCount === 1 ? 'Nueva' : unrevCount + ' nuevas'}</span>` : ''}
                        ${alerts.length ? '<span class="badge badge-alert" style="padding:1px 6px;font-size:0.7rem;">Riesgo</span>' : ''}
                      </div>
                    </div>
                    <div class="patient-item-sub">
                      ${hasVisibleRealName(pid) ? `<span>${esc(pid)}</span>` : ''}
                      ${hasVisibleRealName(pid) && lastDateStr ? '<span>·</span>' : ''}
                      ${lastDateStr ? `<span>Últ.: ${esc(lastDateStr)}</span>` : (!hasVisibleRealName(pid) ? '<span>Sin evaluaciones</span>' : '')}
                    </div>
                    ${countParts.length ? `<div class="patient-item-counts">${countParts.map(cp => `<span class="pi-count-pill">${esc(cp)}</span>`).join('')}</div>` : ''}
                  </button>`;
              }).join('')}
            </div>
          </aside>

          <section class="patient-detail-pane">
            ${current ? renderPatientDetail(current) : `
              <div class="card" style="text-align:center;padding:42px 20px;">
                <h2 class="card-title">Seleccioná un paciente o creá uno nuevo</h2>
                <button type="button" class="btn btn-primary" id="btn-empty-new" style="margin-top:14px;">Nuevo paciente</button>
              </div>`}
          </section>
        </div>
      </main>`;
  }

  function renderPatientDetail(p) {
    const S = window.AppScoring, pid = p.paciente_id, dispName = displayPatientName(pid);
    const age = S.calcExactAge(p.fecha_nacimiento, p.anio_nacimiento), baremo = p.baremo_bdefs || p.sexo || 'Combinado';
    const asigs = (state.data.asignaciones || []).filter(a => a.paciente_id === pid).sort((a, b) => String(b.creado_en).localeCompare(String(a.creado_en)));
    const allRespRows = (state.data.respuestas || []).filter(r => r.paciente_id === pid);
    const allSubs = allRespRows.filter(r => r.fecha_envio).sort((a, b) => String(b.fecha_envio).localeCompare(String(a.fecha_envio)));
    const pacSubs = allSubs.filter(s => s.rol === 'Paciente');
    const infSubs = allSubs.filter(s => s.rol === 'Allegado');
    const cgis = (state.data.evaluaciones_clinicas || []).filter(e => e.paciente_id === pid).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    const ents = (state.data.entrevistas_clinicas || []).filter(e => e.paciente_id === pid).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));

    let tabContent = '';
    if (state.activeTab === 'resumen')      tabContent = window.ResultsUI.render({ p, pacSubs, infSubs, ents, state, safetyAlerts: getPatientSafetyAlerts(pid) });
    if (state.activeTab === 'respuestas')   tabContent = window.ResponsesUI.render({ p, pacSubs, infSubs, state });
    if (state.activeTab === 'longitudinal') tabContent = renderTabLongitudinal(p, allSubs, cgis, ents);
    if (state.activeTab === 'asignaciones') tabContent = renderTabAsignaciones(p, asigs, allRespRows);

    const pencilSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>';

    return `
      <button type="button" class="btn btn-sm mobile-back-btn" id="btn-mobile-back">← Pacientes</button>
      <div class="card patient-header-card" style="margin-bottom:14px;">
        <div class="patient-header-top">
          <div class="patient-header-id">
            <div class="patient-header-name-row">
              <h2 class="card-title" style="font-size:1.22rem;">${esc(dispName)}</h2>
              <button type="button" class="btn-icon-edit" id="btn-edit-patient" title="Editar ficha del paciente" aria-label="Editar ficha del paciente">${pencilSvg}</button>
            </div>
            <div class="patient-header-meta-row">
              ${hasVisibleRealName(pid) ? `<span class="badge badge-primary">${esc(pid)}</span>` : ''}
              ${age !== null ? `<span class="badge">${age} años</span>` : ''}
              <span class="badge">Baremo: ${esc(baremo)}</span>
              ${p.identidad_genero ? `<span class="badge">${esc(p.identidad_genero)}</span>` : ''}
            </div>
          </div>
          <div class="patient-header-actions">
            <button type="button" class="btn btn-sm btn-primary" id="btn-assign-scales">Asignar escalas</button>
            <button type="button" class="btn btn-sm btn-accent" id="btn-eval-consult">Evaluar en consulta</button>
          </div>
        </div>
        ${p.notas_clinicas ? `<div class="patient-header-notes">${esc(p.notas_clinicas)}</div>` : ''}
      </div>

      ${(() => {
        const unrev = getUnreviewedSubmissions(pid);
        if (!unrev.length) return '';
        const listTxt = unrev.map(r => `${r.rol === 'Allegado' ? (r.vinculo || 'Allegado') : 'Paciente'} (${S.formatDateAR(r.fecha_envio)})`).join(' · ');
        return `<div class="patient-new-banner">
          <div><strong>${unrev.length === 1 ? 'Escala nueva sin revisar:' : `${unrev.length} escalas nuevas sin revisar:`}</strong> <span class="small">${esc(listTxt)}</span></div>
          <button type="button" class="btn btn-sm btn-accent" id="btn-mark-patient-reviewed">${unrev.length === 1 ? 'Marcar como revisada' : 'Marcar como revisadas'}</button>
        </div>`;
      })()}

      <div class="tabs-bar" role="tablist">
        <button type="button" class="tab-btn ${state.activeTab === 'resumen' ? 'active' : ''}" data-tab="resumen">Resultados y gráficos</button>
        <button type="button" class="tab-btn ${state.activeTab === 'respuestas' ? 'active' : ''}" data-tab="respuestas">Respuestas y comentarios (${allSubs.length})</button>
        <button type="button" class="tab-btn ${state.activeTab === 'longitudinal' ? 'active' : ''}" data-tab="longitudinal">Evolución longitudinal</button>
        <button type="button" class="tab-btn ${state.activeTab === 'asignaciones' ? 'active' : ''}" data-tab="asignaciones">Escalas asignadas (${asigs.length})</button>
      </div>

      ${tabContent}`;
  }

  // ===========================================================================
  // PESTAÑA 3: EVOLUCIÓN LONGITUDINAL + CGI
  // ===========================================================================
  function renderTabLongitudinal(p, subs, cgis, ents) {
    const S = window.AppScoring, C = window.AppCharts;
    const fmtVal = (v, unit) => `${String(v).replace('.', ',')}${unit || ''}`;

    const groups = [
      {
        title: 'Trastorno bipolar',
        items: [
          { k: 'bipolarity_index', title: 'Bipolarity Index', max: 100, unit: '/100', cut: { value: 50, label: 'Alta prob. (50)', color: 'warn' }, isConsult: true },
          { k: 'ymrs', title: 'YMRS', max: 60, unit: '/60', cut: { value: 13, label: 'Hipo. (13)', color: 'warn' }, isConsult: true },
          { k: 'fast', title: 'FAST', max: 72, unit: '/72', cut: { value: 21, label: 'Mod. (21)', color: 'warn' }, isConsult: true }
        ]
      },
      {
        title: 'Depresión y riesgo',
        items: [
          { k: 'madrs', title: 'MADRS', max: 60, unit: '/60', cut: { value: 20, label: 'Mod. (20)', color: 'warn' }, isConsult: true },
          { k: 'phq9',  title: 'PHQ-9', max: 27, unit: '/27', cut: { value: 10, label: 'Corte (10)', color: 'warn' } }
        ]
      },
      {
        title: 'Sueño y cronotipo',
        items: [
          { k: 'isi', title: 'ISI — Insomnio', max: 28, unit: '/28', cut: { value: 15, label: 'Clín. (15)', color: 'alert' } },
          { k: 'ess', title: 'Epworth (ESS)', max: 24, unit: '/24', cut: { value: 11, label: 'Leve (11)', color: 'warn' } }
        ]
      },
      {
        title: 'Ansiedad',
        items: [
          { k: 'gad7',    title: 'GAD-7', max: 21, unit: '/21', cut: { value: 10, label: 'Corte (10)', color: 'warn' } },
          { k: 'spin',    title: 'SPIN', max: 68, unit: '/68', cut: { value: 19, label: 'Tamiz. (19)', color: 'warn' } },
          { k: 'pdss_sr', title: 'PDSS-SR', max: 28, unit: '/28', cut: { value: 6, label: 'Corte (6)', color: 'warn' } }
        ]
      },
      {
        title: 'TOC (Obsesiones y compulsiones)',
        items: [
          { k: 'ybocs', title: 'Y-BOCS', max: 40, unit: '/40', cut: { value: 16, label: 'Mod. (16)', color: 'warn' }, isConsult: true },
          { k: 'ocir',  title: 'OCI-R', max: 72, unit: '/72', cut: { value: 21, label: 'Corte (21)', color: 'warn' } }
        ]
      },
      {
        title: 'Trauma y regulación emocional',
        items: [
          { k: 'pcl5',    title: 'PCL-5 (TEPT)', max: 80, unit: '/80', cut: { value: 33, label: 'Corte (33)', color: 'alert' } },
          { k: 'ders_sf', title: 'DERS-SF', max: 90, unit: '/90', cut: { value: 55, label: 'Marc. (55)', color: 'warn' } }
        ]
      },
      {
        title: 'TDAH y Desconexión Cognitiva',
        items: [
          { k: 'asrs_parta',  title: 'ASRS v1.1 (Parte A)', max: 6, unit: '/6', cut: { value: 4, label: 'Corte (4)', color: 'alert' } },
          {
            type: 'baars_combo',
            title: 'BAARS-IV Actual + SCT',
            max: 9, unit: '/9',
            cut: { value: 5, label: 'Corte adulto (≥5)', color: 'alert' }
          },
          { k: 'aci_core10',  title: 'ACI — Núcleo CDS', max: 30, unit: '/30', cut: { value: 15, label: 'Mod. (15)', color: 'warn' } },
          { k: 'bdefs_total', title: 'BDEFS-LF (Puntaje total)', max: 356, unit: '', cut: { value: 222, label: 'Ref. (222)', color: 'warn' } },
          { k: 'bfis_mean',   title: 'BFIS-LF (Deterioro medio)', max: 9, unit: '/9', cut: { value: 5, label: 'Mod. (5)', color: 'warn' } }
        ]
      },
      {
        title: 'Tamizajes diferenciales y alimentación',
        items: [
          { k: 'audit',   title: 'AUDIT (Alcohol)', max: 40, unit: '/40', cut: { value: 8, label: 'Riesgo (8)', color: 'warn' } },
          { k: 'dast10',  title: 'DAST-10 (Sustancias)', max: 10, unit: '/10', cut: { value: 3, label: 'Mod. (3)', color: 'warn' } },
          { k: 'msi_bpd', title: 'MSI-BPD', max: 10, unit: '/10', cut: { value: 7, label: 'Corte (7)', color: 'alert' } },
          { k: 'bes',     title: 'BES (Atracones)', max: 46, unit: '/46', cut: { value: 18, label: 'Mod. (18)', color: 'warn' } }
        ]
      },
      {
        title: 'Seguimiento psicofarmacológico y bienestar',
        items: [
          { k: 'who5_pct',      title: 'WHO-5 — Bienestar OMS', max: 100, unit: '%', cut: { value: 50, label: 'Umbral (50%)', color: 'warn' } },
          { k: 'fibser_burden', title: 'FIBSER — Interferencia efectos adversos', max: 6, unit: '/6', cut: { value: 3, label: 'Revisar (3)', color: 'warn' } },
          { k: 'salsex',        title: 'PRSexDQ-SALSEX — Esfera sexual', max: 15, unit: '/15', cut: { value: 6, label: 'Mod. (6)', color: 'warn' } }
        ]
      },
      {
        title: 'Evaluación clínica global (CGI)',
        items: [
          { k: 'cgi_s', title: 'CGI-S — Gravedad Clínica Global', max: 7, unit: '/7', cut: null, isConsult: true }
        ]
      }
    ];

    const sectionsHtml = [];
    groups.forEach(grp => {
      const accs = [];
      grp.items.forEach(item => {
        if (item.type === 'baars_combo') {
          const pInat = S.buildLongitudinalSeries(subs, cgis, ents, 'baars_act_inat');
          const pHi   = S.buildLongitudinalSeries(subs, cgis, ents, 'baars_act_hi');
          const pSct  = S.buildLongitudinalSeries(subs, cgis, ents, 'baars_act_sct');
          if (pInat.length < 2) return;
          const summaryTxt = `Inat. ${pInat[0].value}→${pInat[pInat.length - 1].value} · H/I ${pHi[0].value}→${pHi[pHi.length - 1].value} · SCT ${pSct[0].value}→${pSct[pSct.length - 1].value}`;
          const chart = C.svgMultiLineChart([
            { idx: 0, label: 'Inatención', points: pInat },
            { idx: 1, label: 'Hiperact./Imp.', points: pHi },
            { idx: 2, label: 'SCT / CDS', points: pSct }
          ], item.max, item.unit, item.cut);
          accs.push(`
            <details class="long-scale-acc">
              <summary>
                <div class="long-acc-left"><strong>${esc(item.title)}</strong></div>
                <div class="long-acc-right">
                  <span class="long-trend-pill">${esc(summaryTxt)}</span>
                  <span class="small muted">${pInat.length} fechas</span>
                  <span class="disorder-chevron">▼</span>
                </div>
              </summary>
              <div class="long-acc-body"><div class="chart-scroll-wrap"><div class="chart-scroll-inner">${chart}</div></div></div>
            </details>`);
          return;
        }
        const pts = S.buildLongitudinalSeries(subs, cgis, ents, item.k);
        if (pts.length < 2) return;
        const firstVal = pts[0].value, lastVal = pts[pts.length - 1].value;
        const trendTxt = `${fmtVal(firstVal, item.unit)} → ${fmtVal(lastVal, item.unit)}`;
        const chart = C.svgLineChart(pts, item.max, item.unit, item.cut);
        accs.push(`
          <details class="long-scale-acc">
            <summary>
              <div class="long-acc-left">
                <strong>${esc(item.title)}</strong>
                ${item.isConsult ? '<span class="badge-consult">En consulta</span>' : ''}
              </div>
              <div class="long-acc-right">
                <span class="long-trend-pill">${esc(trendTxt)}</span>
                <span class="small muted">${pts.length} fechas</span>
                <span class="disorder-chevron">▼</span>
              </div>
            </summary>
            <div class="long-acc-body"><div class="chart-scroll-wrap"><div class="chart-scroll-inner">${chart}</div></div></div>
          </details>`);
      });

      if (accs.length) {
        sectionsHtml.push(`
          <div class="long-path-group">
            <h4 class="long-path-title">${esc(grp.title)}</h4>
            <div class="long-acc-list">${accs.join('')}</div>
          </div>`);
      }
    });

    return `
      <div class="card">
        <div style="margin-bottom:10px;">
          <h3 class="card-title">Evolución longitudinal</h3>
          <p class="card-desc">Se muestran únicamente las escalas con 2 o más fechas registradas, agrupadas por patología. Tocá cualquiera para desplegar su curva.</p>
        </div>
        ${sectionsHtml.length ? sectionsHtml.join('') : '<p class="small muted" style="padding:10px 0;">Todavía no hay escalas con más de una fecha registrada para graficar evolución.</p>'}
      </div>

      <div class="card">
        <h3 class="card-title">Impresión Clínica Global (CGI-S / CGI-I)</h3>
        <div class="form-grid" style="margin-top:10px;">
          <div class="field"><label>Fecha</label><input type="date" id="cgi-fecha" class="input" value="${new Date().toISOString().slice(0, 10)}"></div>
          <div class="field"><label>CGI-S (Gravedad)</label><select id="cgi-s" class="select"><option value="">Sin especificar</option>${Object.entries(S.CGI_S_LABELS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div>
          <div class="field"><label>CGI-I (Cambio)</label><select id="cgi-i" class="select"><option value="">Sin especificar</option>${Object.entries(S.CGI_I_LABELS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label>Nota clínica</label><input type="text" id="cgi-notas" class="input" placeholder="Ajuste farmacológico, respuesta, tolerabilidad..."></div>
        <button type="button" class="btn btn-sm btn-primary" id="btn-save-cgi">Registrar CGI</button>

        ${cgis.length ? `
          <div class="table-wrap desktop-table-only" style="margin-top:14px;">
            <table class="data-table"><thead><tr><th>Fecha</th><th>CGI-S</th><th>CGI-I</th><th>Notas</th><th></th></tr></thead>
            <tbody>${cgis.map(c => `<tr><td>${S.formatDateAR(c.fecha)}</td><td>${c.cgi_s ? esc(S.CGI_S_LABELS[c.cgi_s]) : '—'}</td><td>${c.cgi_i ? esc(S.CGI_I_LABELS[c.cgi_i]) : '—'}</td><td>${esc(c.notas || '—')}</td><td><button type="button" class="btn btn-sm btn-danger" data-del-cgi="${esc(c.eval_id)}">Borrar</button></td></tr>`).join('')}</tbody></table>
          </div>
          <div class="mobile-card-list" style="margin-top:12px;">
            ${cgis.map(c => `<div class="m-row-card"><div style="display:flex;justify-content:space-between;"><strong>${S.formatDateAR(c.fecha)}</strong><button type="button" class="btn btn-sm btn-danger" data-del-cgi="${esc(c.eval_id)}">Borrar</button></div><div class="small">CGI-S: ${c.cgi_s ? esc(S.CGI_S_LABELS[c.cgi_s]) : '—'} · CGI-I: ${c.cgi_i ? esc(S.CGI_I_LABELS[c.cgi_i]) : '—'}</div>${c.notas ? `<div class="small muted">${esc(c.notas)}</div>` : ''}</div>`).join('')}
          </div>
        ` : ''}
      </div>`;
  }

  // ===========================================================================
  // PESTAÑA 4: ESCALAS ASIGNADAS (Sin empezar · En proceso · Finalizadas)
  // ===========================================================================
  function countAnsweredInScale(respMap) {
    if (!respMap || typeof respMap !== 'object') return 0;
    return Object.keys(respMap).filter(k => k.indexOf('i') === 0 && respMap[k] !== '' && respMap[k] !== null && respMap[k] !== undefined).length;
  }

  function countCatalogItems(catEntry) {
    if (!catEntry || !catEntry.definicion || !catEntry.definicion.blocks) return 0;
    return catEntry.definicion.blocks.reduce((acc, b) => acc + ((b.items && b.items.length) || 0), 0);
  }

  function computeAssignmentProgress(a, allRespRows, catMap) {
    const rowsForToken = allRespRows.filter(r => r.token === a.token);
    const submittedRows = rowsForToken.filter(r => !!r.fecha_envio);
    const draftRows = rowsForToken.filter(r => !r.fecha_envio);

    if (a.rol === 'Allegado') {
      const doneCnt = submittedRows.length;
      const inProgDrafts = draftRows.filter(d => {
        const rm = d.respuestas || {};
        return Object.keys(rm).some(sid => countAnsweredInScale(rm[sid]) > 0) || !!d.vinculo;
      });
      const isClosed = !!a.cerrada || a.estado === 'Completa' || (a.max_respuestas && doneCnt >= Number(a.max_respuestas));
      let phase = 'sin_empezar', label = 'Sin empezar';
      if (isClosed) { phase = 'finalizada'; label = `Finalizada (${doneCnt})`; }
      else if (doneCnt > 0 || inProgDrafts.length > 0) { phase = 'en_proceso'; label = `En proceso (${doneCnt} fin.${inProgDrafts.length ? ', ' + inProgDrafts.length + ' en curso' : ''})`; }
      else { phase = 'sin_empezar'; label = 'Sin empezar'; }
      return { phase, label, submittedRows, inProgDrafts, scaleChips: [] };
    }

    // Asignación de Paciente
    const row = submittedRows[0] || draftRows[0] || null;
    const rMap = (row && row.respuestas) || {};
    const isFinal = a.estado === 'Enviado' || submittedRows.length > 0;

    let doneScales = 0, progScales = 0, anyAnswered = false;
    const scaleChips = (a.escalas || []).map(sid => {
      const c = catMap[sid];
      const shortName = (c && c.titulo_corto) || sid;
      const totalItems = countCatalogItems(c);
      const answered = countAnsweredInScale(rMap[sid]);
      if (answered > 0) anyAnswered = true;
      if (isFinal) {
        doneScales++;
        return { sid, shortName, st: 'done', detail: '' };
      }
      if (answered === 0) return { sid, shortName, st: 'todo', detail: '' };
      if (totalItems > 0 && answered >= totalItems) {
        doneScales++;
        return { sid, shortName, st: 'done', detail: `${answered}/${totalItems}` };
      }
      progScales++;
      return { sid, shortName, st: 'prog', detail: totalItems > 0 ? `${answered}/${totalItems}` : `${answered} ít.` };
    });

    let phase = 'sin_empezar', label = 'Sin empezar';
    if (isFinal) { phase = 'finalizada'; label = 'Finalizada'; }
    else if (anyAnswered) { phase = 'en_proceso'; label = `En proceso (${doneScales}/${(a.escalas || []).length})`; }
    else { phase = 'sin_empezar'; label = 'Sin empezar'; }

    return { phase, label, submittedRows, inProgDrafts: [], scaleChips };
  }

  function renderTabAsignaciones(p, asigs, allRespRows) {
    const S = window.AppScoring, catMap = {};
    (state.data.catalogo || []).forEach(c => { catMap[c.scale_id] = c; });
    if (!asigs.length) return '<div class="card"><p class="muted">Todavía no hay escalas asignadas. Tocá <strong>Asignar escalas</strong> arriba.</p></div>';

    const enriched = asigs.map(a => ({ a, prog: computeAssignmentProgress(a, allRespRows, catMap) }));
    const counts = {
      todas: enriched.length,
      sin_empezar: enriched.filter(x => x.prog.phase === 'sin_empezar').length,
      en_proceso:  enriched.filter(x => x.prog.phase === 'en_proceso').length,
      finalizada:  enriched.filter(x => x.prog.phase === 'finalizada').length
    };
    const filtered = state.asigFilter === 'todas' ? enriched : enriched.filter(x => x.prog.phase === state.asigFilter);

    const statusBadge = (prog) => {
      const hasNew = (prog.submittedRows || []).some(r => r.fecha_envio && !String(r.revisado_en || '').trim());
      const newTag = hasNew ? ' <span class="badge badge-accent" style="margin-left:4px;">Nueva</span>' : '';
      if (prog.phase === 'finalizada') return `<span class="badge badge-ok">${esc(prog.label)}</span>${newTag}`;
      if (prog.phase === 'en_proceso') return `<span class="badge badge-warn">${esc(prog.label)}</span>${newTag}`;
      return `<span class="badge">${esc(prog.label)}</span>`;
    };

    const renderScalesDetail = (a, prog) => {
      if (a.rol === 'Allegado') {
        const names = (a.escalas || []).map(sid => (catMap[sid] && catMap[sid].titulo_corto) || sid).join(', ');
        const doneBadges = prog.submittedRows.map(r => {
          const isUnrev = !String(r.revisado_en || '').trim();
          return `<span class="badge badge-ok">${esc(r.vinculo || 'Allegado')} · Finalizada (${S.formatDateAR(r.fecha_envio)})${isUnrev ? ' <strong style="color:var(--accent);">· Nueva</strong>' : ''} <button type="button" data-del-resp="${esc(r.sub_token)}" style="border:none;background:none;color:inherit;cursor:pointer;font-weight:800;margin-left:3px;" title="Eliminar solo esta respuesta">×</button></span>`;
        }).join('');
        const progBadges = prog.inProgDrafts.map(r => `<span class="badge badge-warn">${esc(r.vinculo || 'Allegado')} · En proceso</span>`).join('');
        const emptyInfo = (!prog.submittedRows.length && !prog.inProgDrafts.length)
          ? `<div class="small muted" style="margin-top:4px;">Enlace compartido sin respuestas aún${a.max_respuestas ? ' (cupo ' + a.max_respuestas + ')' : ''}.</div>`
          : `<div style="margin-top:6px;display:flex;gap:5px;flex-wrap:wrap;">${doneBadges}${progBadges}</div>`;
        return `<div>${esc(names)}</div>${a.notas_asignacion ? `<div class="small muted">${esc(a.notas_asignacion)}</div>` : ''}${emptyInfo}`;
      }
      const chips = prog.scaleChips.map(ch => `
        <span class="scale-status-chip st-${ch.st}" title="${ch.st === 'done' ? 'Finalizada' : (ch.st === 'prog' ? 'En proceso' : 'Sin empezar')}">
          <span class="st-dot"></span>${esc(ch.shortName)}${ch.detail ? ` (${esc(ch.detail)})` : ''}
        </span>
      `).join('');
      return `<div class="scale-status-list">${chips}</div>${a.notas_asignacion ? `<div class="small muted" style="margin-top:4px;">${esc(a.notas_asignacion)}</div>` : ''}`;
    };

    const renderActions = (a, prog) => {
      const link = getPatientLink(a.token, { rol: a.rol, variante_idioma: a.variante_idioma });
      if (a.rol === 'Allegado') {
        return `
          ${!a.cerrada ? `<button type="button" class="btn btn-sm btn-primary" data-copy-inv="${esc(link)}" data-inv-rol="Allegado">Copiar invitación</button>` : ''}
          <button type="button" class="btn btn-sm" data-toggle-closed="${esc(a.token)}" data-next-closed="${a.cerrada ? '0' : '1'}">${a.cerrada ? 'Reabrir enlace' : 'Cerrar enlace'}</button>
          <button type="button" class="btn btn-sm btn-danger" data-del-asig="${esc(a.token)}">Eliminar</button>`;
      }
      return `
        ${prog.phase !== 'finalizada' ? `<button type="button" class="btn btn-sm btn-primary" data-copy-inv="${esc(link)}" data-inv-rol="Paciente">Copiar invitación</button>` : ''}
        ${prog.phase === 'finalizada' ? `<button type="button" class="btn btn-sm" data-view-sub="${esc(a.token)}">Ver resultados</button>` : ''}
        ${prog.phase === 'finalizada' ? `<button type="button" class="btn btn-sm" data-reopen-asig="${esc(a.token)}">Reabrir</button>` : ''}
        <button type="button" class="btn btn-sm btn-danger" data-del-asig="${esc(a.token)}">Eliminar</button>`;
    };

    return `
      <div class="asig-filter-bar">
        <button type="button" class="asig-filter-btn ${state.asigFilter === 'todas' ? 'active' : ''}" data-asig-filter="todas">Todas (${counts.todas})</button>
        <button type="button" class="asig-filter-btn ${state.asigFilter === 'sin_empezar' ? 'active' : ''}" data-asig-filter="sin_empezar">Sin empezar (${counts.sin_empezar})</button>
        <button type="button" class="asig-filter-btn ${state.asigFilter === 'en_proceso' ? 'active' : ''}" data-asig-filter="en_proceso">En proceso (${counts.en_proceso})</button>
        <button type="button" class="asig-filter-btn ${state.asigFilter === 'finalizada' ? 'active' : ''}" data-asig-filter="finalizada">Finalizadas (${counts.finalizada})</button>
      </div>

      ${!filtered.length ? '<div class="card"><p class="small muted">No hay asignaciones en este estado.</p></div>' : `
        <div class="card desktop-table-only">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Fecha</th><th>Destinatario</th><th>Escalas y avance</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                ${filtered.map(({ a, prog }) => `<tr>
                  <td>${S.formatDateAR(a.creado_en)}</td>
                  <td><strong>${a.rol === 'Allegado' ? 'Allegados (compartido)' : 'Paciente'}</strong></td>
                  <td>${renderScalesDetail(a, prog)}</td>
                  <td>${statusBadge(prog)}</td>
                  <td><div style="display:flex;gap:6px;flex-wrap:wrap;">${renderActions(a, prog)}</div></td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="mobile-card-list">
          ${filtered.map(({ a, prog }) => `<div class="m-row-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong>${a.rol === 'Allegado' ? 'Allegados (compartido)' : 'Paciente'} · ${S.formatDateAR(a.creado_en)}</strong>
              ${statusBadge(prog)}
            </div>
            ${renderScalesDetail(a, prog)}
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">${renderActions(a, prog)}</div>
          </div>`).join('')}
        </div>
      `}
      <div class="small muted" style="margin-top:8px;">Referencia por escala: <span class="scale-status-chip st-done"><span class="st-dot"></span>Finalizada</span> <span class="scale-status-chip st-prog"><span class="st-dot"></span>En proceso</span> <span class="scale-status-chip st-todo"><span class="st-dot"></span>Sin empezar</span></div>`;
  }

  // ===========================================================================
  // CALENDARIO DOB + MODALES
  // ===========================================================================
  function attachDobCalendar(wrapEl, hiddenIsoEl, displayInpEl, agePreviewEl) {
    let view = 'years', curYear = 1990, curMonth = 0, selectedIso = hiddenIsoEl.value || '';
    if (selectedIso && /^\d{4}-\d{2}-\d{2}$/.test(selectedIso)) {
      const p = selectedIso.split('-').map(Number); curYear = p[0]; curMonth = p[1] - 1;
      displayInpEl.value = `${String(p[2]).padStart(2, '0')}/${String(p[1]).padStart(2, '0')}/${p[0]}`;
    }
    const updAge = () => { const a = window.AppScoring.calcExactAge(hiddenIsoEl.value, ''); agePreviewEl.textContent = a !== null ? `Edad calculada: ${a} años` : 'Tocá para abrir el calendario o escribí DD/MM/AAAA'; };
    updAge();

    const pop = wrapEl.querySelector('.dob-popover');
    function openCal() {
      if (!pop.classList.contains('hidden')) return;
      view = selectedIso ? 'days' : 'decades';
      pop.classList.remove('hidden');
      renderCal();
    }
    function closeCal() { pop.classList.add('hidden'); }

    displayInpEl.addEventListener('focus', openCal);
    displayInpEl.addEventListener('click', openCal);
    displayInpEl.addEventListener('input', () => {
      const m = displayInpEl.value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) {
        const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]), dt = new Date(y, mo - 1, d);
        if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d && y >= 1900 && y <= new Date().getFullYear()) {
          selectedIso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          hiddenIsoEl.value = selectedIso; curYear = y; curMonth = mo - 1; updAge();
          if (!pop.classList.contains('hidden')) { view = 'days'; renderCal(); }
          return;
        }
      }
      hiddenIsoEl.value = ''; updAge();
    });

    const onOutsideClick = (ev) => {
      if (!document.body.contains(wrapEl)) { document.removeEventListener('mousedown', onOutsideClick); return; }
      if (!wrapEl.contains(ev.target)) closeCal();
    };
    document.addEventListener('mousedown', onOutsideClick);

    function renderCal() {
      let html = '';
      if (view === 'decades') {
        const blocks = []; for (let y = 1920; y <= new Date().getFullYear(); y += 10) blocks.push(y);
        html = `<div class="dob-head"><span class="small" style="font-weight:700;color:var(--primary);">Elegí una década</span><button type="button" class="btn btn-sm btn-ghost" data-dob-close>✕</button></div><div class="dob-grid-3">${blocks.map(dec => `<button type="button" class="dob-cell ${curYear >= dec && curYear < dec + 10 ? 'selected' : ''}" data-pick-dec="${dec}">${dec}–${dec + 9}</button>`).join('')}</div>`;
      } else if (view === 'years') {
        const decStart = Math.floor(curYear / 10) * 10, yrs = Array.from({ length: 12 }, (_, i) => decStart - 1 + i);
        html = `<div class="dob-head"><button type="button" class="dob-nav-btn" data-dob-prev>‹</button><button type="button" class="dob-title-btn" data-dob-up>${decStart} – ${decStart + 9}</button><button type="button" class="dob-nav-btn" data-dob-next>›</button></div><div class="dob-grid-3">${yrs.map(y => `<button type="button" class="dob-cell ${y === curYear ? 'selected' : ''}" data-pick-year="${y}">${y}</button>`).join('')}</div>`;
      } else if (view === 'months') {
        html = `<div class="dob-head"><button type="button" class="dob-nav-btn" data-dob-prev>‹</button><button type="button" class="dob-title-btn" data-dob-up>${curYear}</button><button type="button" class="dob-nav-btn" data-dob-next>›</button></div><div class="dob-grid-3">${MONTHS_ES.map((m, idx) => `<button type="button" class="dob-cell ${idx === curMonth ? 'selected' : ''}" data-pick-month="${idx}">${m}</button>`).join('')}</div>`;
      } else {
        const firstDow = (new Date(curYear, curMonth, 1).getDay() + 6) % 7, days = new Date(curYear, curMonth + 1, 0).getDate(), cells = [];
        for (let i = 0; i < firstDow; i++) cells.push('<span></span>');
        for (let d = 1; d <= days; d++) { const iso = `${curYear}-${String(curMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; cells.push(`<button type="button" class="dob-cell ${iso === selectedIso ? 'selected' : ''}" data-pick-day="${d}">${d}</button>`); }
        html = `<div class="dob-head"><button type="button" class="dob-nav-btn" data-dob-prev>‹</button><button type="button" class="dob-title-btn" data-dob-up>${MONTHS_FULL_ES[curMonth]} ${curYear}</button><button type="button" class="dob-nav-btn" data-dob-next>›</button></div><div class="dob-weekdays"><span>Lu</span><span>Ma</span><span>Mi</span><span>Ju</span><span>Vi</span><span>Sá</span><span>Do</span></div><div class="dob-grid-days">${cells.join('')}</div>`;
      }
      pop.innerHTML = html;
      const cls = pop.querySelector('[data-dob-close]'); if (cls) cls.addEventListener('click', closeCal);
      const up = pop.querySelector('[data-dob-up]'); if (up) up.addEventListener('click', () => { view = view === 'days' ? 'months' : (view === 'months' ? 'years' : 'decades'); renderCal(); });
      const prev = pop.querySelector('[data-dob-prev]'); if (prev) prev.addEventListener('click', () => { if (view === 'years') curYear -= 10; else if (view === 'months') curYear--; else { curMonth--; if (curMonth < 0) { curMonth = 11; curYear--; } } renderCal(); });
      const next = pop.querySelector('[data-dob-next]'); if (next) next.addEventListener('click', () => { if (view === 'years') curYear += 10; else if (view === 'months') curYear++; else { curMonth++; if (curMonth > 11) { curMonth = 0; curYear++; } } renderCal(); });
      pop.querySelectorAll('[data-pick-dec]').forEach(b => b.addEventListener('click', () => { curYear = Number(b.getAttribute('data-pick-dec')); view = 'years'; renderCal(); }));
      pop.querySelectorAll('[data-pick-year]').forEach(b => b.addEventListener('click', () => { curYear = Number(b.getAttribute('data-pick-year')); view = 'months'; renderCal(); }));
      pop.querySelectorAll('[data-pick-month]').forEach(b => b.addEventListener('click', () => { curMonth = Number(b.getAttribute('data-pick-month')); view = 'days'; renderCal(); }));
      pop.querySelectorAll('[data-pick-day]').forEach(b => b.addEventListener('click', () => {
        const d = Number(b.getAttribute('data-pick-day')); selectedIso = `${curYear}-${String(curMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        hiddenIsoEl.value = selectedIso; displayInpEl.value = `${String(d).padStart(2, '0')}/${String(curMonth + 1).padStart(2, '0')}/${curYear}`; updAge(); closeCal();
      }));
    }
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }

  function openPatientModal(existing) {
    const curYear = new Date().getFullYear(), nextNum = String((state.data.pacientes || []).length + 1).padStart(3, '0');
    const pid = existing ? existing.paciente_id : `${window.APP_CONFIG.PATIENT_CODE_PREFIX || 'P'}-${curYear}-${nextNum}`;
    const parsedName = (existing && state.vaultUnlocked) ? window.AppAPI.parseVaultEntry(state.vaultNames[pid]) : { nombre: '', apellido: '' };
    const initDob = existing && existing.fecha_nacimiento ? String(existing.fecha_nacimiento).slice(0, 10) : '';
    const initBaremo = existing ? (existing.baremo_bdefs || existing.sexo || '') : '';
    const initPron = existing ? window.AppScoring.inferPronouns(existing) : 'X';
    const lockedAttr = state.vaultUnlocked ? '' : 'disabled';

    const modal = document.createElement('div'); modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:600px;">
        <h3 class="card-title">${existing ? 'Editar ficha de paciente' : 'Nuevo paciente'}</h3>

        <div class="modal-section-label">1. Identificación</div>
        <div class="form-grid-3">
          <div class="field"><label>Código interno *</label><input type="text" id="mp-code" class="input" value="${esc(pid)}" ${existing ? 'readonly' : ''}></div>
          <div class="field"><label>Apellido${state.vaultUnlocked ? '' : ' (cifrado)'}</label><input type="text" id="mp-apellido" class="input ${state.vaultUnlocked ? '' : 'input-locked'}" value="${esc(parsedName.apellido)}" placeholder="${state.vaultUnlocked ? 'Ej.: García' : 'Bloqueado'}" ${lockedAttr}></div>
          <div class="field"><label>Nombre${state.vaultUnlocked ? '' : ' (cifrado)'}</label><input type="text" id="mp-nombre" class="input ${state.vaultUnlocked ? '' : 'input-locked'}" value="${esc(parsedName.nombre)}" placeholder="${state.vaultUnlocked ? 'Ej.: Lucía' : 'Bloqueado'}" ${lockedAttr}></div>
        </div>
        ${!state.vaultUnlocked ? `<p class="small muted" style="margin:-6px 0 10px;">Para habilitar Apellido y Nombre cifrados, activá <strong>Nombres visibles</strong> en <em>Configuración</em>.</p>` : ''}

        <div class="modal-section-label">2. Datos clínicos y reportes</div>
        <div class="field dob-picker-wrap" id="mp-dob-wrap">
          <label>Fecha de nacimiento * (DD/MM/AAAA)</label>
          <input type="hidden" id="mp-dob-iso" value="${esc(initDob)}">
          <input type="text" id="mp-dob-display" class="input" placeholder="DD/MM/AAAA — tocá para calendario o escribí a mano" autocomplete="off">
          <div class="small muted" id="mp-dob-age"></div>
          <div class="dob-popover hidden"></div>
        </div>
        <div class="form-grid">
          <div class="field"><label>Baremo de referencia (BDEFS) *</label><select id="mp-baremo" class="select"><option value="">Seleccionar...</option><option value="Combinado" ${initBaremo === 'Combinado' ? 'selected' : ''}>Combinado (general)</option><option value="Femenino" ${initBaremo === 'Femenino' ? 'selected' : ''}>Femenino</option><option value="Masculino" ${initBaremo === 'Masculino' ? 'selected' : ''}>Masculino</option></select></div>
          <div class="field"><label>Pronombre *</label><select id="mp-pronombres" class="select"><option value="M" ${initPron === 'M' ? 'selected' : ''}>Él</option><option value="F" ${initPron === 'F' ? 'selected' : ''}>Ella</option><option value="X" ${initPron === 'X' ? 'selected' : ''}>Elle</option></select></div>
        </div>

        <div class="modal-section-label">3. Dato complementario</div>
        <div class="field"><label>Identidad de género (opcional)</label><input type="text" id="mp-identidad" class="input" value="${esc(existing ? (existing.identidad_genero || '') : '')}" placeholder="Ej.: Mujer, Varón, No binarie..."></div>

        <div class="modal-section-label">4. Cabecera clínica</div>
        <div class="field" style="margin-bottom:4px;"><label>Notas clínicas de cabecera (sin datos identificatorios)</label><textarea id="mp-notes" class="textarea" rows="2">${esc(existing ? (existing.notas_clinicas || '') : '')}</textarea></div>

        <p id="mp-err" class="small" style="color:var(--alert-text);"></p>
        <div class="modal-actions"><button type="button" class="btn" id="mp-cancel">Cancelar</button><button type="button" class="btn btn-primary" id="mp-save">Guardar paciente</button></div>
      </div>`;
    document.body.appendChild(modal);
    const cleanupCal = attachDobCalendar(modal.querySelector('#mp-dob-wrap'), modal.querySelector('#mp-dob-iso'), modal.querySelector('#mp-dob-display'), modal.querySelector('#mp-dob-age'));
    const closeModal = () => { if (cleanupCal) cleanupCal(); modal.remove(); };
    modal.querySelector('#mp-cancel').addEventListener('click', closeModal);
    modal.querySelector('#mp-save').addEventListener('click', async ev => {
      const errEl = modal.querySelector('#mp-err'); errEl.textContent = '';
      const code = modal.querySelector('#mp-code').value.trim(), dobIso = modal.querySelector('#mp-dob-iso').value.trim(), baremo = modal.querySelector('#mp-baremo').value.trim();
      if (!code) { errEl.textContent = 'Ingresá un código.'; return; }
      if (!dobIso) { errEl.textContent = 'La fecha de nacimiento es obligatoria.'; return; }
      if (!baremo) { errEl.textContent = 'Seleccioná el baremo de referencia.'; return; }
      ev.target.disabled = true; ev.target.textContent = 'Guardando...';
      const pacPayload = {
        paciente_id: code, fecha_nacimiento: dobIso, anio_nacimiento: Number(dobIso.slice(0, 4)),
        sexo: baremo, baremo_bdefs: baremo, pronombres: modal.querySelector('#mp-pronombres').value,
        identidad_genero: modal.querySelector('#mp-identidad').value.trim(),
        notas_clinicas: modal.querySelector('#mp-notes').value.trim(), activo: true
      };
      try {
        const res = await window.AppAPI.clinicianUpsertPatient(pacPayload);
        const savedRec = (res && res.paciente) ? res.paciente : { ...pacPayload, activo: 'TRUE', creado_en: existing ? existing.creado_en : new Date().toISOString() };
        if (state.vaultUnlocked) {
          const ap = modal.querySelector('#mp-apellido').value.trim();
          const nm = modal.querySelector('#mp-nombre').value.trim();
          if (ap || nm) state.vaultNames[code] = { nombre: nm, apellido: ap };
          else delete state.vaultNames[code];
          const encVault = await window.AppAPI.VaultCrypto.encryptObject(state.vaultNames, state.vaultPassphrase);
          await window.AppAPI.clinicianSaveVault(encVault);
          state.data.vault = { payload_cifrado: encVault, actualizado_en: new Date().toISOString() };
        }
        // Actualización directa en memoria (sin recargar toda la app)
        if (!state.data.pacientes) state.data.pacientes = [];
        const pIdx = state.data.pacientes.findIndex(x => x.paciente_id === code);
        if (pIdx >= 0) state.data.pacientes[pIdx] = { ...state.data.pacientes[pIdx], ...savedRec };
        else {
          state.data.pacientes.push(savedRec);
          if (Array.isArray(state._exportSelectedIds) && state._exportSelectedIds.indexOf(code) === -1) state._exportSelectedIds.push(code);
        }
        state.selectedPatientId = code; state.mobileDetailOpen = true;
        closeModal(); renderApp(); showToast('Ficha guardada.');
      } catch (e) { errEl.textContent = e.message; ev.target.disabled = false; ev.target.textContent = 'Guardar paciente'; }
    });
  }

  function openInvitationConfirmModal(rol, link) {
    const msg = window.AppAPI.formatInvitation(rol, link), modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <div class="card-header" style="margin-bottom:8px;">
          <div><h3 class="card-title">Invitación lista para enviar</h3><p class="card-desc">${rol === 'Allegado' ? 'Podés reenviar este mismo enlace a todas las personas que elijas: cada una indica su vínculo y sus respuestas se guardan por separado.' : 'Copiá este mensaje y pegalo en WhatsApp o correo.'}</p></div>
          <button type="button" class="btn btn-sm btn-ghost" id="inv-x">✕</button>
        </div>
        <textarea id="inv-msg-box" class="textarea" rows="6" readonly>${esc(msg)}</textarea>
        <div class="modal-actions"><button type="button" class="btn" id="inv-close">Cerrar</button><button type="button" class="btn btn-primary" id="inv-copy">Copiar invitación</button></div>
      </div>`;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#inv-x').addEventListener('click', close);
    modal.querySelector('#inv-close').addEventListener('click', close);
    modal.querySelector('#inv-copy').addEventListener('click', () => { window.AppAPI.copyText(modal.querySelector('#inv-msg-box').value).then(() => { showToast('Invitación copiada.'); close(); }); });
  }

  function openAssignModal(p) {
    const API = window.AppAPI;
    const cat = state.data.catalogo || [];
    let rol = 'Paciente';
    let langVar = (API.getReportConfig().languageVariant === 'estandar') ? 'estandar' : 'rioplatense';
    let notasDraft = '';
    const checkedMap = {};
    const modal = document.createElement('div'); modal.className = 'modal-backdrop';

    function renderModal() {
      const filtered = cat.filter(c => c.rol_destinatario === rol);
      const groupSet = new Set();
      filtered.forEach(c => groupSet.add(c.grupo || 'Otras'));
      const groups = Array.from(groupSet).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
      const compatPkgs = API.getScalePackages().filter(pk => (pk.rol || 'Paciente') === rol);

      modal.innerHTML = `
        <div class="modal-card modal-card-sticky-foot" style="max-width:640px;">
          <div class="modal-sticky-head">
            <div class="card-header" style="margin-bottom:0;">
              <h3 class="card-title">Asignar escalas — ${esc(displayPatientName(p.paciente_id))}</h3>
              <button type="button" class="btn btn-sm btn-ghost" id="ma-x">✕</button>
            </div>
          </div>
          <div class="modal-scroll-body">
            <div class="form-grid">
              <div class="field"><label>Destinatario</label><select id="ma-rol" class="select"><option value="Paciente" ${rol === 'Paciente' ? 'selected' : ''}>Paciente</option><option value="Allegado" ${rol === 'Allegado' ? 'selected' : ''}>Allegados (enlace único compartido)</option></select></div>
              <div class="field"><label>Variante lingüística</label><select id="ma-lang" class="select"><option value="rioplatense" ${langVar === 'rioplatense' ? 'selected' : ''}>Español rioplatense</option><option value="estandar" ${langVar === 'estandar' ? 'selected' : ''}>Español estándar</option></select></div>
            </div>
            <div class="form-grid" style="margin-top:-2px;">
              ${rol === 'Allegado' ? `
                <div class="field"><label>Cupo máximo de allegados (opcional)</label><select id="ma-max" class="select"><option value="">Sin límite (cerrás vos el enlace)</option><option value="2">Hasta 2 allegados</option><option value="3">Hasta 3 allegados</option><option value="4" selected>Hasta 4 allegados</option><option value="6">Hasta 6 allegados</option></select></div>
              ` : `
                <div class="field"><label>Nota breve (opcional)</label><input type="text" id="ma-notas" class="input" value="${esc(notasDraft)}" placeholder="Ej.: Evaluación inicial, control 6 m"></div>
              `}
            </div>
            ${rol === 'Allegado' ? `<div class="alert-banner alert-info" style="font-size:0.82rem;margin-top:0;">Cada allegado que abra el enlace completará su vínculo y etapa de conocimiento (ocultando automáticamente Infancia si solo lo conoce en la adultez).</div>` : ''}

            ${compatPkgs.length ? `
              <div class="assign-pkg-bar">
                <div class="small muted" style="font-weight:700;margin-bottom:6px;">Paquetes rápidos (${rol === 'Allegado' ? 'Allegados' : 'Paciente'}):</div>
                <div class="assign-pkg-chips">
                  ${compatPkgs.map(pk => `<button type="button" class="btn btn-sm assign-pkg-btn" data-apply-pkg="${esc(pk.id)}">${esc(pk.name)} <span class="muted">(${(pk.scales || []).length})</span></button>`).join('')}
                  <button type="button" class="btn btn-sm btn-ghost" id="ma-clear-sel">Limpiar</button>
                </div>
              </div>` : ''}

            <div class="field" style="margin-bottom:10px;">
              <input type="search" id="ma-search" class="input" placeholder="Buscar escala por sigla, nombre o patología..." autocomplete="off">
            </div>
            <div id="ma-groups-list" style="display:flex;flex-direction:column;gap:8px;">
              ${groups.map(g => {
                const items = filtered.filter(c => (c.grupo || 'Otras') === g);
                const selCnt = items.filter(c => !!checkedMap[c.scale_id]).length;
                return `<details class="assign-group-acc" data-assign-group="${esc(g)}" ${selCnt > 0 ? 'open' : ''}>
                  <summary>
                    <span>${esc(g)} <span class="small muted">(${items.length})</span></span>
                    <span class="assign-group-badge ${selCnt > 0 ? '' : 'hidden'}" data-group-count="${esc(g)}">${selCnt} selec.</span>
                  </summary>
                  <div class="assign-group-body">
                    ${items.map(c => {
                      const sTxt = (c.titulo_corto + ' ' + c.titulo + ' ' + g).toLowerCase();
                      return `<label class="scale-check-item" data-scale-search="${esc(sTxt)}"><input type="checkbox" name="ma-scale" value="${esc(c.scale_id)}" data-scale-group="${esc(g)}" ${checkedMap[c.scale_id] ? 'checked' : ''}><div><strong>${esc(c.titulo_corto)}</strong><div class="small muted">${esc(c.titulo)}</div></div></label>`;
                    }).join('')}
                  </div>
                </details>`;
              }).join('')}
            </div>
            <p id="ma-err" class="small" style="color:var(--alert-text);margin-top:8px;"></p>
          </div>
          <div class="modal-sticky-foot">
            <span class="small muted" id="ma-total-sel" style="margin-right:auto;align-self:center;">0 seleccionada(s)</span>
            <button type="button" class="btn btn-sm" id="ma-save-pkg" title="Guardar las escalas marcadas como un nuevo paquete reutilizable">Guardar como paquete</button>
            <button type="button" class="btn" id="ma-cancel">Cancelar</button>
            <button type="button" class="btn btn-primary" id="ma-submit">Generar enlace</button>
          </div>
        </div>`;

      const updateCounters = () => {
        const total = Object.keys(checkedMap).filter(k => checkedMap[k]).length;
        const totEl = modal.querySelector('#ma-total-sel');
        if (totEl) totEl.textContent = `${total} seleccionada(s)`;
        const svBtn = modal.querySelector('#ma-save-pkg');
        if (svBtn) svBtn.disabled = total === 0;
        groups.forEach(g => {
          const items = filtered.filter(c => (c.grupo || 'Otras') === g);
          const cnt = items.filter(c => !!checkedMap[c.scale_id]).length;
          const b = modal.querySelector(`[data-group-count="${CSS.escape ? CSS.escape(g) : g.replace(/"/g, '\"')}"]`);
          if (b) { b.textContent = `${cnt} selec.`; b.classList.toggle('hidden', cnt === 0); }
        });
      };
      updateCounters();

      modal.querySelector('#ma-x').addEventListener('click', () => modal.remove());
      modal.querySelector('#ma-lang').addEventListener('change', e => { langVar = e.target.value; });
      const nInp = modal.querySelector('#ma-notas');
      if (nInp) nInp.addEventListener('input', e => { notasDraft = e.target.value; });

      modal.querySelectorAll('[data-apply-pkg]').forEach(btn => btn.addEventListener('click', () => {
        const pk = compatPkgs.find(x => x.id === btn.getAttribute('data-apply-pkg'));
        if (!pk) return;
        const validIds = new Set(filtered.map(c => c.scale_id));
        Object.keys(checkedMap).forEach(k => delete checkedMap[k]);
        (pk.scales || []).forEach(sid => { if (validIds.has(sid)) checkedMap[sid] = true; });
        renderModal();
        showToast(`Paquete «${pk.name}» aplicado.`);
      }));

      const bClr = modal.querySelector('#ma-clear-sel');
      if (bClr) bClr.addEventListener('click', () => {
        Object.keys(checkedMap).forEach(k => delete checkedMap[k]);
        renderModal();
      });

      const bSavePkg = modal.querySelector('#ma-save-pkg');
      if (bSavePkg) bSavePkg.addEventListener('click', async () => {
        const scales = Object.keys(checkedMap).filter(k => checkedMap[k]);
        if (!scales.length) return;
        const pkgName = prompt('Nombre para el nuevo paquete de escalas:');
        if (!pkgName || !pkgName.trim()) return;
        const curPkgs = API.getScalePackages().slice();
        curPkgs.push({ id: 'pkg_' + Date.now().toString(36), name: pkgName.trim(), rol, scales });
        const nextCfg = API.saveReportConfigLocal({ scalePackages: curPkgs });
        try { await API.clinicianSaveReportConfig(nextCfg); if (state.data) state.data.report_config = nextCfg; } catch (e) {}
        showToast(`Paquete «${pkgName.trim()}» guardado.`);
        renderModal();
      });

      modal.querySelectorAll('input[name="ma-scale"]').forEach(cb => cb.addEventListener('change', () => {
        checkedMap[cb.value] = cb.checked;
        updateCounters();
      }));

      const sInp = modal.querySelector('#ma-search');
      if (sInp) sInp.addEventListener('input', () => {
        const q = sInp.value.trim().toLowerCase();
        modal.querySelectorAll('.assign-group-acc').forEach(det => {
          const labels = Array.from(det.querySelectorAll('.scale-check-item'));
          let anyMatch = false;
          labels.forEach(lbl => {
            const ok = !q || lbl.getAttribute('data-scale-search').indexOf(q) !== -1;
            lbl.style.display = ok ? '' : 'none';
            if (ok) anyMatch = true;
          });
          det.style.display = anyMatch ? '' : 'none';
          if (q && anyMatch) det.open = true;
          else if (!q) {
            const hasChecked = labels.some(lbl => lbl.querySelector('input').checked);
            det.open = hasChecked;
          }
        });
      });

      modal.querySelector('#ma-rol').addEventListener('change', e => {
        rol = e.target.value;
        Object.keys(checkedMap).forEach(k => delete checkedMap[k]);
        renderModal();
      });
      modal.querySelector('#ma-cancel').addEventListener('click', () => modal.remove());
      modal.querySelector('#ma-submit').addEventListener('click', async ev => {
        const escalas = Object.keys(checkedMap).filter(k => checkedMap[k]);
        if (!escalas.length) { modal.querySelector('#ma-err').textContent = 'Seleccioná al menos una escala.'; return; }
        const maxEl = modal.querySelector('#ma-max'), notasEl = modal.querySelector('#ma-notas');
        ev.target.disabled = true; ev.target.textContent = 'Generando enlace...';
        try {
          const res = await API.clinicianCreateAssignment({
            paciente_id: p.paciente_id, rol, vinculo: '', escalas,
            max_respuestas: maxEl && maxEl.value ? Number(maxEl.value) : '',
            notas_asignacion: notasEl ? notasEl.value.trim() : '',
            variante_idioma: langVar
          });
          if (!state.data.asignaciones) state.data.asignaciones = [];
          if (res && res.asignacion) {
            if (!res.asignacion.variante_idioma) res.asignacion.variante_idioma = langVar;
            state.data.asignaciones.unshift(res.asignacion);
          }
          modal.remove(); state.activeTab = 'asignaciones'; state.asigFilter = 'todas';
          renderApp();
          openInvitationConfirmModal(rol, getPatientLink(res.asignacion.token, { rol, variante_idioma: langVar }));
        } catch (e) { modal.querySelector('#ma-err').textContent = e.message; ev.target.disabled = false; ev.target.textContent = 'Generar enlace'; }
      });
    }
    document.body.appendChild(modal); renderModal();
  }

  function openConsultPickerModal(p) {
    const catalog = state.data.entrevistas_catalogo || [];
    if (!catalog.length) { showToast('No se encontraron instrumentos de consulta en el backend.'); return; }
    const modal = document.createElement('div'); modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:600px;">
        <div class="card-header" style="margin-bottom:6px;">
          <div><h3 class="card-title">Evaluar en consulta — ${esc(displayPatientName(p.paciente_id))}</h3><p class="card-desc">Instrumentos heteroadministrados integrados directamente a la ficha e Historia Clínica.</p></div>
          <button type="button" class="btn btn-sm btn-ghost" id="cp-x">✕</button>
        </div>
        <div class="consult-picker-grid">
          ${catalog.map(def => `
            <button type="button" class="consult-picker-btn" data-pick-consult="${esc(def.instrumento_id)}">
              <span class="badge badge-primary" style="align-self:flex-start;">${esc(def.grupo || 'Consulta')}</span>
              <strong style="font-size:0.95rem;">${esc(def.titulo_corto)}</strong>
              <span class="small muted">${esc(def.titulo)}</span>
            </button>
          `).join('')}
        </div>
        <div class="modal-actions"><button type="button" class="btn" id="cp-cancel">Cerrar</button></div>
      </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    modal.querySelector('#cp-x').addEventListener('click', () => modal.remove());
    modal.querySelector('#cp-cancel').addEventListener('click', () => modal.remove());
    modal.querySelectorAll('[data-pick-consult]').forEach(btn => btn.addEventListener('click', () => {
      const def = catalog.find(x => x.instrumento_id === btn.getAttribute('data-pick-consult'));
      modal.remove();
      if (def) launchInterview(p, def, null);
    }));
  }

  function launchInterview(p, def, existing) {
    window.InterviewUI.open({
      patient: p, displayName: displayPatientName(p.paciente_id), def, entrevista: existing || null, showToast,
      onSaved: (savedEnt) => {
        if (!savedEnt) return;
        if (!state.data.entrevistas_clinicas) state.data.entrevistas_clinicas = [];
        const idx = state.data.entrevistas_clinicas.findIndex(x => x.entrevista_id === savedEnt.entrevista_id);
        if (idx >= 0) state.data.entrevistas_clinicas[idx] = savedEnt;
        else state.data.entrevistas_clinicas.unshift(savedEnt);
      },
      onClose: () => { renderApp(); }
    });
  }

  // ===========================================================================
  // EVENTOS DEL ÁREA DE TRABAJO
  // ===========================================================================
  function bindWorkspaceEvents() {
    const btnMarkAllRev = document.getElementById('btn-mark-all-reviewed');
    if (btnMarkAllRev) btnMarkAllRev.addEventListener('click', async () => {
      const unrev = getUnreviewedSubmissions(null);
      if (!unrev.length) return;
      btnMarkAllRev.disabled = true; btnMarkAllRev.textContent = 'Guardando...';
      try {
        const res = await window.AppAPI.clinicianMarkReviewed(unrev.map(r => String(r.sub_token || r.token)));
        const nowIso = (res && res.revisado_en) || new Date().toISOString();
        unrev.forEach(r => { r.revisado_en = nowIso; });
        renderApp(); showToast('Todas las escalas marcadas como revisadas.');
      } catch (e) { btnMarkAllRev.disabled = false; btnMarkAllRev.textContent = 'Marcar todas como revisadas'; showToast('No se pudo guardar: ' + e.message); }
    });
    document.querySelectorAll('[data-open-novedad-pid]').forEach(btn => btn.addEventListener('click', () => {
      const pid = btn.getAttribute('data-open-novedad-pid'), tok = btn.getAttribute('data-open-novedad-tok');
      state.selectedPatientId = pid;
      state.selectedPacSubToken = tok || '';
      state.activeTab = 'resumen';
      state.includeAllDates = false;
      state.mobileDetailOpen = true;
      renderApp(); window.scrollTo({ top: 0 });
    }));
    const newBtn = document.getElementById('btn-new-patient'), emptyNew = document.getElementById('btn-empty-new');
    if (newBtn) newBtn.addEventListener('click', () => openPatientModal(null));
    if (emptyNew) emptyNew.addEventListener('click', () => openPatientModal(null));

    const searchInp = document.getElementById('inp-search-patient');
    if (searchInp) searchInp.addEventListener('input', e => {
      state.searchQuery = e.target.value; const pos = e.target.selectionStart; renderApp();
      const inp2 = document.getElementById('inp-search-patient'); if (inp2) { inp2.focus(); inp2.setSelectionRange(pos, pos); }
    });

    document.querySelectorAll('[data-select-patient]').forEach(btn => btn.addEventListener('click', () => {
      state.selectedPatientId = btn.getAttribute('data-select-patient');
      state.selectedPacSubToken = '';
      state.includeAllDates = false;
      state.asigFilter = 'todas';
      state.mobileDetailOpen = true;
      renderApp();
      window.scrollTo({ top: 0 });
    }));

    const mBack = document.getElementById('btn-mobile-back');
    if (mBack) mBack.addEventListener('click', () => { state.mobileDetailOpen = false; renderApp(); window.scrollTo({ top: 0 }); });

    document.querySelectorAll('[data-tab]').forEach(btn => btn.addEventListener('click', () => { state.activeTab = btn.getAttribute('data-tab'); renderApp(); }));
    document.querySelectorAll('[data-asig-filter]').forEach(btn => btn.addEventListener('click', () => { state.asigFilter = btn.getAttribute('data-asig-filter'); renderApp(); }));

    if (state.activeTab === 'resumen') window.ResultsUI.bindEvents();

    const p = (state.data.pacientes || []).find(x => x.paciente_id === state.selectedPatientId);
    if (!p) return;

    const btnEdit = document.getElementById('btn-edit-patient'); if (btnEdit) btnEdit.addEventListener('click', () => openPatientModal(p));
    const btnAsig = document.getElementById('btn-assign-scales'); if (btnAsig) btnAsig.addEventListener('click', () => openAssignModal(p));
    const btnEval = document.getElementById('btn-eval-consult'); if (btnEval) btnEval.addEventListener('click', () => openConsultPickerModal(p));

    const selSubView = document.getElementById('sel-sub-view'); if (selSubView) selSubView.addEventListener('change', e => { state.selectedPacSubToken = e.target.value; renderApp(); });
    const selSubResp = document.getElementById('sel-sub-resp'); if (selSubResp) selSubResp.addEventListener('change', e => { state.selectedPacSubToken = e.target.value; renderApp(); });
    const selLong = document.getElementById('sel-long-metric'); if (selLong) selLong.addEventListener('change', e => { state.longMetric = e.target.value; renderApp(); });
    const chkHide = document.getElementById('chk-hide-tests'); if (chkHide) chkHide.addEventListener('change', e => { window.AppAPI.savePrefs({ hideTestCases: e.target.checked }); renderApp(); });
    const chkIncAll = document.getElementById('chk-include-all-dates'); if (chkIncAll) chkIncAll.addEventListener('change', e => { state.includeAllDates = e.target.checked; renderApp(); });

    const btnExport = document.getElementById('btn-export-report');
    if (btnExport) btnExport.addEventListener('click', () => {
      const allSubs = (state.data.respuestas || []).filter(r => r.paciente_id === p.paciente_id && r.fecha_envio).sort((a, b) => String(b.fecha_envio).localeCompare(String(a.fecha_envio)));
      const pacSubs = allSubs.filter(s => s.rol === 'Paciente'), infSubs = allSubs.filter(s => s.rol === 'Allegado');
      const sel = pacSubs.find(s => s.token === state.selectedPacSubToken) || pacSubs[0] || null;
      const idxCur = sel ? pacSubs.findIndex(s => s.token === sel.token) : -1;
      const prevSub = idxCur >= 0 && pacSubs[idxCur + 1] ? pacSubs[idxCur + 1] : null;
      const cgis = (state.data.evaluaciones_clinicas || []).filter(e => e.paciente_id === p.paciente_id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
      const ents = (state.data.entrevistas_clinicas || []).filter(e => e.paciente_id === p.paciente_id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
      window.AppReports.openExportModal({ patient: p, submission: sel, allPacSubs: pacSubs, prevSubmission: prevSub, informantSubmissions: infSubs, cgis, interviews: ents, displayName: displayPatientName(p.paciente_id), vaultUnlocked: state.vaultUnlocked, reportConfig: window.AppAPI.getReportConfig(), signatureImg: (state.data && state.data.signature_img) || window.AppAPI.getSignatureLocal(), windowDays: window.AppAPI.getPrefs().windowDays, includeAllDates: state.includeAllDates }, showToast);
    });

    document.querySelectorAll('[data-open-interview]').forEach(btn => btn.addEventListener('click', () => {
      const ev = (state.data.entrevistas_clinicas || []).find(x => x.entrevista_id === btn.getAttribute('data-open-interview'));
      const def = ev && (state.data.entrevistas_catalogo || []).find(x => x.instrumento_id === ev.instrumento_id);
      if (ev && def) launchInterview(p, def, ev);
    }));
    const btnMarkPat = document.getElementById('btn-mark-patient-reviewed');
    if (btnMarkPat) btnMarkPat.addEventListener('click', async () => {
      const unrev = getUnreviewedSubmissions(p.paciente_id);
      if (!unrev.length) return;
      btnMarkPat.disabled = true; btnMarkPat.textContent = 'Guardando...';
      const keys = unrev.map(r => String(r.sub_token || r.token));
      try {
        const res = await window.AppAPI.clinicianMarkReviewed(keys);
        const nowIso = (res && res.revisado_en) || new Date().toISOString();
        unrev.forEach(r => { r.revisado_en = nowIso; });
        renderApp(); showToast(unrev.length === 1 ? 'Escala marcada como revisada.' : 'Escalas marcadas como revisadas.');
      } catch (e) { btnMarkPat.disabled = false; btnMarkPat.textContent = 'Marcar como revisada'; showToast('No se pudo guardar: ' + e.message); }
    });

    document.querySelectorAll('[data-del-interview]').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta evaluación en consulta?')) return;
      const eid = btn.getAttribute('data-del-interview');
      await window.AppAPI.clinicianDeleteInterview(eid);
      state.data.entrevistas_clinicas = (state.data.entrevistas_clinicas || []).filter(x => x.entrevista_id !== eid);
      renderApp(); showToast('Evaluación eliminada.');
    }));

    const btnCgi = document.getElementById('btn-save-cgi');
    if (btnCgi) btnCgi.addEventListener('click', async () => {
      const cgi_s = document.getElementById('cgi-s').value, cgi_i = document.getElementById('cgi-i').value;
      if (!cgi_s && !cgi_i) { showToast('Elegí al menos CGI-S o CGI-I.'); return; }
      btnCgi.disabled = true;
      try {
        const res = await window.AppAPI.clinicianSaveCgi({ paciente_id: p.paciente_id, fecha: document.getElementById('cgi-fecha').value, cgi_s, cgi_i, notas: document.getElementById('cgi-notas').value.trim() });
        if (!state.data.evaluaciones_clinicas) state.data.evaluaciones_clinicas = [];
        if (res && res.evaluacion) state.data.evaluaciones_clinicas.unshift(res.evaluacion);
        renderApp(); showToast('Registro CGI guardado.');
      } catch (e) { btnCgi.disabled = false; showToast('Error: ' + e.message); }
    });
    document.querySelectorAll('[data-del-cgi]').forEach(btn => btn.addEventListener('click', async () => {
      const cid = btn.getAttribute('data-del-cgi');
      await window.AppAPI.clinicianDeleteCgi(cid);
      state.data.evaluaciones_clinicas = (state.data.evaluaciones_clinicas || []).filter(x => x.eval_id !== cid);
      renderApp(); showToast('CGI eliminado.');
    }));

    document.querySelectorAll('[data-copy-inv]').forEach(btn => btn.addEventListener('click', () => {
      window.AppAPI.copyText(window.AppAPI.formatInvitation(btn.getAttribute('data-inv-rol'), btn.getAttribute('data-copy-inv'))).then(() => showToast('Invitación copiada.'));
    }));
    document.querySelectorAll('[data-view-sub]').forEach(btn => btn.addEventListener('click', () => { state.selectedPacSubToken = btn.getAttribute('data-view-sub'); state.activeTab = 'resumen'; renderApp(); }));
    document.querySelectorAll('[data-reopen-asig]').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('¿Reabrir esta asignación?')) return;
      const tok = btn.getAttribute('data-reopen-asig');
      await window.AppAPI.clinicianReopenAssignment(tok);
      const a = (state.data.asignaciones || []).find(x => x.token === tok);
      if (a) { a.estado = 'Borrador'; a.actualizado_en = new Date().toISOString(); }
      renderApp(); showToast('Asignación reabierta.');
    }));
    document.querySelectorAll('[data-toggle-closed]').forEach(btn => btn.addEventListener('click', async () => {
      const tok = btn.getAttribute('data-toggle-closed'), next = btn.getAttribute('data-next-closed') === '1';
      await window.AppAPI.clinicianToggleAssignmentClosed(tok, next);
      const a = (state.data.asignaciones || []).find(x => x.token === tok);
      if (a) a.cerrada = next;
      renderApp(); showToast(next ? 'Enlace de allegados cerrado.' : 'Enlace de allegados reabierto.');
    }));
    document.querySelectorAll('[data-del-asig]').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta asignación y todas sus respuestas asociadas?')) return;
      const tok = btn.getAttribute('data-del-asig');
      await window.AppAPI.clinicianDeleteAssignment(tok);
      state.data.asignaciones = (state.data.asignaciones || []).filter(x => x.token !== tok);
      state.data.respuestas = (state.data.respuestas || []).filter(x => x.token !== tok);
      renderApp(); showToast('Asignación eliminada.');
    }));
    document.querySelectorAll('[data-del-resp]').forEach(btn => btn.addEventListener('click', async e => {
      e.stopPropagation();
      if (!confirm('¿Eliminar únicamente la respuesta de este allegado?')) return;
      const sub = btn.getAttribute('data-del-resp');
      await window.AppAPI.clinicianDeleteResponse(sub);
      state.data.respuestas = (state.data.respuestas || []).filter(x => x.sub_token !== sub);
      renderApp(); showToast('Respuesta de allegado eliminada.');
    }));
  }

  async function init() {
    window.SettingsUI.applyTheme(window.AppAPI.getPrefs().theme);
    if (window.AppAPI.isDemoMode() || window.AppAPI.hasStoredAuth()) await loadBootstrap();
    else renderAuthScreen('');
  }

  return { init };
})();
