/**
 * Escalas Clínicas — Panel Profesional Núcleo (v1.3.0)
 * - Autoselección de cuenta Google (login_hint + button_auto_select) + sesión 30 días.
 * - Botón discreto de lápiz para editar paciente al final de las etiquetas filiatorias.
 * - Nomenclatura psiquiátrica estándar en acordeones y tarjetas.
 * - Gráficos independientes en BAARS-IV Infancia (cortes 3 y 6) y Actual (corte 5).
 * - BDEFS-LF con visualización dual (Radar + Columnas verticales) para comparación clínica.
 * - Módulos TEA/CEA (RAADS-14, AQ-50, RAADS-R, CAT-Q) y Tamizajes diferenciales (MSI-BPD, PCL-5, AUDIT).
 * - Respuestas y comentarios: pregunta ancha + columnas compactas para Paciente y todos los allegados
 *   (incluyendo escalas respondidas solo por allegados) + comentarios apilados debajo de cada pregunta.
 */
window.ClinicianUI = (function () {
  'use strict';

  const DISORDER_ORDER = [
    'TDAH y Desconexión Cognitiva',
    'Espectro autista (TEA / CEA)',
    'Trastorno bipolar',
    'Depresión',
    'Ansiedad',
    'Sueño',
    'Tamizajes diferenciales'
  ];
  const MONTHS_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const MONTHS_FULL_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  const LEVEL_RANK = { esperable: 1, subumbral: 2, significativo: 3, alerta: 4 };
  const LEVEL_NAMES = {
    esperable: 'Negativo / Sin hallazgos clínicos',
    subumbral: 'Subsindrómico / Leve',
    significativo: 'Clínicamente significativo',
    alerta: 'Alerta de riesgo suicida'
  };

  const state = {
    authenticated: false,
    data: null,
    activeNav: 'pacientes',
    selectedPatientId: '',
    mobileDetailOpen: false,
    activeTab: 'resumen',
    selectedPacSubToken: '',
    longMetric: 'baars_act_inat',
    searchQuery: '',
    vaultUnlocked: false,
    vaultPassphrase: '',
    vaultNames: {}
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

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
  function helpBtn(key) { return `<button type="button" class="help-btn" data-help-key="${esc(key)}" title="Ver puntos de corte y ficha técnica" aria-label="Ver puntos de corte">?</button>`; }
  function levelPill(level, label) { return `<span class="level-pill level-${level || 'esperable'}">${esc(label || '')}</span>`; }

  function pStyleTag(idx) { const k = idx % 7; return `background:var(--p${k}-bg);color:var(--p${k}-fg);`; }
  function pStyleBorder(idx) { const k = idx % 7; return `border-left-color:var(--p${k}-border);background:var(--p${k}-soft);`; }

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

  function worstLevel(levels) {
    let best = 'esperable';
    (levels || []).forEach(l => { if ((LEVEL_RANK[l] || 0) > (LEVEL_RANK[best] || 0)) best = l; });
    return best;
  }

  // ===========================================================================
  // AUTENTICACIÓN AUTOMÁTICA (30 DÍAS + login_hint + button_auto_select)
  // ===========================================================================
  function renderAuthScreen(errMsg) {
    document.body.classList.remove('mobile-detail-open');
    const cfg = window.APP_CONFIG;
    document.getElementById('app').innerHTML = `
      <header class="topbar"><div class="topbar-inner">
        <div><h1 class="brand-title">${esc(cfg.APP_HEADER_TITLE)}</h1><p class="brand-sub">Acceso exclusivo para el profesional</p></div>
      </div></header>
      <main class="container">
        <div class="card auth-box">
          <img src="icon-192.png" alt="Escalas Clínicas" style="width:64px;height:64px;border-radius:16px;margin:0 auto 12px;display:block;">
          <h2 class="card-title">Ingresá con tu cuenta de Google</h2>
          <p class="card-desc" style="margin-bottom:18px;">
            Una vez iniciada la sesión, este dispositivo recordará tu acceso y tu cuenta automáticamente durante 30 días.
          </p>
          ${errMsg ? `<div class="alert-banner alert-danger" style="text-align:left;">${esc(errMsg)}</div>` : ''}
          <div id="gsi-button-slot" style="display:flex;justify-content:center;margin:16px 0;"></div>
          <p class="small muted">Los pacientes y allegados ingresan únicamente mediante su enlace individual.</p>
        </div>
      </main>`;

    const initGsi = () => {
      if (!window.google || !window.google.accounts || !window.google.accounts.id) { setTimeout(initGsi, 250); return; }
      let savedHint = '';
      try { savedHint = localStorage.getItem('ec_last_email') || ''; } catch (e) {}
      const initOpts = {
        client_id: cfg.GOOGLE_CLIENT_ID,
        auto_select: true,
        button_auto_select: true,
        itp_support: true,
        callback: async (response) => {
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
      try { window.google.accounts.id.prompt(); } catch (e) {}
    };
    initGsi();
  }

  async function loadBootstrap() {
    document.getElementById('app').innerHTML = '<div class="boot-screen"><div class="spinner"></div><p>Cargando panel clínico...</p></div>';
    try {
      const res = await window.AppAPI.clinicianBootstrap();
      state.data = res;
      state.authenticated = true;
      if (!state.selectedPatientId && res.pacientes && res.pacientes.length) {
        state.selectedPatientId = res.pacientes[0].paciente_id;
      }
      renderApp();
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') {
        window.AppAPI.clearAllAuth();
        renderAuthScreen(err.message);
      } else {
        renderAuthScreen('No se pudo conectar con el servidor: ' + err.message);
      }
    }
  }

  // ===========================================================================
  // ENCABEZADO + BARRA INFERIOR MÓVIL + ROUTER DE 3 SECCIONES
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
            <button type="button" class="btn btn-sm" id="btn-refresh">Actualizar</button>
            ${!isDemo ? '<button type="button" class="btn btn-sm btn-ghost" id="btn-logout">Salir</button>' : ''}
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
    if (state.activeNav === 'config')    window.SettingsUI.bindEvents(state, { showToast, rerender: renderApp });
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
    const outBtn = document.getElementById('btn-logout');
    if (outBtn) outBtn.addEventListener('click', () => {
      window.AppAPI.clearAllAuth();
      state.vaultUnlocked = false; state.vaultNames = {}; state.vaultPassphrase = '';
      try { if (window.google && window.google.accounts && window.google.accounts.id) window.google.accounts.id.disableAutoSelect(); } catch (e) {}
      renderAuthScreen('Sesión cerrada en este dispositivo.');
    });
    document.querySelectorAll('[data-help-key]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation(); e.preventDefault();
      window.ManualUI.showHelpModal(btn.getAttribute('data-help-key'));
    }));
  }

  // ===========================================================================
  // SECCIÓN PACIENTES
  // ===========================================================================
  function renderPatientsWorkspace() {
    const q = state.searchQuery.trim().toLowerCase();
    const pacientes = (state.data.pacientes || []).filter(p => {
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
              <h2 class="card-title">Pacientes (${(state.data.pacientes || []).length})</h2>
              <button type="button" class="btn btn-sm btn-primary" id="btn-new-patient">+ Nuevo</button>
            </div>
            <input type="search" id="inp-search-patient" class="input" placeholder="Buscar por nombre o código..." value="${esc(state.searchQuery)}">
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
    const allSubs = (state.data.respuestas || []).filter(r => r.paciente_id === pid && r.fecha_envio).sort((a, b) => String(b.fecha_envio).localeCompare(String(a.fecha_envio)));
    const pacSubs = allSubs.filter(s => s.rol === 'Paciente');
    const infSubs = allSubs.filter(s => s.rol === 'Allegado');
    const cgis = (state.data.evaluaciones_clinicas || []).filter(e => e.paciente_id === pid).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    const ents = (state.data.entrevistas_clinicas || []).filter(e => e.paciente_id === pid).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));

    let tabContent = '';
    if (state.activeTab === 'resumen')      tabContent = renderTabResumen(p, pacSubs, infSubs, ents);
    if (state.activeTab === 'respuestas')   tabContent = renderTabRespuestas(p, pacSubs, infSubs);
    if (state.activeTab === 'longitudinal') tabContent = renderTabLongitudinal(p, allSubs, cgis, ents);
    if (state.activeTab === 'asignaciones') tabContent = renderTabAsignaciones(p, asigs, allSubs);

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
  // PLANTILLA ÚNICA DE TARJETA DE RESULTADO
  // ===========================================================================
  function renderUniformScaleCard(opts) {
    return `
      <article class="scale-result-card">
        <div class="src-head">
          <div class="src-title-wrap">
            <h4 class="src-title">${esc(opts.title)}</h4>
            ${opts.subtitle ? `<span class="src-subtitle">${esc(opts.subtitle)}</span>` : ''}
          </div>
          <div class="src-head-right">
            ${levelPill(opts.level, opts.levelLabel)}
            ${opts.helpKey ? helpBtn(opts.helpKey) : ''}
          </div>
        </div>
        ${opts.metricsHtml ? `<div class="src-metrics-grid">${opts.metricsHtml}</div>` : ''}
        ${opts.chartHtml ? `<div class="src-chart-wrap">${opts.chartHtml}</div>` : ''}
        ${opts.footerHtml ? `<div class="src-footer">${opts.footerHtml}</div>` : ''}
      </article>`;
  }

  function metricCol(participantIdx, participantName, bigVal, detailLines) {
    return `
      <div class="src-metric-col">
        <span class="src-participant-tag" style="${pStyleTag(participantIdx)}">${esc(participantName)}</span>
        <div class="src-big-val">${esc(bigVal)}</div>
        ${(detailLines || []).filter(Boolean).map(l => `<div class="src-detail-line">${l}</div>`).join('')}
      </div>`;
  }

  function renderInterviewUniformCard(ev) {
    const S = window.AppScoring, inst = ev.instrumento_id, r = S.scoreInterview(inst, ev.datos);
    const actions = `<div style="display:flex;gap:6px;"><button type="button" class="btn btn-sm" data-open-interview="${esc(ev.entrevista_id)}">Abrir / Editar</button><button type="button" class="btn btn-sm btn-danger" data-del-interview="${esc(ev.entrevista_id)}">Eliminar</button></div>`;
    if (inst === 'diva5') {
      const m = metricCol(0, 'Evaluación en consulta', `A: ${r.adulto_a}/9 · H/I: ${r.adulto_hi}/9`, [
        `Adultez: Inatención ${r.adulto_a}/9 · H/I ${r.adulto_hi}/9`,
        `Infancia (5–12 a): Inatención ${r.infancia_a}/9 · H/I ${r.infancia_hi}/9`,
        r.gravedad ? `Gravedad: <strong>${esc(r.gravedad)}</strong>${r.remision_parcial ? ' · Remisión parcial' : ''}` : ''
      ]);
      return renderUniformScaleCard({ title: `DIVA-5 · ${S.formatDateAR(ev.fecha)}`, subtitle: `Entrevista heteroadministrada (${ev.estado})`, level: r.level, levelLabel: r.diagnostico_label, helpKey: 'diva5', metricsHtml: m, footerHtml: `<span>DSM-5 adulto: ≥5/9 · Infancia: ≥3</span>${actions}` });
    }
    if (inst === 'cssrs') {
      const m = metricCol(0, 'Evaluación en consulta', r.riesgo, [
        `Ideación último mes: Q1=${r.q1?'Sí':'No'} · Q2=${r.q2?'Sí':'No'} · Q3=${r.q3?'Sí':'No'} · Q4=${r.q4?'Sí':'No'} · Q5=${r.q5?'Sí':'No'}`,
        `Conducta suicida: Vida=${r.q6v?'Sí':'No'}${r.q6v ? ` · Últimos 3 m=${r.q6_3m?'Sí':'No'}` : ''}`,
        ev.datos && ev.datos.notas ? `<em>${esc(ev.datos.notas)}</em>` : ''
      ]);
      return renderUniformScaleCard({ title: `C-SSRS (Screener) · ${S.formatDateAR(ev.fecha)}`, subtitle: 'Estratificación de riesgo suicida', level: r.level, levelLabel: r.label, helpKey: 'cssrs', metricsHtml: m, footerHtml: `<span>Bajo (Q1–Q2) · Moderado (Q3/vida) · Alto (Q4–Q5/≤3m)</span>${actions}` });
    }
    if (inst === 'madrs') {
      const m = metricCol(0, 'Evaluación en consulta', `${r.total} / 60`, [
        `Ítem 10 (pensamientos suicidas): <strong>${r.item10}/6</strong>`,
        ev.datos && ev.datos.notas ? `<em>${esc(ev.datos.notas)}</em>` : ''
      ]);
      return renderUniformScaleCard({ title: `MADRS · ${S.formatDateAR(ev.fecha)}`, subtitle: 'Escala de Depresión de Montgomery-Åsberg', level: r.level, levelLabel: r.label, helpKey: 'madrs', metricsHtml: m, footerHtml: `<span>0–6 remisión · 7–19 leve · 20–34 moderada · ≥35 grave</span>${actions}` });
    }
    if (inst === 'ymrs') {
      const m = metricCol(0, 'Evaluación en consulta', `${r.total} / 60`, [
        `Ítems evaluados: ${r.answered}/11`,
        ev.datos && ev.datos.notas ? `<em>${esc(ev.datos.notas)}</em>` : ''
      ]);
      return renderUniformScaleCard({ title: `YMRS · ${S.formatDateAR(ev.fecha)}`, subtitle: 'Escala de Manía de Young', level: r.level, levelLabel: r.label, helpKey: 'ymrs', metricsHtml: m, footerHtml: `<span>0–12 remisión · 13–19 subsindrómico · 20–25 leve · 26–37 mod. · ≥38 grave</span>${actions}` });
    }
    if (inst === 'bipolarity_index') {
      const dm = r.domains || {};
      const m = metricCol(0, 'Evaluación en consulta', `${r.total} / 100`, [
        `Episodio: ${dm.episodio ?? '—'} · Inicio: ${dm.inicio ?? '—'} · Curso: ${dm.curso ?? '—'}`,
        `Respuesta fármacos: ${dm.respuesta ?? '—'} · Flia: ${dm.familia ?? '—'}`,
        ev.datos && ev.datos.notas ? `<em>${esc(ev.datos.notas)}</em>` : ''
      ]);
      const chart = window.AppCharts.svgHorizontalBars([
        { label: 'Características episodio', value: dm.episodio, color: '#1E3A5F' },
        { label: 'Edad de inicio', value: dm.inicio, color: '#0F766E' },
        { label: 'Curso evolutivo', value: dm.curso, color: '#1E3A5F' },
        { label: 'Respuesta a tratamiento', value: dm.respuesta, color: '#0F766E' },
        { label: 'Antecedentes familiares', value: dm.familia, color: '#1E3A5F' }
      ], 20, { cutoffs: [{ value: 10, label: 'Ref. 10', color: '#B45309' }] });
      return renderUniformScaleCard({ title: `Bipolarity Index · ${S.formatDateAR(ev.fecha)}`, subtitle: 'Índice de Bipolaridad de Sachs (5 dominios)', level: r.level, levelLabel: r.label, helpKey: 'bipolarity_index', metricsHtml: m, chartHtml: chart, footerHtml: `<span>&lt;30 baja · 30–49 intermedia · ≥50 alta probabilidad bipolar</span>${actions}` });
    }
    return '';
  }

  // ===========================================================================
  // PESTAÑA 1: RESULTADOS Y GRÁFICOS
  // ===========================================================================
  function renderTabResumen(p, pacSubs, infSubs, ents) {
    const S = window.AppScoring, C = window.AppCharts;
    if (!pacSubs.length && !infSubs.length && !ents.length) {
      return `<div class="card" style="text-align:center;padding:30px;"><p class="muted">Todavía no hay resultados registrados para este paciente.</p><p class="small muted">Usá <strong>+ Asignar escalas</strong> o <strong>+ Evaluar en consulta</strong>.</p></div>`;
    }

    const selPac = pacSubs.find(s => s.token === state.selectedPacSubToken) || pacSubs[0] || null;
    if (selPac) state.selectedPacSubToken = selPac.token;
    const pSc = selPac ? S.scoreSubmission(selPac) : {};
    const infList = infSubs.map((sub, idx) => ({
      idx: idx + 1, sub, label: (sub.vinculo && String(sub.vinculo).trim()) || `Allegado ${idx + 1}`, sc: S.scoreSubmission(sub)
    }));

    const safetyAlerts = getPatientSafetyAlerts(p.paciente_id);

    // --- 1. TDAH y Desconexión Cognitiva ---
    const tdahCards = [], tdahLevels = [];
    if (infList.length) {
      const comp = S.buildMultiInformantComparison(selPac, infSubs);
      if (comp.rows.length) {
        tdahCards.push(renderUniformScaleCard({
          title: `Comparativa horizontal — Paciente vs. Allegados (${infList.map(x => x.label).join(', ')})`,
          subtitle: 'Dimensiones compartidas con etiquetas completas',
          level: 'esperable', levelLabel: `${infList.length} allegado(s)`, helpKey: 'contraste_allegado',
          chartHtml: C.svgHorizontalComparison(comp.rows, comp.participants),
          footerHtml: `<span>Cada color identifica al participante en resultados, gráficos y comentarios.</span>`
        }));
      }
    }

    if (pSc.asrs_v11) {
      const a = pSc.asrs_v11; tdahLevels.push(a.level);
      const m = metricCol(0, 'Paciente', `${a.partAShaded} / 6`, [
        `Parte A (zona sombreada OMS): <strong>${a.partAShaded}/6</strong> (bruto ${a.partA.sum}/24)`,
        `Parte B: ${a.partBShaded}/12 sombreados (bruto ${a.partB.sum}/48) · Total: ${a.total.sum}/72`
      ]);
      const chart = C.svgVerticalBars([
        { label: 'Parte A\n(zona somb.)', v1: a.partAShaded, valLabel1: `${a.partAShaded}/6`, color: a.partAShaded >= 4 ? '#B91C1C' : '#1E3A5F' },
        { label: 'Parte B\n(somb./2)', v1: Math.min(6, Number((a.partBShaded / 2).toFixed(1))), valLabel1: `${a.partBShaded}/12`, color: '#0F766E' }
      ], { maxVal: 6, height: 190, cutoffs: [{ value: 4, label: 'Corte Parte A (≥4)', color: '#B91C1C' }] });
      tdahCards.push(renderUniformScaleCard({ title: 'ASRS v1.1 — Tamizaje TDAH Adultos (OMS)', subtitle: 'Últimos 6 meses · 18 ítems', level: a.level, levelLabel: a.levelLabel, helpKey: 'asrs_v11', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(a.cutoffText)}</span>` }));
    }

    // BAARS-IV Actual — gráfico propio (Opción A, corte en 5)
    const baInf = infList.filter(x => x.sc.baars_actual_allegado);
    if (pSc.baars_actual || baInf.length) {
      const cols = [], lvls = [];
      if (pSc.baars_actual) {
        const ba = pSc.baars_actual; lvls.push(ba.level);
        cols.push(metricCol(0, 'Paciente', `A: ${ba.inat.count3}/9 · H/I: ${ba.hi.count3}/9`, [
          `Inatención: ${ba.inat.count3}/9 (bruto ${ba.inat.sum}) · H/I: ${ba.hi.count3}/9 (Hip ${ba.hip.count3}/5, Imp ${ba.imp.count3}/4)`,
          `SCT/CDS: ${ba.sct.count3}/9 (bruto ${ba.sct.sum})`,
          ba.edad_inicio ? `Edad inicio: ${esc(ba.edad_inicio)}` : ''
        ]));
      }
      baInf.forEach(x => {
        const ba = x.sc.baars_actual_allegado; lvls.push(ba.level);
        cols.push(metricCol(x.idx, x.label, `A: ${ba.inat.count3}/9 · H/I: ${ba.hi.count3}/9`, [
          `Inatención: ${ba.inat.count3}/9 (bruto ${ba.inat.sum}) · H/I: ${ba.hi.count3}/9`,
          `SCT/CDS: ${ba.sct.count3}/9 · Inicio ref.: ${esc(ba.edad_inicio || 's/d')}`
        ]));
      });
      const wl = worstLevel(lvls); tdahLevels.push(wl);
      const refBa = pSc.baars_actual || baInf[0].sc.baars_actual_allegado;
      const chartAct = C.svgVerticalBars([
        { label: 'Inatención\n(≥3)', v1: refBa.inat.count3, valLabel1: `${refBa.inat.count3}/9`, color: refBa.inat.count3 >= 5 ? '#B91C1C' : '#1E3A5F' },
        { label: 'Hiperact./Imp.\n(≥3)', v1: refBa.hi.count3, valLabel1: `${refBa.hi.count3}/9`, color: refBa.hi.count3 >= 5 ? '#B91C1C' : '#1E3A5F' },
        { label: 'SCT / CDS\n(≥3)', v1: refBa.sct.count3, valLabel1: `${refBa.sct.count3}/9`, color: refBa.sct.count3 >= 5 ? '#B45309' : '#0F766E' }
      ], { maxVal: 9, height: 210, cutoffs: [{ value: 5, label: 'Corte adulto DSM-5-TR (≥5)', color: '#B91C1C' }] });
      tdahCards.push(renderUniformScaleCard({
        title: 'BAARS-IV Actual + SCT (últimos 6 meses)', subtitle: 'Síntomas frecuentes en ítems puntuados en 3 o 4',
        level: wl, levelLabel: pSc.baars_actual ? pSc.baars_actual.levelLabel : refBa.levelLabel, helpKey: 'baars_actual',
        metricsHtml: cols.join(''), chartHtml: chartAct,
        footerHtml: `<span>Corte DSM-5-TR adulto: ≥5/9 síntomas</span>${refBa.ambitos ? `<span>Ámbitos: ${esc(refBa.ambitos)}</span>` : ''}`
      }));
    }

    // BAARS-IV Infancia — gráfico propio (Opción A, cortes en 3 y 6)
    const biInf = infList.filter(x => x.sc.baars_infancia_allegado);
    if (pSc.baars_infancia || biInf.length) {
      const cols = [], lvls = [];
      if (pSc.baars_infancia) {
        const bi = pSc.baars_infancia; lvls.push(bi.level);
        cols.push(metricCol(0, 'Paciente', `A: ${bi.inat.count3}/9 · H/I: ${bi.hi.count3}/9`, [`Bruto Inat: ${bi.inat.sum}/36 · Bruto H/I: ${bi.hi.sum}/36`, bi.ambitos ? `Ámbitos: ${esc(bi.ambitos)}` : '']));
      }
      biInf.forEach(x => {
        const bi = x.sc.baars_infancia_allegado; lvls.push(bi.level);
        cols.push(metricCol(x.idx, x.label, `A: ${bi.inat.count3}/9 · H/I: ${bi.hi.count3}/9`, [`Bruto Inat: ${bi.inat.sum}/36 · Bruto H/I: ${bi.hi.sum}/36`, bi.ambitos ? `Ámbitos: ${esc(bi.ambitos)}` : '']));
      });
      const wl = worstLevel(lvls); tdahLevels.push(wl);
      const refBi = pSc.baars_infancia || biInf[0].sc.baars_infancia_allegado;
      const chartInf = C.svgVerticalBars([
        { label: 'Inatención\ninfancia (≥3)', v1: refBi.inat.count3, valLabel1: `${refBi.inat.count3}/9`, color: refBi.inat.count3 >= 6 ? '#B91C1C' : (refBi.inat.count3 >= 3 ? '#B45309' : '#64748B') },
        { label: 'Hiperact./Imp.\ninfancia (≥3)', v1: refBi.hi.count3, valLabel1: `${refBi.hi.count3}/9`, color: refBi.hi.count3 >= 6 ? '#B91C1C' : (refBi.hi.count3 >= 3 ? '#B45309' : '#64748B') }
      ], {
        maxVal: 9, height: 210,
        cutoffs: [
          { value: 3, label: 'Criterio B (<12 a: ≥3)', color: '#B45309' },
          { value: 6, label: 'Umbral infantil (≥6)', color: '#B91C1C' }
        ]
      });
      tdahCards.push(renderUniformScaleCard({
        title: 'BAARS-IV Infancia (5 a 12 años)', subtitle: 'Evaluación retrospectiva de inicio en el neurodesarrollo',
        level: wl, levelLabel: pSc.baars_infancia ? pSc.baars_infancia.levelLabel : refBi.levelLabel, helpKey: 'baars_infancia',
        metricsHtml: cols.join(''), chartHtml: chartInf,
        footerHtml: `<span>Criterio B: ≥3 síntomas (&lt;12 a) · Umbral infantil completo: ≥6/9</span>`
      }));
    }

    if (pSc.wurs25) {
      const w = pSc.wurs25; tdahLevels.push(w.level);
      const m = metricCol(0, 'Paciente', `${w.sum} / 100`, [`Ítems respondidos: ${w.answered}/25${w.proratedSum ? ` · Prorrateado: ${w.proratedSum}` : ''}`]);
      const chart = C.svgHorizontalBars([{ label: 'Puntaje WURS-25', value: w.sum, valLabel: `${w.sum}/100`, color: w.sum >= 46 ? '#B91C1C' : (w.sum >= 36 ? '#B45309' : '#0F766E') }], 100, { cutoffs: [{ value: 36, label: 'Sens. (36)', color: '#B45309' }, { value: 46, label: 'Espec. (46)', color: '#B91C1C' }] });
      tdahCards.push(renderUniformScaleCard({ title: 'WURS-25 — Escala Retrospectiva de Wender Utah', subtitle: 'Síntomas y regulación afectiva en la infancia', level: w.level, levelLabel: w.levelLabel, helpKey: 'wurs25', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(w.cutoffText)}</span>` }));
    }

    // BDEFS-LF — VISUALIZACIÓN DUAL (Radar + Columnas verticales)
    const bdInf = infList.filter(x => x.sc.bdefs_lf_allegado);
    if (pSc.bdefs_lf || bdInf.length) {
      const cols = [], lvls = [];
      if (pSc.bdefs_lf) {
        const bd = pSc.bdefs_lf; lvls.push(bd.level);
        cols.push(metricCol(0, 'Paciente', `${bd.total.sum} / 356`, [`Media: <strong>${S.formatNum(bd.total.mean, 2)}/4</strong> · Ítems ≥3: ${bd.total.count3}/89`]));
      }
      bdInf.forEach(x => {
        const bd = x.sc.bdefs_lf_allegado; lvls.push(bd.level);
        cols.push(metricCol(x.idx, x.label, `${bd.total.sum} / 356`, [`Media: <strong>${S.formatNum(bd.total.mean, 2)}/4</strong> · Ítems ≥3: ${bd.total.count3}/89`]));
      });
      const wl = worstLevel(lvls); tdahLevels.push(wl);
      const primaryBd = pSc.bdefs_lf || bdInf[0].sc.bdefs_lf_allegado;
      const bdefsColsSvg = C.svgVerticalBars(
        primaryBd.dimensions.map(d => ({
          label: d.label.replace(' y Prob.', '\ny Prob.').replace(' Emocional', '\nEmoc.').replace(' del ', '\n'),
          v1: d.mean !== null ? Number(d.mean.toFixed(2)) : 0,
          valLabel1: S.formatNum(d.mean, 2),
          color: d.mean >= 2.5 ? '#B91C1C' : (d.mean >= 2.0 ? '#B45309' : '#0F766E')
        })),
        {
          maxVal: 4, height: 230,
          cutoffs: [
            { value: 2.0, label: 'Mod. (2,0)', color: '#B45309' },
            { value: 2.5, label: 'Marc. (2,5)', color: '#B91C1C' }
          ]
        }
      );
      const dualCharts = `
        <div class="dual-chart-grid">
          <div class="dual-chart-box"><p class="dual-chart-title">Vista A — Gráfico radar (perfil global)</p>${C.svgRadar(primaryBd.dimensions)}</div>
          <div class="dual-chart-box"><p class="dual-chart-title">Vista B — Columnas por dimensión (media 1–4)</p>${bdefsColsSvg}</div>
        </div>`;
      tdahCards.push(renderUniformScaleCard({
        title: 'BDEFS-LF — Funciones Ejecutivas en la Vida Cotidiana', subtitle: '89 ítems · 5 dimensiones (ambas vistas activas para evaluación comparativa)',
        level: wl, levelLabel: primaryBd.levelLabel, helpKey: 'bdefs_lf',
        metricsHtml: cols.join(''), chartHtml: dualCharts,
        footerHtml: `<span>${esc(primaryBd.cutoffText)}</span>`
      }));
    }

    const bfInf = infList.filter(x => x.sc.bfis_lf_allegado);
    if (pSc.bfis_lf || bfInf.length) {
      const cols = [], lvls = [];
      if (pSc.bfis_lf) {
        const bf = pSc.bfis_lf; lvls.push(bf.level);
        cols.push(metricCol(0, 'Paciente', `${S.formatNum(bf.mean, 2)} / 9`, [`${bf.relCount} áreas ≥5 · ${bf.severeCount} áreas ≥7 (NO=${bf.noCount})`]));
      }
      bfInf.forEach(x => {
        const bf = x.sc.bfis_lf_allegado; lvls.push(bf.level);
        cols.push(metricCol(x.idx, x.label, `${S.formatNum(bf.mean, 2)} / 9`, [`${bf.relCount} áreas ≥5 · ${bf.severeCount} áreas ≥7 (NO=${bf.noCount})`]));
      });
      const wl = worstLevel(lvls); tdahLevels.push(wl);
      const primaryBf = pSc.bfis_lf || bfInf[0].sc.bfis_lf_allegado;
      tdahCards.push(renderUniformScaleCard({
        title: 'BFIS-LF — Deterioro Funcional (15 áreas)', subtitle: 'Escala 0–9 con líneas de corte en 5 (moderado) y 7 (grave)',
        level: wl, levelLabel: primaryBf.levelLabel, helpKey: 'bfis_lf',
        metricsHtml: cols.join(''), chartHtml: C.svgHorizontalBars(primaryBf.domains.map(d => ({ label: d.name, value: d.value, isNo: d.isNo })), 9),
        footerHtml: `<span>${esc(primaryBf.cutoffText)}</span>`
      }));
    }

    if (pSc.aci_cds) {
      const aci = pSc.aci_cds; tdahLevels.push(aci.level);
      const m = metricCol(0, 'Paciente', `${aci.core10.sum} / 30`, [`Núcleo discriminante 10 ítems · Media ${S.formatNum(aci.core10.mean, 2)}/3`, `Total 16 ítems: ${aci.total.sum}/48`]);
      const chart = C.svgHorizontalBars([{ label: 'Núcleo CDS (10 ítems)', value: aci.core10.sum, valLabel: `${aci.core10.sum}/30`, color: aci.core10.sum >= 20 ? '#B91C1C' : (aci.core10.sum >= 15 ? '#B45309' : '#0F766E') }], 30, { cutoffs: [{ value: 15, label: 'Mod. (15)', color: '#B45309' }, { value: 20, label: 'Marc. (20)', color: '#B91C1C' }] });
      tdahCards.push(renderUniformScaleCard({ title: 'ACI — Inventario de Concentración del Adulto (CDS)', subtitle: 'Cognitive Disengagement Syndrome', level: aci.level, levelLabel: aci.levelLabel, helpKey: 'aci_cds', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(aci.cutoffText)}</span>` }));
    }

    ents.filter(e => e.instrumento_id === 'diva5').forEach(ev => {
      tdahLevels.push(S.scoreInterview('diva5', ev.datos).level);
      tdahCards.push(renderInterviewUniformCard(ev));
    });

    // --- 2. Espectro autista (TEA / CEA) ---
    const teaCards = [], teaLevels = [];
    if (pSc.raads14) {
      const r = pSc.raads14; teaLevels.push(r.level);
      const m = metricCol(0, 'Paciente', `${r.sum} / 42`, r.subscales.map(s => `${s.label}: <strong>${s.sum}/${s.max}</strong>`));
      const chart = C.svgHorizontalBars([
        { label: 'Total RAADS-14', value: r.sum, valLabel: `${r.sum}/42`, color: r.sum >= 14 ? '#B91C1C' : (r.sum >= 10 ? '#B45309' : '#0F766E') },
        ...r.subscales.map(s => ({ label: s.label, value: Math.round((s.sum / s.max) * 42), valLabel: `${s.sum}/${s.max}`, color: '#1E3A5F' }))
      ], 42, { cutoffs: [{ value: 14, label: 'Corte TEA (14)', color: '#B91C1C' }] });
      teaCards.push(renderUniformScaleCard({ title: 'RAADS-14 Screen — Tamizaje de Autismo en Adultos', subtitle: '14 ítems · 3 subescalas', level: r.level, levelLabel: r.levelLabel, helpKey: 'raads14', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(r.cutoffText)}</span>` }));
    }
    if (pSc.aq50) {
      const a = pSc.aq50; teaLevels.push(a.level);
      const m = metricCol(0, 'Paciente', `${a.sum} / 50`, [`Respondidos: ${a.answered}/50`, a.subscales.map(s => `${s.label}: ${s.sum}/10`).join(' · ')]);
      const chart = C.svgVerticalBars(a.subscales.map(s => ({ label: s.label.replace(' ', '\n'), v1: s.sum, valLabel1: `${s.sum}/10`, color: s.sum >= 6 ? '#B91C1C' : '#1E3A5F' })), { maxVal: 10, height: 215, cutoffs: [{ value: 6, label: 'Ref. dominio (6)', color: '#B45309' }] });
      teaCards.push(renderUniformScaleCard({ title: 'AQ-50 — Cociente del Espectro Autista', subtitle: '50 ítems · 5 dominios (0–10 c/u)', level: a.level, levelLabel: a.levelLabel, helpKey: 'aq50', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(a.cutoffText)}</span>` }));
    }
    if (pSc.raads_r) {
      const r = pSc.raads_r; teaLevels.push(r.level);
      const m = metricCol(0, 'Paciente', `${r.sum} / 240`, r.subscales.map(s => `${s.label}: <strong>${s.sum}/${s.max}</strong> (corte ≥${s.cut})`));
      const chart = C.svgHorizontalBars(r.subscales.map(s => ({ label: s.label, value: s.pct, valLabel: `${s.sum}/${s.max}`, color: s.sum >= s.cut ? '#B91C1C' : '#0F766E' })), 100, { cutoffs: [{ value: 30, label: 'Ref. ~30%', color: '#B45309' }] });
      teaCards.push(renderUniformScaleCard({ title: 'RAADS-R — Escala Diagnóstica de Autismo Revisada', subtitle: '80 ítems · 4 dominios (porcentaje sobre máximo del dominio)', level: r.level, levelLabel: r.levelLabel, helpKey: 'raads_r', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(r.cutoffText)}</span>` }));
    }
    if (pSc.cat_q) {
      const c = pSc.cat_q; teaLevels.push(c.level);
      const m = metricCol(0, 'Paciente', `${c.sum} / 175`, c.subscales.map(s => `${s.label}: <strong>${s.sum}/${s.max}</strong>`));
      const chart = C.svgHorizontalBars([
        { label: 'Total CAT-Q', value: c.sum, valLabel: `${c.sum}/175`, color: c.sum >= 125 ? '#B91C1C' : (c.sum >= 100 ? '#B45309' : '#0F766E') }
      ], 175, { cutoffs: [{ value: 100, label: 'Elevado (100)', color: '#B45309' }, { value: 125, label: 'Muy elev. (125)', color: '#B91C1C' }] });
      teaCards.push(renderUniformScaleCard({ title: 'CAT-Q — Rasgos de Camuflaje Autista', subtitle: '25 ítems · Compensación, Enmascaramiento y Asimilación', level: c.level, levelLabel: c.levelLabel, helpKey: 'cat_q', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(c.cutoffText)}</span>` }));
    }

    // --- 3. Trastorno bipolar ---
    const bipCards = [], bipLevels = [];
    if (pSc.mdq) {
      const mdq = pSc.mdq; bipLevels.push(mdq.level);
      const m = metricCol(0, 'Paciente', `${mdq.yesCount} / 13 Sí`, [`Concurrencia (P2): <strong>${esc(mdq.p2 || '—')}</strong> · Impacto (P3): <strong>${esc(mdq.p3 || '—')}</strong>`, `Act. Positiva: ${mdq.actPos}/5 · Act. Negativa/Irritable: ${mdq.actNeg}/5 · Flia (P4): ${esc(mdq.p4 || '—')}`]);
      const chart = C.svgHorizontalBars([{ label: 'Síntomas MDQ (P1)', value: mdq.yesCount, valLabel: `${mdq.yesCount}/13`, color: mdq.positiveFull ? '#B91C1C' : (mdq.yesCount >= 7 ? '#B45309' : '#0F766E') }], 13, { cutoffs: [{ value: 7, label: 'Corte (7)', color: '#B45309' }] });
      bipCards.push(renderUniformScaleCard({ title: 'MDQ — Cuestionario de Trastornos del Ánimo', subtitle: 'Tamizaje bipolar clásico', level: mdq.level, levelLabel: mdq.resultado, helpKey: 'mdq', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(mdq.cutoffText)}</span>` }));
    }
    if (pSc.hcl32) {
      const h = pSc.hcl32; bipLevels.push(h.level);
      const m = metricCol(0, 'Paciente', `${h.yesCount} / 32 Sí`, [`Factor 1 (Activo/Eufórico): <strong>${h.f1Activo}/${h.f1Max}</strong> · Factor 2 (Irritable/Riesgo): <strong>${h.f2Irritable}/${h.f2Max}</strong>`, h.duracion ? `Duración habitual: ${esc(h.duracion)}${h.impacto_global ? ' · Impacto: ' + esc(h.impacto_global) : ''}` : '']);
      const chart = C.svgHorizontalBars([{ label: 'Total HCL-32 (Sí)', value: h.yesCount, valLabel: `${h.yesCount}/32`, color: h.yesCount >= 14 ? '#B91C1C' : (h.yesCount >= 11 ? '#B45309' : '#0F766E') }], 32, { cutoffs: [{ value: 14, label: 'Corte (14)', color: '#B91C1C' }] });
      bipCards.push(renderUniformScaleCard({ title: 'HCL-32 — Lista de Comprobación de Hipomanía', subtitle: 'Alta sensibilidad para hipomanía pasada / TB-II', level: h.level, levelLabel: h.levelLabel, helpKey: 'hcl32', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(h.cutoffText)}</span>` }));
    }
    if (pSc.bsds) {
      const b = pSc.bsds; bipLevels.push(b.level);
      const m = metricCol(0, 'Paciente', `${b.sum} / 25`, [`Frases marcadas: ${b.checked}/19 + Ajuste global: +${b.adjPts}`, b.item6Flag ? `<strong style="color:var(--alert-text);">Marcó frase 6 (desesperanza / suicidio en fases bajas).</strong>` : '']);
      const chart = C.svgHorizontalBars([{ label: 'Puntaje BSDS', value: b.sum, valLabel: `${b.sum}/25`, color: b.sum >= 20 ? '#B91C1C' : (b.sum >= 13 ? '#B45309' : '#0F766E') }], 25, { cutoffs: [{ value: 13, label: 'Pos. (13)', color: '#B45309' }, { value: 20, label: 'Alta (20)', color: '#B91C1C' }] });
      bipCards.push(renderUniformScaleCard({ title: 'BSDS — Escala Diagnóstica del Espectro Bipolar', subtitle: 'Validación argentina · Patrón bifásico', level: b.level, levelLabel: b.levelLabel, helpKey: 'bsds', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(b.cutoffText)}</span>` }));
    }
    ents.filter(e => e.instrumento_id === 'bipolarity_index' || e.instrumento_id === 'ymrs').forEach(ev => {
      bipLevels.push(S.scoreInterview(ev.instrumento_id, ev.datos).level);
      bipCards.push(renderInterviewUniformCard(ev));
    });

    // --- 4. Depresión y riesgo ---
    const depCards = [], depLevels = [];
    if (pSc.phq9) {
      const ph = pSc.phq9; depLevels.push(ph.level);
      const m = metricCol(0, 'Paciente', `${ph.sum} / 27`, [`Ítem 9 (riesgo): <strong>${ph.item9}/3</strong> · Impacto: ${esc(ph.impacto || '—')}`, ph.missingTotal ? `${ph.missingTotal} ítem(s) sin dato` : '']);
      const chart = C.svgHorizontalBars([{ label: 'Puntaje PHQ-9', value: ph.sum, valLabel: `${ph.sum}/27`, color: ph.sum >= 10 || ph.alertSafety ? '#B91C1C' : (ph.sum >= 5 ? '#B45309' : '#0F766E') }], 27, { cutoffs: [{ value: 10, label: 'Corte (10)', color: '#B45309' }, { value: 15, label: 'Mod-G (15)', color: '#B91C1C' }] });
      depCards.push(renderUniformScaleCard({ title: 'PHQ-9 — Cuestionario de Salud del Paciente', subtitle: 'Últimas 2 semanas', level: ph.level, levelLabel: ph.levelLabel, helpKey: 'phq9', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(ph.cutoffText)}</span>` }));
    }
    ents.filter(e => e.instrumento_id === 'madrs' || e.instrumento_id === 'cssrs').forEach(ev => {
      depLevels.push(S.scoreInterview(ev.instrumento_id, ev.datos).level);
      depCards.push(renderInterviewUniformCard(ev));
    });

    // --- 5. Ansiedad ---
    const anxCards = [], anxLevels = [];
    if (pSc.gad7) {
      const g = pSc.gad7; anxLevels.push(g.level);
      const m = metricCol(0, 'Paciente', `${g.sum} / 21`, [`Severidad: <strong>${esc(g.band)}</strong>`]);
      const chart = C.svgHorizontalBars([{ label: 'Puntaje GAD-7', value: g.sum, valLabel: `${g.sum}/21`, color: g.sum >= 10 ? '#B91C1C' : (g.sum >= 5 ? '#B45309' : '#0F766E') }], 21, { cutoffs: [{ value: 10, label: 'Corte (10)', color: '#B45309' }, { value: 15, label: 'Grave (15)', color: '#B91C1C' }] });
      anxCards.push(renderUniformScaleCard({ title: 'GAD-7 — Ansiedad Generalizada', subtitle: 'Últimas 2 semanas', level: g.level, levelLabel: g.band, helpKey: 'gad7', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(g.cutoffText)}</span>` }));
    }

    // --- 6. Sueño ---
    const sueCards = [], sueLevels = [];
    if (pSc.isi) {
      const is = pSc.isi; sueLevels.push(is.level);
      const m = metricCol(0, 'Paciente', `${is.sum} / 28`, [`Categoría: <strong>${esc(is.band)}</strong>`]);
      const chart = C.svgHorizontalBars([{ label: 'Puntaje ISI', value: is.sum, valLabel: `${is.sum}/28`, color: is.sum >= 15 ? '#B91C1C' : (is.sum >= 8 ? '#B45309' : '#0F766E') }], 28, { cutoffs: [{ value: 8, label: 'Sub. (8)', color: '#B45309' }, { value: 15, label: 'Clín. (15)', color: '#B91C1C' }] });
      sueCards.push(renderUniformScaleCard({ title: 'ISI — Índice de Gravedad del Insomnio', subtitle: 'Últimas 2 semanas', level: is.level, levelLabel: is.band, helpKey: 'isi', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(is.cutoffText)}</span>` }));
    }

    // --- 7. Tamizajes diferenciales (MSI-BPD, PCL-5, AUDIT) ---
    const tamCards = [], tamLevels = [];
    if (pSc.msi_bpd) {
      const mb = pSc.msi_bpd; tamLevels.push(mb.level);
      const m = metricCol(0, 'Paciente', `${mb.yesCount} / 10 Sí`, [mb.item2Flag ? `<strong style="color:var(--alert-text);">Ítem 2 positivo: autolesiones o intento suicida.</strong>` : 'Ítem 2 (autolesiones/suicidio): No']);
      const chart = C.svgHorizontalBars([{ label: 'Puntaje MSI-BPD', value: mb.yesCount, valLabel: `${mb.yesCount}/10`, color: mb.yesCount >= 7 || mb.alertSafety ? '#B91C1C' : (mb.yesCount >= 5 ? '#B45309' : '#0F766E') }], 10, { cutoffs: [{ value: 7, label: 'Corte TLP (7)', color: '#B91C1C' }] });
      tamCards.push(renderUniformScaleCard({ title: 'MSI-BPD — Tamizaje McLean para TLP', subtitle: '10 ítems Sí/No · Criterios DSM-5', level: mb.level, levelLabel: mb.levelLabel, helpKey: 'msi_bpd', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(mb.cutoffText)}</span>` }));
    }
    if (pSc.pcl5) {
      const pc = pSc.pcl5; tamLevels.push(pc.level);
      const m = metricCol(0, 'Paciente', `${pc.sum} / 80`, [
        `Regla clusters DSM-5: <strong>${pc.meetsClusters ? 'Cumple (B, C, D y E)' : 'No cumple todos los clusters'}</strong>`,
        pc.clusters.map(c => `${c.key}: ${c.count}/${c.req} req. (${c.sum}/${c.max})`).join(' · ')
      ]);
      const chart = C.svgHorizontalBars([
        { label: 'Total PCL-5', value: pc.sum, valLabel: `${pc.sum}/80`, color: pc.sum >= 33 ? '#B91C1C' : (pc.sum >= 20 ? '#B45309' : '#0F766E') },
        ...pc.clusters.map(c => ({ label: c.label, value: Math.round((c.sum / c.max) * 80), valLabel: `${c.sum}/${c.max}`, color: c.count >= c.req ? '#1E3A5F' : '#64748B' }))
      ], 80, { cutoffs: [{ value: 33, label: 'Corte TEPT (33)', color: '#B91C1C' }] });
      tamCards.push(renderUniformScaleCard({ title: 'PCL-5 — Lista de Verificación de TEPT (DSM-5)', subtitle: 'Último mes · 20 ítems en 4 clusters', level: pc.level, levelLabel: pc.levelLabel, helpKey: 'pcl5', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(pc.cutoffText)}</span>` }));
    }
    if (pSc.audit) {
      const au = pSc.audit; tamLevels.push(au.level);
      const m = metricCol(0, 'Paciente', `${au.sum} / 40`, [`Subíndice breve AUDIT-C (ítems 1–3): <strong>${au.auditC}/12</strong>`]);
      const chart = C.svgHorizontalBars([{ label: 'Puntaje AUDIT', value: au.sum, valLabel: `${au.sum}/40`, color: au.sum >= 16 ? '#B91C1C' : (au.sum >= 8 ? '#B45309' : '#0F766E') }], 40, { cutoffs: [{ value: 8, label: 'Riesgo (8)', color: '#B45309' }, { value: 16, label: 'Perj. (16)', color: '#B91C1C' }, { value: 20, label: 'Dep. (20)', color: '#991B1B' }] });
      tamCards.push(renderUniformScaleCard({ title: 'AUDIT — Consumo de Alcohol (OMS)', subtitle: 'Último año · 10 ítems', level: au.level, levelLabel: au.levelLabel, helpKey: 'audit', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(au.cutoffText)}</span>` }));
    }

    const sections = [
      { id: 'tdah', title: 'TDAH y Desconexión Cognitiva', cards: tdahCards, level: worstLevel(tdahLevels), meta: `${tdahCards.length} bloque(s)${infList.length ? ' · incluye ' + infList.length + ' allegado(s)' : ''}` },
      { id: 'tea',  title: 'Espectro autista (TEA / CEA)', cards: teaCards, level: worstLevel(teaLevels), meta: `${teaCards.length} instrumento(s)` },
      { id: 'bip',  title: 'Trastorno bipolar', cards: bipCards, level: worstLevel(bipLevels), meta: `${bipCards.length} instrumento(s)` },
      { id: 'dep',  title: 'Depresión y riesgo', cards: depCards, level: worstLevel(depLevels), meta: `${depCards.length} instrumento(s)` },
      { id: 'anx',  title: 'Ansiedad', cards: anxCards, level: worstLevel(anxLevels), meta: `${anxCards.length} instrumento(s)` },
      { id: 'sue',  title: 'Sueño', cards: sueCards, level: worstLevel(sueLevels), meta: `${sueCards.length} instrumento(s)` },
      { id: 'tam',  title: 'Tamizajes diferenciales', cards: tamCards, level: worstLevel(tamLevels), meta: `${tamCards.length} instrumento(s)` }
    ].filter(s => s.cards.length > 0);

    return `
      ${safetyAlerts.length ? `
        <div class="alert-banner alert-danger">
          <strong>ALERTA DE RIESGO SUICIDA / AUTOLESIVO:</strong>
          <ul style="margin:6px 0 0;padding-left:18px;">${safetyAlerts.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
        </div>
      ` : ''}

      <div class="card" style="padding:12px 16px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${pacSubs.length ? `
              <label class="small muted" for="sel-sub-view"><strong>Toma paciente:</strong></label>
              <select id="sel-sub-view" class="select" style="width:auto;min-width:210px;">
                ${pacSubs.map(s => `<option value="${esc(s.token)}" ${selPac && s.token === selPac.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)} (${Object.keys(s.respuestas || {}).length} escalas)</option>`).join('')}
              </select>
            ` : '<span class="small muted">Sin toma de autorreporte (mostrando allegados/consulta)</span>'}
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm" id="btn-toggle-all-acc">Abrir / Cerrar todo</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-export-report">Exportar</button>
          </div>
        </div>
      </div>

      ${sections.map(sec => `
        <details class="disorder-accordion" ${sec.level === 'alerta' ? 'open' : ''}>
          <summary>
            <div class="disorder-sum-left">
              <div class="disorder-sum-title">${esc(sec.title)}</div>
              <div class="disorder-sum-meta">${esc(sec.meta)}</div>
            </div>
            <div class="disorder-sum-right">
              ${levelPill(sec.level, LEVEL_NAMES[sec.level])}
              <span class="disorder-chevron">▼</span>
            </div>
          </summary>
          <div class="disorder-body">
            ${sec.cards.join('')}
          </div>
        </details>
      `).join('')}
    `;
  }

  // ===========================================================================
  // PESTAÑA 2: RESPUESTAS Y COMENTARIOS (v1.3.0)
  // - Pregunta ancha a la izquierda + columnas compactas de puntaje (Paciente + Allegados)
  // - Comentarios apilados debajo de cada pregunta diferenciando el autor por vínculo y color
  // - Incluye TODAS las escalas del paciente y TODAS las escalas respondidas por allegados
  // ===========================================================================
  function renderScoreChip(scaleId, itemId, val) {
    if (val === undefined || val === null || val === '') return `<span class="score-chip sev-empty">—</span>`;
    const sev = window.AppScoring.getItemSeverity(scaleId, itemId, val);
    const disp = scaleId === 'bsds' ? (Number(val) === 1 ? 'Sí' : 'No') : String(val);
    return `<span class="score-chip ${sev ? 'sev-' + sev : ''}">${esc(disp)}</span>`;
  }

  function renderUnifiedResponseCard(title, participants, refCat) {
    const S = window.AppScoring;
    const items = [];
    if (refCat && refCat.definicion && refCat.definicion.blocks) {
      refCat.definicion.blocks.forEach(b => b.items.forEach(it => items.push(it)));
    } else if (participants.length) {
      Object.keys(participants[0].resp).filter(k => k.indexOf('i') === 0).forEach((k, i) => items.push({ id: k, num: i + 1, text: k }));
    }

    let warnCnt = 0, alertCnt = 0, commCnt = 0;
    const rowsData = items.map(it => {
      const scores = participants.map(pt => {
        const v = pt.resp[it.id], sev = S.getItemSeverity(pt.sid, it.id, v);
        if (sev === 'warn') warnCnt++;
        if (sev === 'alert') alertCnt++;
        return { pt, v, sev };
      });
      const comms = participants.map(pt => ({ pt, text: String(pt.comm[pt.sid + '.' + it.id] || '').trim() })).filter(c => c.text);
      commCnt += comms.length;
      return { it, scores, comms };
    });

    const extras = (refCat && refCat.definicion && refCat.definicion.extra_fields) || [];

    return `
      <details class="manual-card" style="margin-bottom:10px;">
        <summary>
          <div style="min-width:0;">
            <div>${esc(title)}</div>
            <div class="small muted" style="font-weight:400;margin-top:3px;">
              ${participants.map(pt => `<span class="p-tag-inline" style="${pStyleTag(pt.idx)}">${esc(pt.label)}</span>`).join(' ')}
            </div>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;">
            ${alertCnt ? `<span class="score-chip sev-alert" style="font-size:0.72rem;min-width:auto;padding:2px 7px;">${alertCnt} rojo</span>` : ''}
            ${warnCnt  ? `<span class="score-chip sev-warn" style="font-size:0.72rem;min-width:auto;padding:2px 7px;">${warnCnt} amar.</span>` : ''}
            ${commCnt  ? `<span class="badge badge-primary">${commCnt} coment.</span>` : ''}
          </div>
        </summary>
        <div style="padding:10px 12px 14px;border-top:1px solid var(--border);">
          <div class="table-wrap desktop-table-only">
            <table class="resp-table-unified">
              <thead>
                <tr>
                  <th class="resp-col-q">Pregunta y comentarios</th>
                  ${participants.map(pt => `<th class="resp-col-score"><span class="p-tag-inline" style="${pStyleTag(pt.idx)};margin:0;">${esc(pt.label)}</span></th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${rowsData.map(rd => `
                  <tr>
                    <td class="resp-col-q">
                      <div class="resp-q-main"><strong>${esc(rd.it.num)}.</strong> ${esc(rd.it.text)}</div>
                      ${rd.comms.length ? `
                        <div class="resp-q-comments">
                          ${rd.comms.map(c => `<div class="resp-comment-item" style="${pStyleBorder(c.pt.idx)}"><span class="p-tag-inline" style="${pStyleTag(c.pt.idx)}">${esc(c.pt.label)}</span>${esc(c.text)}</div>`).join('')}
                        </div>
                      ` : ''}
                    </td>
                    ${rd.scores.map(sc => `<td class="resp-col-score">${renderScoreChip(sc.pt.sid, rd.it.id, sc.v)}</td>`).join('')}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <div class="mobile-card-list">
            ${rowsData.map(rd => `
              <div class="m-row-card">
                <div class="resp-q-main"><strong>${esc(rd.it.num)}.</strong> ${esc(rd.it.text)}</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                  ${rd.scores.map(sc => `<span style="display:inline-flex;align-items:center;gap:4px;"><span class="p-tag-inline" style="${pStyleTag(sc.pt.idx)};margin:0;">${esc(sc.pt.label)}</span>${renderScoreChip(sc.pt.sid, rd.it.id, sc.v)}</span>`).join('')}
                </div>
                ${rd.comms.length ? `<div class="resp-q-comments">${rd.comms.map(c => `<div class="resp-comment-item" style="${pStyleBorder(c.pt.idx)}"><span class="p-tag-inline" style="${pStyleTag(c.pt.idx)}">${esc(c.pt.label)}</span>${esc(c.text)}</div>`).join('')}</div>` : ''}
              </div>
            `).join('')}
          </div>

          ${extras.length ? `
            <div class="card-subtle" style="margin-top:10px;margin-bottom:0;">
              ${participants.map(pt => `<div class="small" style="margin-bottom:4px;"><span class="p-tag-inline" style="${pStyleTag(pt.idx)}">${esc(pt.label)}</span> ${extras.map(ef => `<strong>${esc(ef.id)}:</strong> ${esc(S.formatAmbitos(pt.resp[ef.id]) || '—')}`).join(' · ')}</div>`).join('')}
            </div>
          ` : ''}
        </div>
      </details>`;
  }

  function renderTabRespuestas(p, pacSubs, infSubs) {
    const S = window.AppScoring;
    if (!pacSubs.length && !infSubs.length) return '<div class="card"><p class="muted">No hay respuestas enviadas todavía.</p></div>';

    const selPac = pacSubs.find(s => s.token === state.selectedPacSubToken) || pacSubs[0] || null;
    if (selPac) state.selectedPacSubToken = selPac.token;

    const catMap = {};
    (state.data.catalogo || []).forEach(c => { catMap[c.scale_id] = c; });

    const infList = infSubs.map((sub, idx) => ({
      idx: idx + 1, sub, label: (sub.vinculo && String(sub.vinculo).trim()) || `Allegado ${idx + 1}`
    }));

    const pairedDefs = [
      { pacId: 'baars_infancia', infId: 'baars_infancia_allegado', title: 'BAARS-IV Infancia (5 a 12 años)' },
      { pacId: 'baars_actual',   infId: 'baars_actual_allegado',   title: 'BAARS-IV Actual + SCT (últimos 6 meses)' },
      { pacId: 'bdefs_lf',       infId: 'bdefs_lf_allegado',       title: 'BDEFS-LF — Funciones Ejecutivas (89 ítems)' },
      { pacId: 'bfis_lf',        infId: 'bfis_lf_allegado',        title: 'BFIS-LF — Deterioro Funcional (15 áreas)' }
    ];

    const blocksHtml = [];
    const consumedPacIds = new Set();
    const consumedInfIds = new Set();

    // 1. Escalas con contraste Paciente + todos los allegados (Allegado 1, 2, 3...)
    pairedDefs.forEach(pd => {
      consumedPacIds.add(pd.pacId);
      consumedInfIds.add(pd.infId);
      const hasPac = !!(selPac && selPac.respuestas && selPac.respuestas[pd.pacId]);
      const matchingInf = infList.filter(x => x.sub.respuestas && x.sub.respuestas[pd.infId]);
      if (!hasPac && !matchingInf.length) return;
      const participants = [];
      if (hasPac) participants.push({ idx: 0, label: 'Paciente', sid: pd.pacId, resp: selPac.respuestas[pd.pacId], comm: selPac.comentarios || {} });
      matchingInf.forEach(x => participants.push({ idx: x.idx, label: x.label, sid: pd.infId, resp: x.sub.respuestas[pd.infId], comm: x.sub.comentarios || {} }));
      blocksHtml.push(renderUnifiedResponseCard(pd.title, participants, catMap[pd.pacId] || catMap[pd.infId]));
    });

    // 2. Cualquier otra escala respondida por Paciente y/o Allegados (cubre 100% del catálogo actual y futuro)
    const remainingIds = [];
    if (selPac && selPac.respuestas) {
      Object.keys(selPac.respuestas).forEach(sid => { if (!consumedPacIds.has(sid) && remainingIds.indexOf(sid) === -1) remainingIds.push(sid); });
    }
    infList.forEach(x => {
      Object.keys((x.sub && x.sub.respuestas) || {}).forEach(sid => { if (!consumedInfIds.has(sid) && remainingIds.indexOf(sid) === -1) remainingIds.push(sid); });
    });

    remainingIds.forEach(sid => {
      const participants = [];
      if (selPac && selPac.respuestas && selPac.respuestas[sid]) {
        participants.push({ idx: 0, label: 'Paciente', sid, resp: selPac.respuestas[sid], comm: selPac.comentarios || {} });
      }
      infList.forEach(x => {
        if (x.sub.respuestas && x.sub.respuestas[sid]) {
          participants.push({ idx: x.idx, label: x.label, sid, resp: x.sub.respuestas[sid], comm: x.sub.comentarios || {} });
        }
      });
      if (!participants.length) return;
      const c = catMap[sid];
      blocksHtml.push(renderUnifiedResponseCard(c ? c.titulo : sid, participants, c));
    });

    const genComms = [];
    if (selPac && selPac.comentarios && selPac.comentarios._general) genComms.push({ idx: 0, label: 'Paciente', text: selPac.comentarios._general });
    infList.forEach(x => { if (x.sub.comentarios && x.sub.comentarios._general) genComms.push({ idx: x.idx, label: x.label, text: x.sub.comentarios._general }); });

    return `
      ${pacSubs.length > 1 ? `
        <div class="card" style="padding:12px 16px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <label class="small muted"><strong>Toma del paciente:</strong></label>
            <select id="sel-sub-resp" class="select" style="width:auto;min-width:220px;">
              ${pacSubs.map(s => `<option value="${esc(s.token)}" ${selPac && s.token === selPac.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)}</option>`).join('')}
            </select>
          </div>
        </div>
      ` : ''}

      <div class="card-subtle" style="margin-bottom:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between;">
        <span class="small muted">Escalas colapsadas por defecto. Los comentarios aparecen debajo de cada pregunta identificados por vínculo.</span>
        <div style="display:flex;gap:6px;align-items:center;">
          <span class="score-chip sev-warn" style="font-size:0.72rem;min-width:auto;padding:2px 8px;">Amarillo: precaución</span>
          <span class="score-chip sev-alert" style="font-size:0.72rem;min-width:auto;padding:2px 8px;">Rojo: mayor gravedad</span>
        </div>
      </div>

      ${genComms.length ? `<div class="card">${genComms.map(g => `<div class="resp-comment-item" style="${pStyleBorder(g.idx)};margin-bottom:6px;"><span class="p-tag-inline" style="${pStyleTag(g.idx)}">${esc(g.label)} (general)</span>${esc(g.text)}</div>`).join('')}</div>` : ''}

      ${blocksHtml.join('')}
    `;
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
      { k: 'asrs_parta',     l: 'ASRS v1.1 — Parte A (zona somb.)', max: 6, unit: '/6', cut: { value: 4, label: 'Corte (4)' } },
      { k: 'bdefs_total',    l: 'BDEFS-LF — Puntaje Total', max: 356, unit: '', cut: { value: 222, label: 'Ref. (222)' } },
      { k: 'bfis_mean',      l: 'BFIS-LF — Deterioro medio', max: 9, unit: '', cut: { value: 5, label: 'Mod. (5)' } },
      { k: 'aci_core10',     l: 'ACI — Núcleo CDS (10 ítems)', max: 30, unit: '/30', cut: { value: 15, label: 'Mod. (15)' } },
      { k: 'gad7',           l: 'GAD-7 — Ansiedad', max: 21, unit: '/21', cut: { value: 10, label: 'Corte (10)' } },
      { k: 'isi',            l: 'ISI — Insomnio', max: 28, unit: '/28', cut: { value: 15, label: 'Clín. (15)' } },
      { k: 'phq9',           l: 'PHQ-9 — Depresión', max: 27, unit: '/27', cut: { value: 10, label: 'Corte (10)' } },
      { k: 'pcl5',           l: 'PCL-5 — TEPT (DSM-5)', max: 80, unit: '/80', cut: { value: 33, label: 'Corte (33)' } },
      { k: 'audit',          l: 'AUDIT — Consumo de alcohol', max: 40, unit: '/40', cut: { value: 8, label: 'Riesgo (8)' } },
      { k: 'msi_bpd',        l: 'MSI-BPD — Tamizaje TLP', max: 10, unit: '/10', cut: { value: 7, label: 'Corte (7)' } },
      { k: 'madrs',          l: 'MADRS — Depresión (consulta)', max: 60, unit: '/60', cut: { value: 20, label: 'Mod. (20)' } },
      { k: 'ymrs',           l: 'YMRS — Manía (consulta)', max: 60, unit: '/60', cut: { value: 13, label: 'Hipo. (13)' } },
      { k: 'cgi_s',          l: 'CGI-S — Gravedad Clínica Global', max: 7, unit: '', cut: null }
    ];
    const curM = metrics.find(m => m.k === state.longMetric) || metrics[0];
    const pts = S.buildLongitudinalSeries(subs, cgis, ents, curM.k);

    return `
      <div class="card">
        <div class="card-header">
          <div><h3 class="card-title">Evolución longitudinal</h3><p class="card-desc">Seguimiento cronológico con línea de corte.</p></div>
          <select id="sel-long-metric" class="select" style="width:auto;min-width:240px;">${metrics.map(m => `<option value="${m.k}" ${m.k === curM.k ? 'selected' : ''}>${esc(m.l)}</option>`).join('')}</select>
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
  // PESTAÑA 4: ESCALAS ASIGNADAS
  // ===========================================================================
  function renderTabAsignaciones(p, asigs, allSubs) {
    const S = window.AppScoring, catMap = {};
    (state.data.catalogo || []).forEach(c => { catMap[c.scale_id] = c; });
    if (!asigs.length) return '<div class="card"><p class="muted">Todavía no hay escalas asignadas. Tocá <strong>+ Asignar escalas</strong> arriba.</p></div>';

    const renderRowExtras = (a) => {
      if (a.rol !== 'Allegado') return '';
      const childSubs = allSubs.filter(r => r.token === a.token && r.fecha_envio);
      if (!childSubs.length) return `<div class="small muted" style="margin-top:4px;">Enlace compartido multi-allegado (0 respuestas recibidas${a.max_respuestas ? ' · cupo ' + a.max_respuestas : ''})</div>`;
      return `<div style="margin-top:6px;display:flex;gap:5px;flex-wrap:wrap;">${childSubs.map(r => `<span class="badge badge-ok">${esc(r.vinculo || 'Allegado')} · ${S.formatDateAR(r.fecha_envio)} <button type="button" data-del-resp="${esc(r.sub_token)}" style="border:none;background:none;color:inherit;cursor:pointer;font-weight:800;margin-left:3px;" title="Eliminar solo esta respuesta">×</button></span>`).join('')}</div>`;
    };

    const renderActions = (a) => {
      const link = getPatientLink(a.token);
      if (a.rol === 'Allegado') {
        return `
          ${!a.cerrada ? `<button type="button" class="btn btn-sm btn-primary" data-copy-inv="${esc(link)}" data-inv-rol="Allegado">Copiar invitación</button>` : ''}
          <button type="button" class="btn btn-sm" data-toggle-closed="${esc(a.token)}" data-next-closed="${a.cerrada ? '0' : '1'}">${a.cerrada ? 'Reabrir enlace' : 'Cerrar enlace'}</button>
          <button type="button" class="btn btn-sm btn-danger" data-del-asig="${esc(a.token)}">Eliminar</button>`;
      }
      return `
        ${a.estado !== 'Enviado' ? `<button type="button" class="btn btn-sm btn-primary" data-copy-inv="${esc(link)}" data-inv-rol="Paciente">Copiar invitación</button>` : ''}
        ${a.estado === 'Enviado' ? `<button type="button" class="btn btn-sm" data-view-sub="${esc(a.token)}">Ver resultados</button>` : ''}
        ${a.estado === 'Enviado' ? `<button type="button" class="btn btn-sm" data-reopen-asig="${esc(a.token)}">Reabrir</button>` : ''}
        <button type="button" class="btn btn-sm btn-danger" data-del-asig="${esc(a.token)}">Eliminar</button>`;
    };

    const statusBadge = (a) => a.rol === 'Allegado'
      ? (a.cerrada ? '<span class="badge">Cerrada</span>' : `<span class="badge badge-ok">${esc(a.estado || 'Activa')}</span>`)
      : `<span class="badge ${a.estado === 'Enviado' ? 'badge-ok' : 'badge-warn'}">${esc(a.estado)}</span>`;

    return `
      <div class="card desktop-table-only">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Fecha</th><th>Destinatario</th><th>Escalas incluidas</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              ${asigs.map(a => {
                const names = (a.escalas || []).map(sid => (catMap[sid] && catMap[sid].titulo_corto) || sid).join(', ');
                return `<tr><td>${S.formatDateAR(a.creado_en)}</td><td><strong>${a.rol === 'Allegado' ? 'Allegados (enlace compartido)' : 'Paciente'}</strong></td><td>${esc(names)}${a.notas_asignacion ? `<div class="small muted">${esc(a.notas_asignacion)}</div>` : ''}${renderRowExtras(a)}</td><td>${statusBadge(a)}</td><td><div style="display:flex;gap:6px;flex-wrap:wrap;">${renderActions(a)}</div></td></tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="mobile-card-list">
        ${asigs.map(a => {
          const names = (a.escalas || []).map(sid => (catMap[sid] && catMap[sid].titulo_corto) || sid).join(', ');
          return `<div class="m-row-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><strong>${a.rol === 'Allegado' ? 'Allegados (compartido)' : 'Paciente'} · ${S.formatDateAR(a.creado_en)}</strong>${statusBadge(a)}</div><div class="small">${esc(names)}</div>${a.notas_asignacion ? `<div class="small muted">${esc(a.notas_asignacion)}</div>` : ''}${renderRowExtras(a)}<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">${renderActions(a)}</div></div>`;
        }).join('')}
      </div>`;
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
        <div class="field"><label>Identidad de género / Pronombres (opcional)</label><input type="text" id="mp-identidad" class="input" value="${esc(existing ? (existing.identidad_genero || '') : '')}" placeholder="Ej.: Mujer, Varón, No binarie..."></div>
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
        await window.AppAPI.clinicianUpsertPatient({ paciente_id: code, fecha_nacimiento: dobIso, anio_nacimiento: Number(dobIso.slice(0, 4)), sexo: baremo, baremo_bdefs: baremo, identidad_genero: modal.querySelector('#mp-identidad').value.trim(), notas_clinicas: modal.querySelector('#mp-notes').value.trim(), activo: true });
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
    modal.querySelector('#inv-copy').addEventListener('click', () => { navigator.clipboard.writeText(modal.querySelector('#inv-msg-box').value).then(() => { showToast('Invitación copiada.'); close(); }); });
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
          ${rol === 'Allegado' ? `<div class="alert-banner alert-info" style="font-size:0.82rem;margin-top:0;">No hace falta indicar el vínculo: cada allegado que abra el enlace completará su relación y etapa de conocimiento (ocultando automáticamente Infancia si solo lo conoce en la adultez).</div>` : ''}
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
          modal.remove(); state.activeTab = 'asignaciones'; await loadBootstrap();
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
      state.mobileDetailOpen = true;
      renderApp();
      window.scrollTo({ top: 0 });
    }));

    const mBack = document.getElementById('btn-mobile-back');
    if (mBack) mBack.addEventListener('click', () => { state.mobileDetailOpen = false; renderApp(); window.scrollTo({ top: 0 }); });

    document.querySelectorAll('[data-tab]').forEach(btn => btn.addEventListener('click', () => { state.activeTab = btn.getAttribute('data-tab'); renderApp(); }));

    const p = (state.data.pacientes || []).find(x => x.paciente_id === state.selectedPatientId);
    if (!p) return;

    const btnEdit = document.getElementById('btn-edit-patient'); if (btnEdit) btnEdit.addEventListener('click', () => openPatientModal(p));
    const btnAsig = document.getElementById('btn-assign-scales'); if (btnAsig) btnAsig.addEventListener('click', () => openAssignModal(p));
    const btnEval = document.getElementById('btn-eval-consult'); if (btnEval) btnEval.addEventListener('click', () => openConsultPickerModal(p));

    const selSubView = document.getElementById('sel-sub-view'); if (selSubView) selSubView.addEventListener('change', e => { state.selectedPacSubToken = e.target.value; renderApp(); });
    const selSubResp = document.getElementById('sel-sub-resp'); if (selSubResp) selSubResp.addEventListener('change', e => { state.selectedPacSubToken = e.target.value; renderApp(); });
    const selLong = document.getElementById('sel-long-metric'); if (selLong) selLong.addEventListener('change', e => { state.longMetric = e.target.value; renderApp(); });

    const btnToggleAcc = document.getElementById('btn-toggle-all-acc');
    if (btnToggleAcc) btnToggleAcc.addEventListener('click', () => {
      const accs = Array.from(document.querySelectorAll('.disorder-accordion'));
      const anyClosed = accs.some(a => !a.open);
      accs.forEach(a => { a.open = anyClosed; });
    });

    const btnExport = document.getElementById('btn-export-report');
    if (btnExport) btnExport.addEventListener('click', () => {
      const allSubs = (state.data.respuestas || []).filter(r => r.paciente_id === p.paciente_id && r.fecha_envio).sort((a, b) => String(b.fecha_envio).localeCompare(String(a.fecha_envio)));
      const pacSubs = allSubs.filter(s => s.rol === 'Paciente'), infSubs = allSubs.filter(s => s.rol === 'Allegado');
      const sel = pacSubs.find(s => s.token === state.selectedPacSubToken) || pacSubs[0] || null;
      const idxCur = sel ? pacSubs.findIndex(s => s.token === sel.token) : -1;
      const prevSub = idxCur >= 0 && pacSubs[idxCur + 1] ? pacSubs[idxCur + 1] : null;
      const cgis = (state.data.evaluaciones_clinicas || []).filter(e => e.paciente_id === p.paciente_id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
      const ents = (state.data.entrevistas_clinicas || []).filter(e => e.paciente_id === p.paciente_id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
      window.AppReports.openExportModal({ patient: p, submission: sel, prevSubmission: prevSub, informantSubmissions: infSubs, cgis, interviews: ents, displayName: displayPatientName(p.paciente_id), vaultUnlocked: state.vaultUnlocked }, showToast);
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
      navigator.clipboard.writeText(window.AppAPI.formatInvitation(btn.getAttribute('data-inv-rol'), btn.getAttribute('data-copy-inv'))).then(() => showToast('Invitación copiada.'));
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
    if (window.AppAPI.isDemoMode() || window.AppAPI.hasStoredAuth()) {
      await loadBootstrap();
    } else {
      renderAuthScreen('');
    }
  }

  return { init };
})();
