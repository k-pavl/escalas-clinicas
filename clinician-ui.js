/**
 * Escalas Clínicas — Panel Profesional Núcleo (v1.5.1)
 * - Módulo liviano: delega Resultados a results-ui.js y Respuestas a responses-ui.js.
 * - Escalas asignadas con estados claros (Sin empezar · En proceso · Finalizada),
 *   filtros rápidos y desglose de avance por cada escala incluida.
 */
window.ClinicianUI = (function () {
  'use strict';

  const DISORDER_ORDER = [
    'TDAH y Desconexión Cognitiva',
    'Espectro autista (TEA / CEA)',
    'Trastorno bipolar',
    'Depresión',
    'Ansiedad',
    'TOC',
    'Sueño y cronotipo',
    'Sueño',
    'Trauma y regulación emocional',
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
    vaultNames: {}
  };

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function showToast(msg) {
    const box = document.getElementById('toast-container'); if (!box) return;
    const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = `<span>${esc(msg)}</span>`;
    box.appendChild(el); setTimeout(() => { if (el.parentNode) el.remove(); }, 3400);
  }

  function displayPatientName(pid) {
    if (state.vaultUnlocked && state.vaultNames[pid] && String(state.vaultNames[pid]).trim()) return String(state.vaultNames[pid]).trim();
    return pid;
  }
  function hasVisibleRealName(pid) { return state.vaultUnlocked && !!(state.vaultNames[pid] && String(state.vaultNames[pid]).trim()); }
  function getPatientLink(token) { return window.location.origin + window.location.pathname + '?t=' + encodeURIComponent(token); }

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
    if (!state._exportSelectedIds && res.pacientes) state._exportSelectedIds = res.pacientes.map(p => p.paciente_id);
    if (!state.selectedPatientId && res.pacientes && res.pacientes.length) state.selectedPatientId = res.pacientes[0].paciente_id;
    try {
      renderApp();
    } catch (renderErr) {
      console.error('Error al renderizar panel clínico:', renderErr);
      renderRenderErrorScreen(renderErr);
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
            <button type="button" class="btn btn-icon-topbar" id="btn-refresh" title="Actualizar datos" aria-label="Actualizar datos">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            </button>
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
    if (state.activeNav === 'escalas')   contentHtml = window.ManualUI.renderPage();
    if (state.activeNav === 'config')    contentHtml = window.SettingsUI.renderPage(state);

    document.getElementById('app').innerHTML = renderTopbar() + contentHtml + renderMobileBottomNav();
    bindGlobalEvents();

    if (state.activeNav === 'pacientes') bindWorkspaceEvents();
    if (state.activeNav === 'escalas')   window.ManualUI.bindEvents();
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
    if (refBtn) refBtn.addEventListener('click', () => loadBootstrap());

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
      const dn = displayPatientName(p.paciente_id).toLowerCase();
      return dn.indexOf(q) !== -1 || String(p.paciente_id).toLowerCase().indexOf(q) !== -1 || String(p.notas_clinicas || '').toLowerCase().indexOf(q) !== -1;
    });
    const current = (state.data.pacientes || []).find(p => p.paciente_id === state.selectedPatientId) || null;

    return `
      <main class="container-wide">
        <div class="clinician-layout">
          <aside class="card sidebar-card">
            <div class="card-header" style="margin-bottom:8px;">
              <h2 class="card-title">Pacientes (${pacientes.length})</h2>
              <button type="button" class="btn btn-sm btn-primary" id="btn-new-patient">+ Nuevo</button>
            </div>
            <input type="search" id="inp-search-patient" class="input" placeholder="Buscar por nombre o código..." value="${esc(state.searchQuery)}">${hasTests ? `<label class="hide-tests-toggle"><input type="checkbox" id="chk-hide-tests" ${hideTests ? 'checked' : ''}><span>Ocultar casos de prueba (TEST-*)</span></label>` : ''}
            <div class="patient-list">
              ${pacientes.length === 0 ? '<p class="small muted" style="padding:10px 4px;">No hay pacientes registrados.</p>' : pacientes.map(p => {
                const pid = p.paciente_id, dn = displayPatientName(pid);
                const pacSubs = (state.data.respuestas || []).filter(r => r.paciente_id === pid && r.fecha_envio && r.rol === 'Paciente').length;
                const infSubs = (state.data.respuestas || []).filter(r => r.paciente_id === pid && r.fecha_envio && r.rol === 'Allegado').length;
                const entCount = (state.data.entrevistas_clinicas || []).filter(e => e.paciente_id === pid).length;
                const alerts = getPatientSafetyAlerts(pid);
                return `
                  <button type="button" class="patient-item ${pid === state.selectedPatientId ? 'active' : ''}" data-select-patient="${esc(pid)}">
                    <span class="patient-item-name">${esc(dn)}</span>
                    <span class="patient-item-meta">
                      ${hasVisibleRealName(pid) ? `<span>${esc(pid)}</span>` : ''}
                      <span>${pacSubs} toma(s)</span>
                      ${infSubs ? `<span>· ${infSubs} allegado(s)</span>` : ''}
                      ${entCount ? `<span>· ${entCount} consulta</span>` : ''}
                      ${alerts.length ? '<span class="badge badge-alert" style="padding:1px 6px;">Riesgo</span>' : ''}
                    </span>
                  </button>`;
              }).join('')}
            </div>
          </aside>

          <section class="patient-detail-pane">
            ${current ? renderPatientDetail(current) : `
              <div class="card" style="text-align:center;padding:42px 20px;">
                <h2 class="card-title">Seleccioná un paciente o creá uno nuevo</h2>
                <button type="button" class="btn btn-primary" id="btn-empty-new" style="margin-top:14px;">+ Nuevo paciente</button>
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
      <div class="card" style="margin-bottom:14px;">
        <div class="card-header" style="margin-bottom:6px;">
          <div>
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
              <h2 class="card-title" style="font-size:1.2rem;">${esc(dispName)}</h2>
              ${hasVisibleRealName(pid) ? `<span class="badge badge-primary">${esc(pid)}</span>` : ''}
              ${age !== null ? `<span class="badge">${age} años</span>` : ''}
              <span class="badge">Baremo: ${esc(baremo)}</span>
              ${p.identidad_genero ? `<span class="badge">${esc(p.identidad_genero)}</span>` : ''}
              <button type="button" class="btn-icon-edit" id="btn-edit-patient" title="Editar ficha del paciente" aria-label="Editar ficha del paciente">${pencilSvg}</button>
            </div>
            ${p.notas_clinicas ? `<p class="card-desc">${esc(p.notas_clinicas)}</p>` : ''}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-primary" id="btn-assign-scales">+ Asignar escalas</button>
            <button type="button" class="btn btn-sm btn-accent" id="btn-eval-consult">+ Evaluar en consulta</button>
          </div>
        </div>
      </div>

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
    const metrics = [
      { k: 'baars_act_inat', l: 'BAARS Actual — Inatención (≥3)', max: 9, unit: '/9', cut: { value: 5, label: 'Corte (5)' } },
      { k: 'baars_act_hi',   l: 'BAARS Actual — H/I (≥3)', max: 9, unit: '/9', cut: { value: 5, label: 'Corte (5)' } },
      { k: 'baars_act_sct',  l: 'BAARS Actual — SCT (≥3)', max: 9, unit: '/9', cut: { value: 5, label: 'Ref. (5)' } },
      { k: 'asrs_parta',     l: 'ASRS v1.1 — Parte A (ítems pos.)', max: 6, unit: '/6', cut: { value: 4, label: 'Corte (4)' } },
      { k: 'bdefs_total',    l: 'BDEFS-LF — Puntaje Total', max: 356, unit: '', cut: { value: 222, label: 'Ref. (222)' } },
      { k: 'bfis_mean',      l: 'BFIS-LF — Deterioro medio', max: 9, unit: '', cut: { value: 5, label: 'Mod. (5)' } },
      { k: 'aci_core10',     l: 'ACI — Núcleo CDS (10 ítems)', max: 30, unit: '/30', cut: { value: 15, label: 'Mod. (15)' } },
      { k: 'gad7',           l: 'GAD-7 — Ansiedad', max: 21, unit: '/21', cut: { value: 10, label: 'Corte (10)' } },
      { k: 'spin',           l: 'SPIN — Ansiedad social', max: 68, unit: '/68', cut: { value: 19, label: 'Tamiz. (19)' } },
      { k: 'pdss_sr',        l: 'PDSS-SR — Pánico', max: 28, unit: '/28', cut: { value: 6, label: 'Corte (6)' } },
      { k: 'ocir',           l: 'OCI-R — TOC', max: 72, unit: '/72', cut: { value: 21, label: 'Corte (21)' } },
      { k: 'isi',            l: 'ISI — Insomnio', max: 28, unit: '/28', cut: { value: 15, label: 'Clín. (15)' } },
      { k: 'ess',            l: 'Epworth (ESS) — Somnolencia', max: 24, unit: '/24', cut: { value: 11, label: 'Leve (11)' } },
      { k: 'phq9',           l: 'PHQ-9 — Depresión', max: 27, unit: '/27', cut: { value: 10, label: 'Corte (10)' } },
      { k: 'pcl5',           l: 'PCL-5 — TEPT (DSM-5)', max: 80, unit: '/80', cut: { value: 33, label: 'Corte (33)' } },
      { k: 'ders_sf',        l: 'DERS-SF — Desregulación emocional', max: 90, unit: '/90', cut: { value: 55, label: 'Marc. (55)' } },
      { k: 'audit',          l: 'AUDIT — Consumo de alcohol', max: 40, unit: '/40', cut: { value: 8, label: 'Riesgo (8)' } },
      { k: 'bes',            l: 'BES — Atracones alimentarios', max: 46, unit: '/46', cut: { value: 18, label: 'Mod. (18)' } },
      { k: 'msi_bpd',        l: 'MSI-BPD — Tamizaje TLP', max: 10, unit: '/10', cut: { value: 7, label: 'Corte (7)' } },
      { k: 'fibser_burden',  l: 'FIBSER — Interferencia efectos adversos', max: 6, unit: '/6', cut: { value: 3, label: 'Revisar (3)' } },
      { k: 'who5_pct',       l: 'WHO-5 — Bienestar OMS (%)', max: 100, unit: '%', cut: { value: 50, label: 'Umbral (50%)' } },
      { k: 'madrs',          l: 'MADRS — Depresión (consulta)', max: 60, unit: '/60', cut: { value: 20, label: 'Mod. (20)' } },
      { k: 'ymrs',           l: 'YMRS — Manía (consulta)', max: 60, unit: '/60', cut: { value: 13, label: 'Hipo. (13)' } },
      { k: 'ybocs',          l: 'Y-BOCS — TOC (consulta)', max: 40, unit: '/40', cut: { value: 16, label: 'Mod. (16)' } },
      { k: 'fast',           l: 'FAST — Funcionamiento Ánimo (consulta)', max: 72, unit: '/72', cut: { value: 21, label: 'Mod. (21)' } },
      { k: 'cgi_s',          l: 'CGI-S — Gravedad Clínica Global', max: 7, unit: '', cut: null }
    ];
    const curM = metrics.find(m => m.k === state.longMetric) || metrics[0];
    const pts = S.buildLongitudinalSeries(subs, cgis, ents, curM.k);

    return `
      <div class="card">
        <div class="card-header">
          <div><h3 class="card-title">Evolución longitudinal</h3><p class="card-desc">Seguimiento cronológico con línea de corte.</p></div>
          <select id="sel-long-metric" class="select toolbar-select">${metrics.map(m => `<option value="${m.k}" ${m.k === curM.k ? 'selected' : ''}>${esc(m.l)}</option>`).join('')}</select>
        </div>
        ${C.svgLineChart(pts, curM.max, curM.unit, curM.cut)}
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
    if (!asigs.length) return '<div class="card"><p class="muted">Todavía no hay escalas asignadas. Tocá <strong>+ Asignar escalas</strong> arriba.</p></div>';

    const enriched = asigs.map(a => ({ a, prog: computeAssignmentProgress(a, allRespRows, catMap) }));
    const counts = {
      todas: enriched.length,
      sin_empezar: enriched.filter(x => x.prog.phase === 'sin_empezar').length,
      en_proceso:  enriched.filter(x => x.prog.phase === 'en_proceso').length,
      finalizada:  enriched.filter(x => x.prog.phase === 'finalizada').length
    };
    const filtered = state.asigFilter === 'todas' ? enriched : enriched.filter(x => x.prog.phase === state.asigFilter);

    const statusBadge = (prog) => {
      if (prog.phase === 'finalizada') return `<span class="badge badge-ok">${esc(prog.label)}</span>`;
      if (prog.phase === 'en_proceso') return `<span class="badge badge-warn">${esc(prog.label)}</span>`;
      return `<span class="badge">${esc(prog.label)}</span>`;
    };

    const renderScalesDetail = (a, prog) => {
      if (a.rol === 'Allegado') {
        const names = (a.escalas || []).map(sid => (catMap[sid] && catMap[sid].titulo_corto) || sid).join(', ');
        const doneBadges = prog.submittedRows.map(r => `<span class="badge badge-ok">${esc(r.vinculo || 'Allegado')} · Finalizada (${S.formatDateAR(r.fecha_envio)}) <button type="button" data-del-resp="${esc(r.sub_token)}" style="border:none;background:none;color:inherit;cursor:pointer;font-weight:800;margin-left:3px;" title="Eliminar solo esta respuesta">×</button></span>`).join('');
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
      const link = getPatientLink(a.token);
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
    const updAge = () => { const a = window.AppScoring.calcExactAge(hiddenIsoEl.value, ''); agePreviewEl.textContent = a !== null ? `Edad calculada: ${a} años` : 'Ingresá DD/MM/AAAA o elegí en el calendario'; };
    updAge();

    displayInpEl.addEventListener('input', () => {
      const m = displayInpEl.value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) {
        const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]), dt = new Date(y, mo - 1, d);
        if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d && y >= 1900 && y <= new Date().getFullYear()) {
          selectedIso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; hiddenIsoEl.value = selectedIso; curYear = y; curMonth = mo - 1; updAge(); return;
        }
      }
      hiddenIsoEl.value = ''; updAge();
    });

    const pop = wrapEl.querySelector('.dob-popover'), toggleBtn = wrapEl.querySelector('.dob-toggle-btn');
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
      const cls = pop.querySelector('[data-dob-close]'); if (cls) cls.addEventListener('click', () => pop.classList.add('hidden'));
      const up = pop.querySelector('[data-dob-up]'); if (up) up.addEventListener('click', () => { view = view === 'days' ? 'months' : (view === 'months' ? 'years' : 'decades'); renderCal(); });
      const prev = pop.querySelector('[data-dob-prev]'); if (prev) prev.addEventListener('click', () => { if (view === 'years') curYear -= 10; else if (view === 'months') curYear--; else { curMonth--; if (curMonth < 0) { curMonth = 11; curYear--; } } renderCal(); });
      const next = pop.querySelector('[data-dob-next]'); if (next) next.addEventListener('click', () => { if (view === 'years') curYear += 10; else if (view === 'months') curYear++; else { curMonth++; if (curMonth > 11) { curMonth = 0; curYear++; } } renderCal(); });
      pop.querySelectorAll('[data-pick-dec]').forEach(b => b.addEventListener('click', () => { curYear = Number(b.getAttribute('data-pick-dec')); view = 'years'; renderCal(); }));
      pop.querySelectorAll('[data-pick-year]').forEach(b => b.addEventListener('click', () => { curYear = Number(b.getAttribute('data-pick-year')); view = 'months'; renderCal(); }));
      pop.querySelectorAll('[data-pick-month]').forEach(b => b.addEventListener('click', () => { curMonth = Number(b.getAttribute('data-pick-month')); view = 'days'; renderCal(); }));
      pop.querySelectorAll('[data-pick-day]').forEach(b => b.addEventListener('click', () => {
        const d = Number(b.getAttribute('data-pick-day')); selectedIso = `${curYear}-${String(curMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        hiddenIsoEl.value = selectedIso; displayInpEl.value = `${String(d).padStart(2, '0')}/${String(curMonth + 1).padStart(2, '0')}/${curYear}`; updAge(); pop.classList.add('hidden');
      }));
    }
    toggleBtn.addEventListener('click', () => { if (pop.classList.contains('hidden')) { view = selectedIso ? 'days' : 'decades'; pop.classList.remove('hidden'); renderCal(); } else pop.classList.add('hidden'); });
  }

  function openPatientModal(existing) {
    const curYear = new Date().getFullYear(), nextNum = String((state.data.pacientes || []).length + 1).padStart(3, '0');
    const pid = existing ? existing.paciente_id : `${window.APP_CONFIG.PATIENT_CODE_PREFIX || 'P'}-${curYear}-${nextNum}`;
    const realName = existing && state.vaultUnlocked ? (state.vaultNames[pid] || '') : '';
    const initDob = existing && existing.fecha_nacimiento ? String(existing.fecha_nacimiento).slice(0, 10) : '';
    const initBaremo = existing ? (existing.baremo_bdefs || existing.sexo || '') : '';
    const initPron = existing ? window.AppScoring.inferPronouns(existing) : 'X';

    const modal = document.createElement('div'); modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <h3 class="card-title">${existing ? 'Editar ficha de paciente' : 'Nuevo paciente'}</h3>
        <div class="form-grid" style="margin-top:12px;">
          <div class="field"><label>Código interno *</label><input type="text" id="mp-code" class="input" value="${esc(pid)}" ${existing ? 'readonly' : ''}></div>
          <div class="field"><label>Baremo de referencia (BDEFS) *</label><select id="mp-baremo" class="select"><option value="">Seleccionar...</option><option value="Combinado" ${initBaremo === 'Combinado' ? 'selected' : ''}>Combinado (general)</option><option value="Femenino" ${initBaremo === 'Femenino' ? 'selected' : ''}>Femenino</option><option value="Masculino" ${initBaremo === 'Masculino' ? 'selected' : ''}>Masculino</option></select></div>
        </div>
        <div class="field dob-picker-wrap" id="mp-dob-wrap">
          <label>Fecha de nacimiento * (DD/MM/AAAA)</label>
          <input type="hidden" id="mp-dob-iso" value="${esc(initDob)}">
          <div class="dob-input-row"><input type="text" id="mp-dob-display" class="input" placeholder="Ej.: 18/04/1991" autocomplete="off"><button type="button" class="btn dob-toggle-btn">Calendario</button></div>
          <div class="small muted" id="mp-dob-age"></div>
          <div class="dob-popover hidden"></div>
        </div>
        <div class="form-grid"><div class="field"><label>Pronombres para informes *</label><select id="mp-pronombres" class="select"><option value="M" ${initPron === 'M' ? 'selected' : ''}>Masculino (el paciente)</option><option value="F" ${initPron === 'F' ? 'selected' : ''}>Femenino (la paciente)</option><option value="X" ${initPron === 'X' ? 'selected' : ''}>Neutro (le paciente)</option></select></div><div class="field"><label>Identidad de género (opcional)</label><input type="text" id="mp-identidad" class="input" value="${esc(existing ? (existing.identidad_genero || '') : '')}" placeholder="Ej.: Mujer, Varón, No binarie..."></div></div>
        ${state.vaultUnlocked ? `<div class="field"><label>Nombre y apellido real (cifrado)</label><input type="text" id="mp-realname" class="input" value="${esc(realName)}"></div>` : `<p class="small muted" style="margin-bottom:10px;">Para asociar un nombre real cifrado, activá <strong>Nombres visibles</strong> en <em>Configuración</em>.</p>`}
        <div class="field"><label>Notas clínicas de cabecera (sin datos identificatorios)</label><textarea id="mp-notes" class="textarea" rows="2">${esc(existing ? (existing.notas_clinicas || '') : '')}</textarea></div>
        <p id="mp-err" class="small" style="color:var(--alert-text);"></p>
        <div class="modal-actions"><button type="button" class="btn" id="mp-cancel">Cancelar</button><button type="button" class="btn btn-primary" id="mp-save">Guardar paciente</button></div>
      </div>`;
    document.body.appendChild(modal);
    attachDobCalendar(modal.querySelector('#mp-dob-wrap'), modal.querySelector('#mp-dob-iso'), modal.querySelector('#mp-dob-display'), modal.querySelector('#mp-dob-age'));
    modal.querySelector('#mp-cancel').addEventListener('click', () => modal.remove());
    modal.querySelector('#mp-save').addEventListener('click', async ev => {
      const errEl = modal.querySelector('#mp-err'); errEl.textContent = '';
      const code = modal.querySelector('#mp-code').value.trim(), dobIso = modal.querySelector('#mp-dob-iso').value.trim(), baremo = modal.querySelector('#mp-baremo').value.trim();
      if (!code) { errEl.textContent = 'Ingresá un código.'; return; }
      if (!dobIso) { errEl.textContent = 'La fecha de nacimiento es obligatoria.'; return; }
      if (!baremo) { errEl.textContent = 'Seleccioná el baremo de referencia.'; return; }
      ev.target.disabled = true;
      try {
        await window.AppAPI.clinicianUpsertPatient({ paciente_id: code, fecha_nacimiento: dobIso, anio_nacimiento: Number(dobIso.slice(0, 4)), sexo: baremo, baremo_bdefs: baremo, pronombres: modal.querySelector('#mp-pronombres').value, identidad_genero: modal.querySelector('#mp-identidad').value.trim(), notas_clinicas: modal.querySelector('#mp-notes').value.trim(), activo: true });
        if (state.vaultUnlocked) {
          const rn = modal.querySelector('#mp-realname').value.trim();
          if (rn) state.vaultNames[code] = rn; else delete state.vaultNames[code];
          await window.AppAPI.clinicianSaveVault(await window.AppAPI.VaultCrypto.encryptObject(state.vaultNames, state.vaultPassphrase));
        }
        state.selectedPatientId = code; state.mobileDetailOpen = true; modal.remove(); await loadBootstrap(); showToast('Ficha guardada.');
      } catch (e) { errEl.textContent = e.message; ev.target.disabled = false; }
    });
  }

  function openInvitationConfirmModal(rol, link) {
    const msg = window.AppAPI.formatInvitation(rol, link), modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <div class="card-header" style="margin-bottom:8px;">
          <div><h3 class="card-title">Invitación lista para enviar</h3><p class="card-desc">${rol === 'Allegado' ? 'Podés enviar este mismo enlace a varios allegados: cada uno indica su vínculo y sus respuestas se guardan por separado.' : 'Copiá este mensaje y pegalo en WhatsApp o correo.'}</p></div>
          <button type="button" class="btn btn-sm btn-ghost" id="inv-x">✕</button>
        </div>
        <textarea id="inv-msg-box" class="textarea" rows="5" readonly>${esc(msg)}</textarea>
        <div class="modal-actions"><button type="button" class="btn" id="inv-close">Cerrar</button><button type="button" class="btn btn-primary" id="inv-copy">Copiar invitación</button></div>
      </div>`;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#inv-x').addEventListener('click', close);
    modal.querySelector('#inv-close').addEventListener('click', close);
    modal.querySelector('#inv-copy').addEventListener('click', () => { window.AppAPI.copyText(modal.querySelector('#inv-msg-box').value).then(() => { showToast('Invitación copiada.'); close(); }); });
  }

  function openAssignModal(p) {
    const cat = state.data.catalogo || []; let rol = 'Paciente';
    const modal = document.createElement('div'); modal.className = 'modal-backdrop';
    function renderModal() {
      const filtered = cat.filter(c => c.rol_destinatario === rol);
      const groups = DISORDER_ORDER.filter(g => filtered.some(c => c.grupo === g));
      filtered.forEach(c => { if (groups.indexOf(c.grupo) === -1) groups.push(c.grupo); });
      modal.innerHTML = `
        <div class="modal-card" style="max-width:600px;">
          <h3 class="card-title">Asignar escalas — ${esc(displayPatientName(p.paciente_id))}</h3>
          <div class="form-grid" style="margin-top:10px;">
            <div class="field"><label>Destinatario</label><select id="ma-rol" class="select"><option value="Paciente" ${rol === 'Paciente' ? 'selected' : ''}>Paciente</option><option value="Allegado" ${rol === 'Allegado' ? 'selected' : ''}>Allegados (enlace único compartido)</option></select></div>
            ${rol === 'Allegado' ? `
              <div class="field"><label>Cupo máximo de allegados (opcional)</label><select id="ma-max" class="select"><option value="">Sin límite (cerrás vos el enlace)</option><option value="2">Hasta 2 allegados</option><option value="3">Hasta 3 allegados</option><option value="4" selected>Hasta 4 allegados</option><option value="6">Hasta 6 allegados</option></select></div>
            ` : `
              <div class="field"><label>Nota breve (opcional)</label><input type="text" id="ma-notas" class="input" placeholder="Ej.: Evaluación inicial, control 6 m"></div>
            `}
          </div>
          ${rol === 'Allegado' ? `<div class="alert-banner alert-info" style="font-size:0.82rem;margin-top:0;">Cada allegado que abra el enlace completará su vínculo y etapa de conocimiento (ocultando automáticamente Infancia si solo lo conoce en la adultez).</div>` : ''}
          <div style="margin-top:6px;">
            ${groups.map(g => `<div class="scale-check-group"><h4 class="scale-check-group-title">${esc(g)}</h4>${filtered.filter(c => c.grupo === g).map(c => `<label class="scale-check-item"><input type="checkbox" name="ma-scale" value="${esc(c.scale_id)}"><div><strong>${esc(c.titulo_corto)}</strong><div class="small muted">${esc(c.titulo)}</div></div></label>`).join('')}</div>`).join('')}
          </div>
          <p id="ma-err" class="small" style="color:var(--alert-text);"></p>
          <div class="modal-actions"><button type="button" class="btn" id="ma-cancel">Cancelar</button><button type="button" class="btn btn-primary" id="ma-submit">Generar enlace</button></div>
        </div>`;
      modal.querySelector('#ma-rol').addEventListener('change', e => { rol = e.target.value; renderModal(); });
      modal.querySelector('#ma-cancel').addEventListener('click', () => modal.remove());
      modal.querySelector('#ma-submit').addEventListener('click', async ev => {
        const escalas = Array.from(modal.querySelectorAll('input[name="ma-scale"]:checked')).map(el => el.value);
        if (!escalas.length) { modal.querySelector('#ma-err').textContent = 'Seleccioná al menos una escala.'; return; }
        const maxEl = modal.querySelector('#ma-max'), notasEl = modal.querySelector('#ma-notas');
        ev.target.disabled = true;
        try {
          const res = await window.AppAPI.clinicianCreateAssignment({ paciente_id: p.paciente_id, rol, vinculo: '', escalas, max_respuestas: maxEl && maxEl.value ? Number(maxEl.value) : '', notas_asignacion: notasEl ? notasEl.value.trim() : '' });
          modal.remove(); state.activeTab = 'asignaciones'; state.asigFilter = 'todas'; await loadBootstrap();
          openInvitationConfirmModal(rol, getPatientLink(res.asignacion.token));
        } catch (e) { modal.querySelector('#ma-err').textContent = e.message; ev.target.disabled = false; }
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
      onSaved: async () => { try { state.data = await window.AppAPI.clinicianBootstrap(); } catch (e) {} },
      onClose: () => { renderApp(); }
    });
  }

  // ===========================================================================
  // EVENTOS DEL ÁREA DE TRABAJO
  // ===========================================================================
  function bindWorkspaceEvents() {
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
      window.AppReports.openExportModal({ patient: p, submission: sel, prevSubmission: prevSub, informantSubmissions: infSubs, cgis, interviews: ents, displayName: displayPatientName(p.paciente_id), vaultUnlocked: state.vaultUnlocked, fullData: state.data, windowDays: window.AppAPI.getPrefs().windowDays, includeAllDates: state.includeAllDates }, showToast);
    });

    document.querySelectorAll('[data-open-interview]').forEach(btn => btn.addEventListener('click', () => {
      const ev = (state.data.entrevistas_clinicas || []).find(x => x.entrevista_id === btn.getAttribute('data-open-interview'));
      const def = ev && (state.data.entrevistas_catalogo || []).find(x => x.instrumento_id === ev.instrumento_id);
      if (ev && def) launchInterview(p, def, ev);
    }));
    document.querySelectorAll('[data-del-interview]').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta evaluación en consulta?')) return;
      await window.AppAPI.clinicianDeleteInterview(btn.getAttribute('data-del-interview'));
      await loadBootstrap(); showToast('Evaluación eliminada.');
    }));

    const btnCgi = document.getElementById('btn-save-cgi');
    if (btnCgi) btnCgi.addEventListener('click', async () => {
      const cgi_s = document.getElementById('cgi-s').value, cgi_i = document.getElementById('cgi-i').value;
      if (!cgi_s && !cgi_i) { showToast('Elegí al menos CGI-S o CGI-I.'); return; }
      await window.AppAPI.clinicianSaveCgi({ paciente_id: p.paciente_id, fecha: document.getElementById('cgi-fecha').value, cgi_s, cgi_i, notas: document.getElementById('cgi-notas').value.trim() });
      await loadBootstrap(); showToast('Registro CGI guardado.');
    });
    document.querySelectorAll('[data-del-cgi]').forEach(btn => btn.addEventListener('click', async () => { await window.AppAPI.clinicianDeleteCgi(btn.getAttribute('data-del-cgi')); await loadBootstrap(); showToast('CGI eliminado.'); }));

    document.querySelectorAll('[data-copy-inv]').forEach(btn => btn.addEventListener('click', () => {
      window.AppAPI.copyText(window.AppAPI.formatInvitation(btn.getAttribute('data-inv-rol'), btn.getAttribute('data-copy-inv'))).then(() => showToast('Invitación copiada.'));
    }));
    document.querySelectorAll('[data-view-sub]').forEach(btn => btn.addEventListener('click', () => { state.selectedPacSubToken = btn.getAttribute('data-view-sub'); state.activeTab = 'resumen'; renderApp(); }));
    document.querySelectorAll('[data-reopen-asig]').forEach(btn => btn.addEventListener('click', async () => { if (!confirm('¿Reabrir esta asignación?')) return; await window.AppAPI.clinicianReopenAssignment(btn.getAttribute('data-reopen-asig')); await loadBootstrap(); showToast('Asignación reabierta.'); }));
    document.querySelectorAll('[data-toggle-closed]').forEach(btn => btn.addEventListener('click', async () => {
      const next = btn.getAttribute('data-next-closed') === '1';
      await window.AppAPI.clinicianToggleAssignmentClosed(btn.getAttribute('data-toggle-closed'), next);
      await loadBootstrap(); showToast(next ? 'Enlace de allegados cerrado.' : 'Enlace de allegados reabierto.');
    }));
    document.querySelectorAll('[data-del-asig]').forEach(btn => btn.addEventListener('click', async () => { if (!confirm('¿Eliminar esta asignación y todas sus respuestas asociadas?')) return; await window.AppAPI.clinicianDeleteAssignment(btn.getAttribute('data-del-asig')); await loadBootstrap(); showToast('Asignación eliminada.'); }));
    document.querySelectorAll('[data-del-resp]').forEach(btn => btn.addEventListener('click', async e => { e.stopPropagation(); if (!confirm('¿Eliminar únicamente la respuesta de este allegado?')) return; await window.AppAPI.clinicianDeleteResponse(btn.getAttribute('data-del-resp')); await loadBootstrap(); showToast('Respuesta de allegado eliminada.'); }));
  }

  async function init() {
    window.SettingsUI.applyTheme(window.AppAPI.getPrefs().theme);
    if (window.AppAPI.isDemoMode() || window.AppAPI.hasStoredAuth()) await loadBootstrap();
    else renderAuthScreen('');
  }

  return { init };
})();
