/**
 * Escalas Clínicas — Panel Profesional Núcleo (v1.1.0)
 * Coordina:
 * - Navegación fija en 3 secciones: Pacientes · Escalas (Manual) · Configuración
 * - Ficha clínica con Fecha de nacimiento obligatoria (calendario por décadas/años/meses/días)
 *   y Baremo de referencia (BDEFS: Combinado / Femenino / Masculino)
 * - 5 pestañas sin scroll horizontal en PC:
 *   Resultados y gráficos · Respuestas y comentarios · Contraste con allegados ·
 *   Evolución longitudinal · Escalas asignadas
 * - Puntos de corte explícitos + ayuda contextual (?) + integración DIVA-5 + Exportación doble
 */
window.ClinicianUI = (function () {
  'use strict';

  const DISORDER_ORDER = [
    'Ansiedad',
    'Depresión',
    'Sueño',
    'TDAH y Desconexión Cognitiva',
    'Trastorno bipolar'
  ];

  const MONTHS_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const MONTHS_FULL_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  const state = {
    authenticated: false,
    data: null,
    activeNav: 'pacientes', // 'pacientes' | 'escalas' | 'config'
    selectedPatientId: '',
    activeTab: 'resumen',   // 'resumen' | 'respuestas' | 'allegado' | 'longitudinal' | 'asignaciones'
    selectedSubToken: '',
    comparePacToken: '',
    compareInfToken: '',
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
    const box = document.getElementById('toast-container');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${esc(msg)}</span>`;
    box.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 3400);
  }

  function displayPatientName(pid) {
    if (state.vaultUnlocked && state.vaultNames[pid] && String(state.vaultNames[pid]).trim()) {
      return String(state.vaultNames[pid]).trim();
    }
    return pid;
  }

  function hasVisibleRealName(pid) {
    return state.vaultUnlocked && !!(state.vaultNames[pid] && String(state.vaultNames[pid]).trim());
  }

  function getPatientLink(token) {
    const base = window.location.origin + window.location.pathname;
    return base + '?t=' + encodeURIComponent(token);
  }

  function helpBtn(key) {
    return `<button type="button" class="help-btn" data-help-key="${esc(key)}" title="Ver puntos de corte y ficha técnica" aria-label="Ver puntos de corte">?</button>`;
  }

  function levelPill(level, label) {
    const cls = level ? 'level-' + level : 'level-esperable';
    return `<span class="level-pill ${cls}">${esc(label || '')}</span>`;
  }

  function hasSafetyAlert(pid) {
    const subs = (state.data && state.data.respuestas || []).filter(r => r.paciente_id === pid && r.fecha_envio);
    return subs.some(s => {
      const sc = window.AppScoring.scoreSubmission(s);
      return sc.phq9 && sc.phq9.alertSafety;
    });
  }

  // ===========================================================================
  // AUTENTICACIÓN GOOGLE SIGN-IN / ARRANQUE
  // ===========================================================================
  function renderAuthScreen(errMsg) {
    const app = document.getElementById('app');
    const cfg = window.APP_CONFIG;
    app.innerHTML = `
      <header class="topbar">
        <div class="topbar-inner">
          <div>
            <h1 class="brand-title">${esc(cfg.APP_HEADER_TITLE)}</h1>
            <p class="brand-sub">Acceso exclusivo para el profesional</p>
          </div>
        </div>
      </header>
      <main class="container">
        <div class="card auth-box">
          <h2 class="card-title">Ingresá con tu cuenta de Google</h2>
          <p class="card-desc" style="margin-bottom:18px;">
            El panel profesional está protegido mediante verificación de cuenta autorizada.
          </p>
          ${errMsg ? `<div class="alert-banner alert-danger" style="text-align:left;">${esc(errMsg)}</div>` : ''}
          <div id="gsi-button-slot" style="display:flex;justify-content:center;margin:16px 0;"></div>
          <p class="small muted">Los pacientes ingresan únicamente mediante su enlace individual y no acceden a esta pantalla.</p>
        </div>
      </main>
    `;

    const initGsi = () => {
      if (!window.google || !window.google.accounts || !window.google.accounts.id) {
        setTimeout(initGsi, 250);
        return;
      }
      window.google.accounts.id.initialize({
        client_id: cfg.GOOGLE_CLIENT_ID,
        callback: async (response) => {
          window.AppAPI.setIdToken(response.credential);
          await loadBootstrap();
        }
      });
      const slot = document.getElementById('gsi-button-slot');
      if (slot) window.google.accounts.id.renderButton(slot, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular' });
    };
    initGsi();
  }

  async function loadBootstrap() {
    const app = document.getElementById('app');
    app.innerHTML = '<div class="boot-screen"><div class="spinner"></div><p>Cargando panel clínico...</p></div>';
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
        window.AppAPI.setIdToken('');
        renderAuthScreen(err.message);
      } else {
        renderAuthScreen('No se pudo conectar con el servidor: ' + err.message);
      }
    }
  }

  // ===========================================================================
  // ENCABEZADO GLOBAL Y ROUTER DE 3 SECCIONES
  // ===========================================================================
  function renderTopbar() {
    const cfg = window.APP_CONFIG;
    const isDemo = window.AppAPI.isDemoMode();
    return `
      <header class="topbar">
        <div class="topbar-inner">
          <div>
            <h1 class="brand-title">${esc(cfg.APP_SHORT_NAME)} ${isDemo ? '<span class="badge badge-warn" style="margin-left:6px;">Demo local</span>' : ''}</h1>
            <p class="brand-sub">${esc(cfg.CLINICIAN_NAME)} · v${esc(cfg.APP_VERSION)}</p>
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
      </header>
    `;
  }

  function renderApp() {
    window.SettingsUI.applyTheme(window.AppAPI.getPrefs().theme);
    const app = document.getElementById('app');

    let contentHtml = '';
    if (state.activeNav === 'pacientes') contentHtml = renderPatientsWorkspace();
    if (state.activeNav === 'escalas')   contentHtml = window.ManualUI.renderPage();
    if (state.activeNav === 'config')    contentHtml = window.SettingsUI.renderPage(state);

    app.innerHTML = renderTopbar() + contentHtml;
    bindGlobalEvents();

    if (state.activeNav === 'pacientes') bindWorkspaceEvents();
    if (state.activeNav === 'escalas')   window.ManualUI.bindEvents();
    if (state.activeNav === 'config')    window.SettingsUI.bindEvents(state, { showToast, rerender: renderApp });
  }

  function bindGlobalEvents() {
    document.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeNav = btn.getAttribute('data-nav');
        renderApp();
      });
    });
    const refBtn = document.getElementById('btn-refresh');
    if (refBtn) refBtn.addEventListener('click', () => loadBootstrap());
    const outBtn = document.getElementById('btn-logout');
    if (outBtn) outBtn.addEventListener('click', () => {
      window.AppAPI.setIdToken('');
      state.vaultUnlocked = false; state.vaultNames = {}; state.vaultPassphrase = '';
      renderAuthScreen('Sesión cerrada.');
    });
    // Botones de ayuda contextual (?) en cualquier vista
    document.querySelectorAll('[data-help-key]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        window.ManualUI.showHelpModal(btn.getAttribute('data-help-key'));
      });
    });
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
              ${pacientes.length === 0 ? '<p class="small muted" style="padding:10px 4px;">No hay pacientes registrados todavía.</p>' : pacientes.map(p => {
                const pid = p.paciente_id;
                const dn = displayPatientName(pid);
                const subCount = (state.data.respuestas || []).filter(r => r.paciente_id === pid && r.fecha_envio).length;
                const entCount = (state.data.entrevistas_clinicas || []).filter(e => e.paciente_id === pid).length;
                const alert = hasSafetyAlert(pid);
                return `
                  <button type="button" class="patient-item ${pid === state.selectedPatientId ? 'active' : ''}" data-select-patient="${esc(pid)}">
                    <span class="patient-item-name">${esc(dn)}</span>
                    <span class="patient-item-meta">
                      ${hasVisibleRealName(pid) ? `<span>${esc(pid)}</span>` : ''}
                      <span>${subCount} escala(s)</span>
                      ${entCount ? `<span>· ${entCount} DIVA-5</span>` : ''}
                      ${alert ? '<span class="badge badge-alert" style="padding:1px 6px;">Alerta Ítem 9</span>' : ''}
                    </span>
                  </button>
                `;
              }).join('')}
            </div>
          </aside>

          <section>
            ${current ? renderPatientDetail(current) : `
              <div class="card" style="text-align:center;padding:42px 20px;">
                <h2 class="card-title">Seleccioná un paciente o creá uno nuevo</h2>
                <p class="card-desc">Desde la ficha vas a poder asignar escalas, realizar entrevistas DIVA-5 en consulta y exportar informes.</p>
                <button type="button" class="btn btn-primary" id="btn-empty-new" style="margin-top:14px;">+ Nuevo paciente</button>
              </div>
            `}
          </section>
        </div>
      </main>
    `;
  }

  function renderPatientDetail(p) {
    const S = window.AppScoring;
    const pid = p.paciente_id;
    const dispName = displayPatientName(pid);
    const showCodeBadge = hasVisibleRealName(pid);
    const age = S.calcExactAge(p.fecha_nacimiento, p.anio_nacimiento);
    const baremo = p.baremo_bdefs || p.sexo || 'Combinado';

    const asigs = (state.data.asignaciones || []).filter(a => a.paciente_id === pid).sort((a, b) => String(b.creado_en).localeCompare(String(a.creado_en)));
    const subs  = (state.data.respuestas || []).filter(r => r.paciente_id === pid && r.fecha_envio).sort((a, b) => String(b.fecha_envio).localeCompare(String(a.fecha_envio)));
    const cgis  = (state.data.evaluaciones_clinicas || []).filter(e => e.paciente_id === pid).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    const ents  = (state.data.entrevistas_clinicas || []).filter(e => e.paciente_id === pid).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));

    let tabContent = '';
    if (state.activeTab === 'resumen')      tabContent = renderTabResumen(p, subs, ents, cgis);
    if (state.activeTab === 'respuestas')   tabContent = renderTabRespuestas(p, subs);
    if (state.activeTab === 'allegado')     tabContent = renderTabAllegado(p, subs);
    if (state.activeTab === 'longitudinal') tabContent = renderTabLongitudinal(p, subs, cgis);
    if (state.activeTab === 'asignaciones') tabContent = renderTabAsignaciones(p, asigs);

    return `
      <div class="card" style="margin-bottom:14px;">
        <div class="card-header" style="margin-bottom:6px;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 class="card-title" style="font-size:1.22rem;">${esc(dispName)}</h2>
              ${showCodeBadge ? `<span class="badge badge-primary">${esc(pid)}</span>` : ''}
              ${age !== null ? `<span class="badge">${age} años</span>` : ''}
              <span class="badge">Baremo: ${esc(baremo)}</span>
              ${p.identidad_genero ? `<span class="badge">${esc(p.identidad_genero)}</span>` : ''}
            </div>
            ${p.notas_clinicas ? `<p class="card-desc">${esc(p.notas_clinicas)}</p>` : ''}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-primary" id="btn-assign-scales">+ Asignar escalas</button>
            <button type="button" class="btn btn-sm btn-accent" id="btn-eval-consult">+ Evaluar en consulta</button>
            <button type="button" class="btn btn-sm" id="btn-edit-patient">Editar</button>
          </div>
        </div>
      </div>

      <div class="tabs-bar" role="tablist">
        <button type="button" class="tab-btn ${state.activeTab === 'resumen' ? 'active' : ''}" data-tab="resumen">Resultados y gráficos</button>
        <button type="button" class="tab-btn ${state.activeTab === 'respuestas' ? 'active' : ''}" data-tab="respuestas">Respuestas y comentarios (${subs.length})</button>
        <button type="button" class="tab-btn ${state.activeTab === 'allegado' ? 'active' : ''}" data-tab="allegado">Contraste con allegados</button>
        <button type="button" class="tab-btn ${state.activeTab === 'longitudinal' ? 'active' : ''}" data-tab="longitudinal">Evolución longitudinal</button>
        <button type="button" class="tab-btn ${state.activeTab === 'asignaciones' ? 'active' : ''}" data-tab="asignaciones">Escalas asignadas (${asigs.length})</button>
      </div>

      ${tabContent}
    `;
  }

  // ===========================================================================
  // PESTAÑA 1: RESULTADOS Y GRÁFICOS (con cortes, ?, verticales y DIVA-5)
  // ===========================================================================
  function renderDivaCards(ents) {
    const S = window.AppScoring;
    if (!ents.length) return '';
    return `
      <div class="card" style="border-left:4px solid var(--accent);">
        <div class="card-header" style="margin-bottom:8px;">
          <div>
            <h3 class="card-title">Entrevistas heteroadministradas en consulta (DIVA-5) ${helpBtn('diva5')}</h3>
            <p class="card-desc">Evaluaciones clínicas completadas en consulta integradas a la ficha e Historia Clínica.</p>
          </div>
        </div>
        ${ents.map(ev => {
          const r = ev.resumen || S.scoreDiva5(ev.datos || {});
          return `
            <div class="card-subtle" style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:4px;">
                  <strong>DIVA-5 · ${S.formatDateAR(ev.fecha)}</strong>
                  <span class="badge ${ev.estado === 'Finalizada' ? 'badge-ok' : 'badge-warn'}">${esc(ev.estado)}</span>
                  <span class="badge badge-primary">Adultez A: ${r.adulto_a}/9 · H/I: ${r.adulto_hi}/9</span>
                  <span class="badge">Infancia A: ${r.infancia_a}/9 · H/I: ${r.infancia_hi}/9</span>
                </div>
                <div class="small">
                  <strong>Conclusión:</strong> ${esc(r.diagnostico_label || 'En curso')}${r.gravedad ? ` · Gravedad: ${esc(r.gravedad)}` : ''}${r.remision_parcial ? ' · En remisión parcial' : ''}
                </div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-sm" data-open-interview="${esc(ev.entrevista_id)}">Abrir / Editar</button>
                <button type="button" class="btn btn-sm btn-danger" data-del-interview="${esc(ev.entrevista_id)}">Eliminar</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderTabResumen(p, subs, ents) {
    const S = window.AppScoring;
    const C = window.AppCharts;
    if (!subs.length) {
      return `
        ${renderDivaCards(ents)}
        <div class="card" style="text-align:center;padding:30px;">
          <p class="muted">Todavía no hay escalas autoadministradas enviadas para este paciente.</p>
          <p class="small muted">Usá <strong>+ Asignar escalas</strong> para generar una invitación o <strong>+ Evaluar en consulta</strong> para administrar la DIVA-5.</p>
        </div>
      `;
    }

    const sel = subs.find(s => s.token === state.selectedSubToken) || subs[0];
    state.selectedSubToken = sel.token;
    const sc = S.scoreSubmission(sel);

    const bi = sc.baars_infancia || sc.baars_infancia_allegado;
    const ba = sc.baars_actual || sc.baars_actual_allegado;
    const bd = sc.bdefs_lf || sc.bdefs_lf_allegado;
    const bf = sc.bfis_lf || sc.bfis_lf_allegado;

    const kpis = [];
    if (ba) {
      kpis.push({
        label: 'BAARS Actual — Inatención', help: 'baars_actual',
        val: `${ba.inat.count3}/9`, level: ba.inat.count3 >= 5 ? 'significativo' : (ba.inat.count3 >= 3 ? 'subumbral' : 'esperable'),
        levelLbl: ba.inat.count3 >= 5 ? 'Sobre corte (≥5)' : 'Bajo corte (<5)',
        sub: `Bruto ${ba.inat.sum}/36 · Corte DSM-5-TR ≥5${ba.inat.missing ? ` · ${ba.inat.missing} sin dato` : ''}`
      });
      kpis.push({
        label: 'BAARS Actual — H/I', help: 'baars_actual',
        val: `${ba.hi.count3}/9`, level: ba.hi.count3 >= 5 ? 'significativo' : (ba.hi.count3 >= 3 ? 'subumbral' : 'esperable'),
        levelLbl: ba.hi.count3 >= 5 ? 'Sobre corte (≥5)' : 'Bajo corte (<5)',
        sub: `Hip ${ba.hip.count3}/5 · Imp ${ba.imp.count3}/4 · Corte ≥5${ba.hi.missing ? ` · ${ba.hi.missing} sin dato` : ''}`
      });
    }
    if (bd) {
      kpis.push({
        label: 'BDEFS-LF Total', help: 'bdefs_lf',
        val: `${bd.total.sum}`, level: bd.level, levelLbl: bd.levelLabel,
        sub: `Media ${S.formatNum(bd.total.mean, 2)}/4 · ≥3 en ${bd.total.count3}/89${bd.missingTotal ? ` · ${bd.missingTotal} sin dato` : ''}`
      });
    }
    if (bf) {
      kpis.push({
        label: 'BFIS-LF Deterioro', help: 'bfis_lf',
        val: `${S.formatNum(bf.mean, 2)}/9`, level: bf.level, levelLbl: bf.levelLabel,
        sub: `${bf.relCount} áreas ≥5 · ${bf.severeCount} áreas ≥7 (NO=${bf.noCount})`
      });
    }
    if (sc.aci_cds) {
      kpis.push({
        label: 'ACI — Núcleo CDS (10)', help: 'aci_cds',
        val: `${sc.aci_cds.core10.sum}/30`, level: sc.aci_cds.level, levelLbl: sc.aci_cds.levelLabel,
        sub: `Media ${S.formatNum(sc.aci_cds.core10.mean, 2)} · Corte ≥15 mod. / ≥20 elev.`
      });
    }
    if (sc.gad7) kpis.push({ label: 'GAD-7 (Ansiedad)', help: 'gad7', val: `${sc.gad7.sum}/21`, level: sc.gad7.level, levelLbl: sc.gad7.band, sub: 'Corte tamizaje ≥10 · ≥15 severa' });
    if (sc.isi)  kpis.push({ label: 'ISI (Insomnio)', help: 'isi', val: `${sc.isi.sum}/28`, level: sc.isi.level, levelLbl: sc.isi.band, sub: '≥8 subumbral · ≥15 clínico · ≥22 grave' });
    if (sc.mdq)  kpis.push({ label: 'MDQ (Trast. bipolar)', help: 'mdq', val: `${sc.mdq.yesCount}/13`, level: sc.mdq.level, levelLbl: sc.mdq.resultado, sub: `P2: ${sc.mdq.p2 || '—'} · P3: ${sc.mdq.p3 || '—'}` });
    if (sc.phq9) kpis.push({ label: 'PHQ-9 (Depresión)', help: 'phq9', val: `${sc.phq9.sum}/27`, level: sc.phq9.level, levelLbl: sc.phq9.levelLabel, sub: `Corte ≥10 · Ítem 9 = ${sc.phq9.item9}/3` });

    // Gráfico 1: BAARS-IV Vertical (Infancia vs Actual) con líneas de corte
    let baarsChart = '';
    if (bi || ba) {
      const items = [
        { label: 'Inatención\n(sínt. ≥3)', v1: bi ? bi.inat.count3 : 0, v2: ba ? ba.inat.count3 : 0 },
        { label: 'Hiperact./Imp.\n(sínt. ≥3)', v1: bi ? bi.hi.count3 : 0, v2: ba ? ba.hi.count3 : 0 },
        { label: 'SCT / CDS\n(actual)', v1: 0, v2: ba ? ba.sct.count3 : 0 }
      ];
      baarsChart = `
        <div class="chart-box">
          <div class="chart-head-row">
            <div>
              <h3 class="chart-title">BAARS-IV — Infancia vs. Actualidad</h3>
              <p class="chart-sub">Síntomas frecuentes (ítems en 3 o 4). Corte DSM-5-TR adulto: ≥5 · Infancia: ≥6.</p>
            </div>
            ${helpBtn('baars_actual')}
          </div>
          ${C.svgVerticalBars(items, {
            maxVal: 9, seriesLabels: ['Infancia (5–12 a)', 'Actualidad (6 m)'], colors: ['#64748B', '#1E3A5F'],
            cutoffs: [{ value: 5, label: 'Corte adulto (5)', color: '#B45309' }, { value: 6, label: 'Infancia (6)', color: '#64748B' }]
          })}
          <p class="small muted" style="margin:8px 0 0;">
            ${ba && ba.edad_inicio ? `<strong>Edad de inicio referida:</strong> ${esc(ba.edad_inicio)} · ` : ''}
            ${bi && bi.ambitos ? `<strong>Ámbitos infancia:</strong> ${esc(bi.ambitos)} · ` : ''}
            ${ba && ba.ambitos ? `<strong>Ámbitos actuales:</strong> ${esc(ba.ambitos)}` : ''}
          </p>
        </div>
      `;
    }

    // Gráfico 2: BDEFS-LF Radar
    let bdefsChart = '';
    if (bd) {
      bdefsChart = `
        <div class="chart-box">
          <div class="chart-head-row">
            <div>
              <h3 class="chart-title">BDEFS-LF — Perfil de Funciones Ejecutivas</h3>
              <p class="chart-sub">Intensidad normalizada (0–100%). Anillo punteado: media 2,5/4 (50%).</p>
            </div>
            ${helpBtn('bdefs_lf')}
          </div>
          ${C.svgRadar(bd.dimensions)}
          <div class="table-wrap" style="margin-top:8px;">
            <table class="data-table">
              <thead><tr><th>Dimensión</th><th>Bruto</th><th>Media</th><th>Ítems ≥3</th></tr></thead>
              <tbody>
                ${bd.dimensions.map(d => `
                  <tr>
                    <td>${esc(d.label)}${d.missing ? ` <span class="badge badge-warn">${d.missing} s/d</span>` : ''}</td>
                    <td>${d.sum}/${d.max}${d.proratedSum ? ` <span class="small muted">(prorr. ${d.proratedSum})</span>` : ''}</td>
                    <td><strong>${S.formatNum(d.mean, 2)}</strong></td>
                    <td>${d.count3}/${d.totalItems}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    // Gráfico 3: Perfil Cognitivo TDAH vs CDS (Vertical)
    let cogChart = '';
    if (ba || sc.aci_cds) {
      const items = [];
      if (ba) {
        items.push({ label: 'BAARS TDAH\n(18 ítems)', v1: Math.round(ba.tdahTotal.pct * 100), valLabel1: Math.round(ba.tdahTotal.pct * 100) + '%', color: '#1E3A5F' });
        items.push({ label: 'BAARS SCT\n(9 ítems)', v1: Math.round(ba.sctPct * 100), valLabel1: Math.round(ba.sctPct * 100) + '%', color: '#0F766E' });
      }
      if (sc.aci_cds) {
        items.push({ label: 'ACI Total\n(16 ítems)', v1: Math.round(sc.aci_cds.total.pct * 100), valLabel1: Math.round(sc.aci_cds.total.pct * 100) + '%', color: '#475569' });
        items.push({ label: 'ACI Núcleo\n(10 ítems)', v1: Math.round(sc.aci_cds.core10.pct * 100), valLabel1: Math.round(sc.aci_cds.core10.pct * 100) + '%', color: '#B45309' });
      }
      cogChart = `
        <div class="chart-box">
          <div class="chart-head-row">
            <div>
              <h3 class="chart-title">Perfil Cognitivo — TDAH vs. Desconexión Cognitiva (CDS)</h3>
              <p class="chart-sub">Intensidad relativa (0–100%). Línea punteada: referencia 50%.</p>
            </div>
            ${helpBtn('perfil_cognitivo')}
          </div>
          ${C.svgVerticalBars(items, {
            maxVal: 100, yUnit: '%',
            cutoffs: [{ value: 50, label: 'Ref. moderada-alta (50%)', color: '#B45309' }]
          })}
        </div>
      `;
    }

    // Gráfico 4: Tamizaje de Comorbilidades (Vertical) + Ficha MDQ
    let comorbChart = '';
    if (sc.gad7 || sc.isi || sc.phq9 || sc.mdq) {
      const cItems = [];
      if (sc.gad7) cItems.push({ label: 'GAD-7\n(Ansiedad)', v1: Math.round((sc.gad7.sum / 21) * 100), valLabel1: `${sc.gad7.sum}/21`, color: sc.gad7.sum >= 10 ? '#B91C1C' : (sc.gad7.sum >= 5 ? '#B45309' : '#0F766E') });
      if (sc.isi)  cItems.push({ label: 'ISI\n(Insomnio)', v1: Math.round((sc.isi.sum / 28) * 100), valLabel1: `${sc.isi.sum}/28`, color: sc.isi.sum >= 15 ? '#B91C1C' : (sc.isi.sum >= 8 ? '#B45309' : '#0F766E') });
      if (sc.phq9) cItems.push({ label: 'PHQ-9\n(Depresión)', v1: Math.round((sc.phq9.sum / 27) * 100), valLabel1: `${sc.phq9.sum}/27`, color: sc.phq9.sum >= 10 || sc.phq9.alertSafety ? '#B91C1C' : (sc.phq9.sum >= 5 ? '#B45309' : '#0F766E') });

      comorbChart = `
        <div class="chart-box">
          <div class="chart-head-row">
            <div>
              <h3 class="chart-title">Tamizaje de Comorbilidades</h3>
              <p class="chart-sub">Escalas normalizadas (0–100%) con puntaje bruto arriba. Cortes: GAD ≥10, ISI ≥15, PHQ ≥10.</p>
            </div>
            ${helpBtn('comorbilidades')}
          </div>
          ${cItems.length ? C.svgVerticalBars(cItems, {
            maxVal: 100, yUnit: '%',
            cutoffs: [{ value: 48, label: 'Ref. corte clínico (~50%)', color: '#B45309' }]
          }) : ''}
          ${sc.mdq ? `
            <div class="card-subtle" style="margin-top:10px;margin-bottom:0;">
              <div class="kpi-top-row">
                <strong>MDQ — Trastorno bipolar: ${levelPill(sc.mdq.level, sc.mdq.resultado)}</strong>
                ${helpBtn('mdq')}
              </div>
              <p class="small muted" style="margin:6px 0 0;">
                Síntomas P1: <strong>${sc.mdq.yesCount}/13</strong> (corte ≥7) · P2 concurrencia: <strong>${esc(sc.mdq.p2 || '—')}</strong> · P3 impacto: <strong>${esc(sc.mdq.p3 || '—')}</strong><br>
                Activación Positiva: <strong>${sc.mdq.actPos}/5</strong> · Activación Negativa/Irritable: <strong>${sc.mdq.actNeg}/5</strong> · Flia (P4): ${esc(sc.mdq.p4 || '—')} · Dx previo (P5): ${esc(sc.mdq.p5 || '—')}
              </p>
            </div>
          ` : ''}
        </div>
      `;
    }

    // Gráfico 5: BFIS-LF Horizontal (15 áreas con líneas de corte 5 y 7)
    let bfisChart = '';
    if (bf) {
      bfisChart = `
        <div class="card">
          <div class="chart-head-row">
            <div>
              <h3 class="card-title">BFIS-LF — Deterioro Funcional por Área (0 a 9)</h3>
              <p class="card-sub">Barras horizontales con líneas de corte en 5 (moderado) y 7 (severo). "NO" excluido de la media.</p>
            </div>
            ${helpBtn('bfis_lf')}
          </div>
          ${C.svgHorizontalBars(bf.domains.map(d => ({ label: d.name, value: d.value, isNo: d.isNo })), 9)}
        </div>
      `;
    }

    return `
      ${sc.phq9 && sc.phq9.alertSafety ? `
        <div class="alert-banner alert-danger">
          <strong>ALERTA PRIORITARIA DE SEGURIDAD (PHQ-9 Ítem 9 = ${sc.phq9.item9}/3):</strong>
          El paciente reportó pensamientos de muerte o autolesión en las últimas 2 semanas. Evaluar riesgo directamente en consulta.
        </div>
      ` : ''}

      <div class="card" style="padding:12px 16px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <label class="small muted" for="sel-sub-view"><strong>Toma seleccionada:</strong></label>
            <select id="sel-sub-view" class="select" style="width:auto;min-width:250px;">
              ${subs.map(s => `<option value="${esc(s.token)}" ${s.token === sel.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)} · ${esc(s.rol)}${s.vinculo ? ' (' + esc(s.vinculo) + ')' : ''}</option>`).join('')}
            </select>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btn-export-report">Exportar</button>
        </div>
      </div>

      ${renderDivaCards(ents)}

      <div class="kpi-grid">
        ${kpis.map(k => `
          <div class="kpi-card">
            <div class="kpi-top-row">
              <div class="kpi-label">${esc(k.label)}</div>
              ${helpBtn(k.help)}
            </div>
            <div class="kpi-val">${esc(k.val)}</div>
            <div style="margin:3px 0 5px;">${levelPill(k.level, k.levelLbl)}</div>
            <div class="kpi-sub">${esc(k.sub)}</div>
          </div>
        `).join('')}
      </div>

      <div class="charts-grid">
        ${baarsChart}
        ${bdefsChart}
        ${cogChart}
        ${comorbChart}
      </div>
      ${bfisChart}
    `;
  }

  // ===========================================================================
  // PESTAÑA 2: RESPUESTAS Y COMENTARIOS
  // ===========================================================================
  function renderTabRespuestas(p, subs) {
    const S = window.AppScoring;
    if (!subs.length) return '<div class="card"><p class="muted">No hay respuestas enviadas todavía.</p></div>';
    const sel = subs.find(s => s.token === state.selectedSubToken) || subs[0];
    state.selectedSubToken = sel.token;

    const catMap = {};
    (state.data.catalogo || []).forEach(c => { catMap[c.scale_id] = c; });
    const resp = sel.respuestas || {};
    const comm = sel.comentarios || {};
    const scaleIds = Object.keys(resp);

    return `
      <div class="card" style="padding:12px 16px;">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <label class="small muted"><strong>Toma:</strong></label>
          <select id="sel-sub-resp" class="select" style="width:auto;min-width:250px;">
            ${subs.map(s => `<option value="${esc(s.token)}" ${s.token === sel.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)} · ${esc(s.rol)}${s.vinculo ? ' (' + esc(s.vinculo) + ')' : ''}</option>`).join('')}
          </select>
        </div>
      </div>

      ${comm._general ? `<div class="alert-banner alert-info"><strong>Comentario general del evaluado:</strong> ${esc(comm._general)}</div>` : ''}

      ${scaleIds.map(sid => {
        const c = catMap[sid];
        const def = c && c.definicion;
        const rObj = resp[sid] || {};
        const items = [];
        if (def && def.blocks) {
          def.blocks.forEach(b => b.items.forEach(it => items.push(it)));
        } else {
          Object.keys(rObj).filter(k => k.indexOf('i') === 0).forEach((k, idx) => items.push({ id: k, num: idx + 1, text: k }));
        }
        const extras = (def && def.extra_fields) || [];
        return `
          <details class="manual-card" style="margin-bottom:10px;" open>
            <summary>
              <span>${esc(c ? c.titulo : sid)}</span>
              <span class="badge">${items.length} ítems</span>
            </summary>
            <div class="table-wrap" style="padding:0 12px 12px;">
              <table class="data-table">
                <thead><tr><th style="width:42px;">#</th><th>Ítem</th><th style="width:90px;">Respuesta</th><th>Comentario</th></tr></thead>
                <tbody>
                  ${items.map(it => {
                    const val = rObj[it.id];
                    const cm = comm[sid + '.' + it.id] || '';
                    const isEmpty = val === undefined || val === null || val === '';
                    return `
                      <tr>
                        <td>${esc(it.num)}</td>
                        <td>${esc(it.text)}</td>
                        <td>${isEmpty ? '<span class="badge badge-warn">Sin dato</span>' : `<strong>${esc(val)}</strong>`}</td>
                        <td>${cm ? `<em>${esc(cm)}</em>` : '<span class="muted">—</span>'}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
              ${extras.length ? `
                <div class="card-subtle" style="margin-top:8px;margin-bottom:0;">
                  ${extras.map(ef => `<div class="small"><strong>${esc(ef.label)}</strong> ${esc(S.formatAmbitos(rObj[ef.id]) || '—')}</div>`).join('')}
                </div>
              ` : ''}
            </div>
          </details>
        `;
      }).join('')}
    `;
  }

  // ===========================================================================
  // PESTAÑA 3: CONTRASTE CON ALLEGADOS (gráfico vertical + tabla)
  // ===========================================================================
  function renderTabAllegado(p, subs) {
    const S = window.AppScoring;
    const C = window.AppCharts;
    const pacSubs = subs.filter(s => s.rol === 'Paciente');
    const infSubs = subs.filter(s => s.rol === 'Allegado');
    if (!pacSubs.length || !infSubs.length) {
      return `
        <div class="card">
          <h3 class="card-title">Contraste Paciente vs. Allegado ${helpBtn('contraste_allegado')}</h3>
          <p class="card-desc">Se necesita al menos una toma enviada por el <strong>Paciente</strong> y una enviada por un <strong>Allegado</strong> para comparar.</p>
        </div>
      `;
    }
    const selP = pacSubs.find(s => s.token === state.comparePacToken) || pacSubs[0];
    const selI = infSubs.find(s => s.token === state.compareInfToken) || infSubs[0];
    state.comparePacToken = selP.token;
    state.compareInfToken = selI.token;

    const rows = S.comparePatientVsInformant(selP, selI);
    const barItems = rows.slice(0, 6).map(r => ({
      label: r.short || r.label,
      v1: Math.round((r.pVal / r.max) * 100),
      v2: Math.round((r.iVal / r.max) * 100),
      valLabel1: String(r.pVal).replace('.', ','),
      valLabel2: String(r.iVal).replace('.', ',')
    }));

    return `
      <div class="card">
        <div class="chart-head-row">
          <div>
            <h3 class="card-title">Contraste con allegados</h3>
            <p class="card-desc">Comparación en columnas verticales normalizadas (valores brutos arriba de cada barra). Discrepancia destacada si difiere ≥18% del rango.</p>
          </div>
          ${helpBtn('contraste_allegado')}
        </div>
        <div class="form-grid" style="margin:10px 0 14px;">
          <div class="field" style="margin-bottom:0;">
            <label>Toma del Paciente</label>
            <select id="sel-comp-pac" class="select">
              ${pacSubs.map(s => `<option value="${esc(s.token)}" ${s.token === selP.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)}</option>`).join('')}
            </select>
          </div>
          <div class="field" style="margin-bottom:0;">
            <label>Toma del Allegado</label>
            <select id="sel-comp-inf" class="select">
              ${infSubs.map(s => `<option value="${esc(s.token)}" ${s.token === selI.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)} · ${esc(s.vinculo || 'Allegado')}</option>`).join('')}
            </select>
          </div>
        </div>
        ${barItems.length ? C.svgVerticalBars(barItems, {
          maxVal: 100, yUnit: '%',
          seriesLabels: ['Paciente', selI.vinculo || 'Allegado'],
          colors: ['#1E3A5F', '#0F766E']
        }) : ''}
      </div>

      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Dimensión</th><th>Paciente</th><th>Allegado</th><th>Diferencia</th><th>Lectura</th></tr></thead>
            <tbody>
              ${rows.map(r => `
                <tr>
                  <td><strong>${esc(r.label)}</strong></td>
                  <td>${S.formatNum(r.pVal, Number.isInteger(r.pVal) ? 0 : 2)}</td>
                  <td>${S.formatNum(r.iVal, Number.isInteger(r.iVal) ? 0 : 2)}</td>
                  <td>${r.diff > 0 ? '+' : ''}${S.formatNum(r.diff, Number.isInteger(r.diff) ? 0 : 2)}</td>
                  <td>${r.discrepante ? '<span class="badge badge-warn">Discrepancia destacada</span>' : '<span class="badge badge-ok">Concordante</span>'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ===========================================================================
  // PESTAÑA 4: EVOLUCIÓN LONGITUDINAL + CGI
  // ===========================================================================
  function renderTabLongitudinal(p, subs, cgis) {
    const S = window.AppScoring;
    const C = window.AppCharts;
    const metrics = [
      { k: 'baars_act_inat', l: 'BAARS Actual — Inatención (síntomas ≥3)', max: 9, unit: '/9', cut: { value: 5, label: 'Corte DSM-5 (5)' } },
      { k: 'baars_act_hi',   l: 'BAARS Actual — Hiperact./Imp. (síntomas ≥3)', max: 9, unit: '/9', cut: { value: 5, label: 'Corte DSM-5 (5)' } },
      { k: 'baars_act_sct',  l: 'BAARS Actual — SCT (síntomas ≥3)', max: 9, unit: '/9', cut: { value: 5, label: 'Ref. (5)' } },
      { k: 'bdefs_total',    l: 'BDEFS-LF — Puntaje Total', max: 356, unit: '', cut: { value: 222, label: 'Ref. media 2,5 (222)' } },
      { k: 'bfis_mean',      l: 'BFIS-LF — Deterioro medio (0–9)', max: 9, unit: '', cut: { value: 5, label: 'Corte moderado (5)' } },
      { k: 'aci_core10',     l: 'ACI — Núcleo CDS (10 ítems)', max: 30, unit: '/30', cut: { value: 15, label: 'Mod. (15)' } },
      { k: 'gad7',           l: 'GAD-7 — Ansiedad', max: 21, unit: '/21', cut: { value: 10, label: 'Corte (10)' } },
      { k: 'isi',            l: 'ISI — Insomnio', max: 28, unit: '/28', cut: { value: 15, label: 'Clínico (15)' } },
      { k: 'phq9',           l: 'PHQ-9 — Depresión', max: 27, unit: '/27', cut: { value: 10, label: 'Corte (10)' } },
      { k: 'cgi_s',          l: 'CGI-S — Gravedad Clínica Global (1–7)', max: 7, unit: '', cut: null }
    ];
    const curM = metrics.find(m => m.k === state.longMetric) || metrics[0];
    const pts = S.buildLongitudinalSeries(subs, cgis, curM.k);

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Evolución longitudinal</h3>
            <p class="card-desc">Seguimiento cronológico con línea de referencia de punto de corte.</p>
          </div>
          <select id="sel-long-metric" class="select" style="width:auto;min-width:260px;">
            ${metrics.map(m => `<option value="${m.k}" ${m.k === curM.k ? 'selected' : ''}>${esc(m.l)}</option>`).join('')}
          </select>
        </div>
        ${C.svgLineChart(pts, curM.max, curM.unit, curM.cut)}
      </div>

      <div class="card">
        <h3 class="card-title">Impresión Clínica Global (CGI-S / CGI-I)</h3>
        <div class="form-grid" style="margin-top:10px;">
          <div class="field"><label>Fecha</label><input type="date" id="cgi-fecha" class="input" value="${new Date().toISOString().slice(0, 10)}"></div>
          <div class="field">
            <label>CGI-S (Gravedad actual)</label>
            <select id="cgi-s" class="select">
              <option value="">Sin especificar</option>
              ${Object.entries(S.CGI_S_LABELS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>CGI-I (Cambio global)</label>
            <select id="cgi-i" class="select">
              <option value="">Sin especificar</option>
              ${Object.entries(S.CGI_I_LABELS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field"><label>Nota clínica breve (opcional)</label><input type="text" id="cgi-notas" class="input" placeholder="Ajuste farmacológico, respuesta clínica, tolerabilidad..."></div>
        <button type="button" class="btn btn-sm btn-primary" id="btn-save-cgi">Registrar CGI</button>

        ${cgis.length ? `
          <div class="table-wrap" style="margin-top:14px;">
            <table class="data-table">
              <thead><tr><th>Fecha</th><th>CGI-S</th><th>CGI-I</th><th>Notas</th><th></th></tr></thead>
              <tbody>
                ${cgis.map(c => `
                  <tr>
                    <td>${S.formatDateAR(c.fecha)}</td>
                    <td>${c.cgi_s ? esc(S.CGI_S_LABELS[c.cgi_s]) : '—'}</td>
                    <td>${c.cgi_i ? esc(S.CGI_I_LABELS[c.cgi_i]) : '—'}</td>
                    <td>${esc(c.notas || '—')}</td>
                    <td><button type="button" class="btn btn-sm btn-danger" data-del-cgi="${esc(c.eval_id)}">Borrar</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}
      </div>
    `;
  }

  // ===========================================================================
  // PESTAÑA 5: ESCALAS ASIGNADAS (botón único "Copiar invitación")
  // ===========================================================================
  function renderTabAsignaciones(p, asigs) {
    const S = window.AppScoring;
    const catMap = {};
    (state.data.catalogo || []).forEach(c => { catMap[c.scale_id] = c; });

    if (!asigs.length) {
      return '<div class="card"><p class="muted">Todavía no hay escalas asignadas a este paciente. Tocá <strong>+ Asignar escalas</strong> arriba.</p></div>';
    }
    return `
      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Fecha</th><th>Destinatario</th><th>Escalas incluidas</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              ${asigs.map(a => {
                const link = getPatientLink(a.token);
                const names = (a.escalas || []).map(sid => (catMap[sid] && catMap[sid].titulo_corto) || sid).join(', ');
                return `
                  <tr>
                    <td>${S.formatDateAR(a.creado_en)}</td>
                    <td><strong>${esc(a.rol)}</strong>${a.vinculo ? `<div class="small muted">${esc(a.vinculo)}</div>` : ''}</td>
                    <td>${esc(names)}${a.notas_asignacion ? `<div class="small muted">${esc(a.notas_asignacion)}</div>` : ''}</td>
                    <td><span class="badge ${a.estado === 'Enviado' ? 'badge-ok' : 'badge-warn'}">${esc(a.estado)}</span></td>
                    <td>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${a.estado !== 'Enviado' ? `<button type="button" class="btn btn-sm btn-primary" data-copy-inv="${esc(link)}" data-inv-rol="${esc(a.rol)}">Copiar invitación</button>` : ''}
                        ${a.estado === 'Enviado' ? `<button type="button" class="btn btn-sm" data-view-sub="${esc(a.token)}">Ver resultados</button>` : ''}
                        ${a.estado === 'Enviado' ? `<button type="button" class="btn btn-sm" data-reopen-asig="${esc(a.token)}">Reabrir</button>` : ''}
                        <button type="button" class="btn btn-sm btn-danger" data-del-asig="${esc(a.token)}">Eliminar</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ===========================================================================
  // CALENDARIO PERSONALIZADO (DÉCADAS -> AÑOS -> MESES -> DÍAS)
  // ===========================================================================
  function attachDobCalendar(wrapEl, hiddenIsoEl, displayInpEl, agePreviewEl) {
    let view = 'years'; // 'decades' | 'years' | 'months' | 'days'
    let curYear = 1990;
    let curMonth = 0;
    let selectedIso = hiddenIsoEl.value || '';

    if (selectedIso && /^\d{4}-\d{2}-\d{2}$/.test(selectedIso)) {
      const p = selectedIso.split('-').map(Number);
      curYear = p[0]; curMonth = p[1] - 1;
      displayInpEl.value = `${String(p[2]).padStart(2, '0')}/${String(p[1]).padStart(2, '0')}/${p[0]}`;
    }

    function updateAgePreview() {
      const age = window.AppScoring.calcExactAge(hiddenIsoEl.value, '');
      agePreviewEl.textContent = age !== null ? `Edad calculada: ${age} años` : 'Ingresá DD/MM/AAAA o elegí desde el calendario';
    }
    updateAgePreview();

    // Parseo manual DD/MM/AAAA
    displayInpEl.addEventListener('input', () => {
      const m = displayInpEl.value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) {
        const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
        const dt = new Date(y, mo - 1, d);
        if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d && y >= 1900 && y <= new Date().getFullYear()) {
          selectedIso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          hiddenIsoEl.value = selectedIso;
          curYear = y; curMonth = mo - 1;
          updateAgePreview();
          return;
        }
      }
      hiddenIsoEl.value = '';
      updateAgePreview();
    });

    const pop = wrapEl.querySelector('.dob-popover');
    const toggleBtn = wrapEl.querySelector('.dob-toggle-btn');

    function renderCal() {
      let html = '';
      if (view === 'decades') {
        const startY = Math.floor(curYear / 100) * 100;
        const blocks = [];
        for (let y = 1920; y <= new Date().getFullYear(); y += 10) blocks.push(y);
        html = `
          <div class="dob-head">
            <span class="small" style="font-weight:700;color:var(--primary);">Elegí una década</span>
            <button type="button" class="btn btn-sm btn-ghost" data-dob-close>✕</button>
          </div>
          <div class="dob-grid-3">
            ${blocks.map(dec => `<button type="button" class="dob-cell ${curYear >= dec && curYear < dec + 10 ? 'selected' : ''}" data-pick-dec="${dec}">${dec}–${dec + 9}</button>`).join('')}
          </div>
        `;
      } else if (view === 'years') {
        const decStart = Math.floor(curYear / 10) * 10;
        const yrs = Array.from({ length: 12 }, (_, i) => decStart - 1 + i);
        html = `
          <div class="dob-head">
            <button type="button" class="dob-nav-btn" data-dob-prev>‹</button>
            <button type="button" class="dob-title-btn" data-dob-up>${decStart} – ${decStart + 9}</button>
            <button type="button" class="dob-nav-btn" data-dob-next>›</button>
          </div>
          <div class="dob-grid-3">
            ${yrs.map(y => `<button type="button" class="dob-cell ${y === curYear ? 'selected' : ''}" data-pick-year="${y}">${y}</button>`).join('')}
          </div>
        `;
      } else if (view === 'months') {
        html = `
          <div class="dob-head">
            <button type="button" class="dob-nav-btn" data-dob-prev>‹</button>
            <button type="button" class="dob-title-btn" data-dob-up>${curYear}</button>
            <button type="button" class="dob-nav-btn" data-dob-next>›</button>
          </div>
          <div class="dob-grid-3">
            ${MONTHS_ES.map((m, idx) => `<button type="button" class="dob-cell ${idx === curMonth ? 'selected' : ''}" data-pick-month="${idx}">${m}</button>`).join('')}
          </div>
        `;
      } else {
        const firstDow = (new Date(curYear, curMonth, 1).getDay() + 6) % 7; // Lunes=0
        const daysInMonth = new Date(curYear, curMonth + 1, 0).getDate();
        const cells = [];
        for (let i = 0; i < firstDow; i++) cells.push('<span></span>');
        for (let d = 1; d <= daysInMonth; d++) {
          const iso = `${curYear}-${String(curMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          cells.push(`<button type="button" class="dob-cell ${iso === selectedIso ? 'selected' : ''}" data-pick-day="${d}">${d}</button>`);
        }
        html = `
          <div class="dob-head">
            <button type="button" class="dob-nav-btn" data-dob-prev>‹</button>
            <button type="button" class="dob-title-btn" data-dob-up>${MONTHS_FULL_ES[curMonth]} ${curYear}</button>
            <button type="button" class="dob-nav-btn" data-dob-next>›</button>
          </div>
          <div class="dob-weekdays"><span>Lu</span><span>Ma</span><span>Mi</span><span>Ju</span><span>Vi</span><span>Sá</span><span>Do</span></div>
          <div class="dob-grid-days">${cells.join('')}</div>
        `;
      }

      pop.innerHTML = html;
      const clsBtn = pop.querySelector('[data-dob-close]');
      if (clsBtn) clsBtn.addEventListener('click', () => pop.classList.add('hidden'));

      const up = pop.querySelector('[data-dob-up]');
      if (up) up.addEventListener('click', () => {
        view = view === 'days' ? 'months' : (view === 'months' ? 'years' : 'decades');
        renderCal();
      });
      const prev = pop.querySelector('[data-dob-prev]');
      if (prev) prev.addEventListener('click', () => {
        if (view === 'years') curYear -= 10;
        else if (view === 'months') curYear -= 1;
        else if (view === 'days') { curMonth--; if (curMonth < 0) { curMonth = 11; curYear--; } }
        renderCal();
      });
      const next = pop.querySelector('[data-dob-next]');
      if (next) next.addEventListener('click', () => {
        if (view === 'years') curYear += 10;
        else if (view === 'months') curYear += 1;
        else if (view === 'days') { curMonth++; if (curMonth > 11) { curMonth = 0; curYear++; } }
        renderCal();
      });

      pop.querySelectorAll('[data-pick-dec]').forEach(b => b.addEventListener('click', () => { curYear = Number(b.getAttribute('data-pick-dec')); view = 'years'; renderCal(); }));
      pop.querySelectorAll('[data-pick-year]').forEach(b => b.addEventListener('click', () => { curYear = Number(b.getAttribute('data-pick-year')); view = 'months'; renderCal(); }));
      pop.querySelectorAll('[data-pick-month]').forEach(b => b.addEventListener('click', () => { curMonth = Number(b.getAttribute('data-pick-month')); view = 'days'; renderCal(); }));
      pop.querySelectorAll('[data-pick-day]').forEach(b => b.addEventListener('click', () => {
        const d = Number(b.getAttribute('data-pick-day'));
        selectedIso = `${curYear}-${String(curMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        hiddenIsoEl.value = selectedIso;
        displayInpEl.value = `${String(d).padStart(2, '0')}/${String(curMonth + 1).padStart(2, '0')}/${curYear}`;
        updateAgePreview();
        pop.classList.add('hidden');
      }));
    }

    toggleBtn.addEventListener('click', () => {
      if (pop.classList.contains('hidden')) {
        view = selectedIso ? 'days' : 'decades';
        pop.classList.remove('hidden');
        renderCal();
      } else {
        pop.classList.add('hidden');
      }
    });
  }

  // ===========================================================================
  // MODALES: PACIENTE, ASIGNAR ESCALAS (+ CONFIRMACIÓN COPIAR INVITACIÓN)
  // ===========================================================================
  function openPatientModal(existing) {
    const curYear = new Date().getFullYear();
    const nextNum = String((state.data.pacientes || []).length + 1).padStart(3, '0');
    const suggestedCode = `${window.APP_CONFIG.PATIENT_CODE_PREFIX || 'P'}-${curYear}-${nextNum}`;
    const pid = existing ? existing.paciente_id : suggestedCode;
    const realName = existing && state.vaultUnlocked ? (state.vaultNames[pid] || '') : '';
    const initDob = existing && existing.fecha_nacimiento ? String(existing.fecha_nacimiento).slice(0, 10) : '';
    const initBaremo = existing ? (existing.baremo_bdefs || existing.sexo || '') : '';

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <h3 class="card-title">${existing ? 'Editar ficha de paciente' : 'Nuevo paciente'}</h3>
        <div class="form-grid" style="margin-top:12px;">
          <div class="field">
            <label>Código interno *</label>
            <input type="text" id="mp-code" class="input" value="${esc(pid)}" ${existing ? 'readonly' : ''}>
          </div>
          <div class="field">
            <label>Baremo de referencia (BDEFS) *</label>
            <select id="mp-baremo" class="select">
              <option value="">Seleccionar...</option>
              <option value="Combinado" ${initBaremo === 'Combinado' ? 'selected' : ''}>Combinado (población general)</option>
              <option value="Femenino" ${initBaremo === 'Femenino' ? 'selected' : ''}>Femenino</option>
              <option value="Masculino" ${initBaremo === 'Masculino' ? 'selected' : ''}>Masculino</option>
            </select>
          </div>
        </div>

        <div class="field dob-picker-wrap" id="mp-dob-wrap">
          <label>Fecha de nacimiento * (DD/MM/AAAA)</label>
          <input type="hidden" id="mp-dob-iso" value="${esc(initDob)}">
          <div class="dob-input-row">
            <input type="text" id="mp-dob-display" class="input" placeholder="Ej.: 18/04/1991" autocomplete="off">
            <button type="button" class="btn dob-toggle-btn" title="Abrir calendario">📅 Calendario</button>
          </div>
          <div class="small muted" id="mp-dob-age"></div>
          <div class="dob-popover hidden"></div>
        </div>

        <div class="field">
          <label>Identidad de género / Pronombres (opcional)</label>
          <input type="text" id="mp-identidad" class="input" value="${esc(existing ? (existing.identidad_genero || '') : '')}" placeholder="Ej.: Mujer, Varón, No binarie (elle)...">
        </div>

        ${state.vaultUnlocked ? `
          <div class="field">
            <label>Nombre y apellido real (cifrado en Nombres protegidos)</label>
            <input type="text" id="mp-realname" class="input" value="${esc(realName)}" placeholder="Nunca se guarda en texto plano en Google Sheets">
          </div>
        ` : `<p class="small muted" style="margin-bottom:10px;">Si querés asociar un nombre real cifrado, activá <strong>Nombres visibles</strong> desde <em>Configuración</em>.</p>`}

        <div class="field">
          <label>Notas clínicas de cabecera (sin datos identificatorios)</label>
          <textarea id="mp-notes" class="textarea" rows="2" placeholder="Motivo de consulta, esquema terapéutico o contexto breve...">${esc(existing ? (existing.notas_clinicas || '') : '')}</textarea>
        </div>

        <p id="mp-err" class="small" style="color:var(--alert-text);"></p>
        <div class="modal-actions">
          <button type="button" class="btn" id="mp-cancel">Cancelar</button>
          <button type="button" class="btn btn-primary" id="mp-save">Guardar paciente</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    attachDobCalendar(
      modal.querySelector('#mp-dob-wrap'),
      modal.querySelector('#mp-dob-iso'),
      modal.querySelector('#mp-dob-display'),
      modal.querySelector('#mp-dob-age')
    );

    modal.querySelector('#mp-cancel').addEventListener('click', () => modal.remove());
    modal.querySelector('#mp-save').addEventListener('click', async (ev) => {
      const errEl = modal.querySelector('#mp-err');
      errEl.textContent = '';
      const code = modal.querySelector('#mp-code').value.trim();
      const dobIso = modal.querySelector('#mp-dob-iso').value.trim();
      const baremo = modal.querySelector('#mp-baremo').value.trim();
      const identidad = modal.querySelector('#mp-identidad').value.trim();
      const notes = modal.querySelector('#mp-notes').value.trim();

      if (!code) { errEl.textContent = 'Ingresá un código de paciente.'; return; }
      if (!dobIso) { errEl.textContent = 'La fecha de nacimiento es obligatoria (formato DD/MM/AAAA o desde el calendario).'; return; }
      if (!baremo) { errEl.textContent = 'Seleccioná el baremo de referencia (Combinado, Femenino o Masculino).'; return; }

      ev.target.disabled = true;
      try {
        await window.AppAPI.clinicianUpsertPatient({
          paciente_id: code,
          fecha_nacimiento: dobIso,
          anio_nacimiento: Number(dobIso.slice(0, 4)),
          sexo: baremo,
          baremo_bdefs: baremo,
          identidad_genero: identidad,
          notas_clinicas: notes,
          activo: true
        });
        if (state.vaultUnlocked) {
          const rn = modal.querySelector('#mp-realname').value.trim();
          if (rn) state.vaultNames[code] = rn; else delete state.vaultNames[code];
          const cipher = await window.AppAPI.VaultCrypto.encryptObject(state.vaultNames, state.vaultPassphrase);
          await window.AppAPI.clinicianSaveVault(cipher);
        }
        state.selectedPatientId = code;
        modal.remove();
        await loadBootstrap();
        showToast('Ficha guardada correctamente.');
      } catch (e) {
        errEl.textContent = e.message;
        ev.target.disabled = false;
      }
    });
  }

  function openInvitationConfirmModal(rol, link) {
    const msg = window.AppAPI.formatInvitation(rol, link);
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <div class="card-header" style="margin-bottom:8px;">
          <div>
            <h3 class="card-title">Invitación lista para enviar</h3>
            <p class="card-desc">Copiá este mensaje y pegalo en WhatsApp, correo o el canal que uses con tu paciente.</p>
          </div>
          <button type="button" class="btn btn-sm btn-ghost" id="inv-x">✕</button>
        </div>
        <textarea id="inv-msg-box" class="textarea" rows="5" readonly>${esc(msg)}</textarea>
        <div class="modal-actions">
          <button type="button" class="btn" id="inv-close">Cerrar</button>
          <button type="button" class="btn btn-primary" id="inv-copy">Copiar invitación</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#inv-x').addEventListener('click', close);
    modal.querySelector('#inv-close').addEventListener('click', close);
    modal.querySelector('#inv-copy').addEventListener('click', () => {
      navigator.clipboard.writeText(modal.querySelector('#inv-msg-box').value).then(() => {
        showToast('Invitación copiada. Ya podés pegarla para enviarla.');
        close();
      });
    });
  }

  function openAssignModal(p) {
    const cat = state.data.catalogo || [];
    let rol = 'Paciente';
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';

    function renderModal() {
      const filtered = cat.filter(c => c.rol_destinatario === rol);
      const groups = DISORDER_ORDER.filter(g => filtered.some(c => c.grupo === g));
      // Agregar cualquier grupo extra si existiera
      filtered.forEach(c => { if (groups.indexOf(c.grupo) === -1) groups.push(c.grupo); });

      modal.innerHTML = `
        <div class="modal-card" style="max-width:600px;">
          <h3 class="card-title">Asignar escalas — ${esc(displayPatientName(p.paciente_id))}</h3>
          <div class="form-grid" style="margin-top:10px;">
            <div class="field">
              <label>Destinatario</label>
              <select id="ma-rol" class="select">
                <option value="Paciente" ${rol === 'Paciente' ? 'selected' : ''}>Paciente</option>
                <option value="Allegado" ${rol === 'Allegado' ? 'selected' : ''}>Allegado / Informante</option>
              </select>
            </div>
            ${rol === 'Allegado' ? `
              <div class="field">
                <label>Vínculo del allegado</label>
                <input type="text" id="ma-vinculo" class="input" placeholder="Ej.: Pareja, Madre, Hermano">
              </div>
            ` : `
              <div class="field">
                <label>Nota breve (opcional)</label>
                <input type="text" id="ma-notas" class="input" placeholder="Ej.: Evaluación inicial, control 6 meses">
              </div>
            `}
          </div>

          <div style="margin-top:6px;">
            ${groups.map(g => {
              const items = filtered.filter(c => c.grupo === g);
              return `
                <div class="scale-check-group">
                  <h4 class="scale-check-group-title">${esc(g)}</h4>
                  ${items.map(c => `
                    <label class="scale-check-item">
                      <input type="checkbox" name="ma-scale" value="${esc(c.scale_id)}">
                      <div>
                        <strong>${esc(c.titulo_corto)}</strong>
                        <div class="small muted">${esc(c.titulo)}</div>
                      </div>
                    </label>
                  `).join('')}
                </div>
              `;
            }).join('')}
          </div>

          <p id="ma-err" class="small" style="color:var(--alert-text);"></p>
          <div class="modal-actions">
            <button type="button" class="btn" id="ma-cancel">Cancelar</button>
            <button type="button" class="btn btn-primary" id="ma-submit">Generar enlace</button>
          </div>
        </div>
      `;

      modal.querySelector('#ma-rol').addEventListener('change', (e) => { rol = e.target.value; renderModal(); });
      modal.querySelector('#ma-cancel').addEventListener('click', () => modal.remove());
      modal.querySelector('#ma-submit').addEventListener('click', async (ev) => {
        const escalas = Array.from(modal.querySelectorAll('input[name="ma-scale"]:checked')).map(el => el.value);
        if (!escalas.length) { modal.querySelector('#ma-err').textContent = 'Seleccioná al menos una escala.'; return; }
        const vinculoEl = modal.querySelector('#ma-vinculo');
        const notasEl = modal.querySelector('#ma-notas');
        ev.target.disabled = true;
        try {
          const res = await window.AppAPI.clinicianCreateAssignment({
            paciente_id: p.paciente_id,
            rol,
            vinculo: vinculoEl ? vinculoEl.value.trim() : '',
            escalas,
            notas_asignacion: notasEl ? notasEl.value.trim() : ''
          });
          modal.remove();
          state.activeTab = 'asignaciones';
          await loadBootstrap();
          openInvitationConfirmModal(rol, getPatientLink(res.asignacion.token));
        } catch (e) {
          modal.querySelector('#ma-err').textContent = e.message;
          ev.target.disabled = false;
        }
      });
    }

    document.body.appendChild(modal);
    renderModal();
  }

  function launchInterview(p, existingInterview) {
    const catalog = state.data.entrevistas_catalogo || [];
    const divaDef = catalog.find(x => x.instrumento_id === 'diva5');
    if (!divaDef) {
      showToast('No se encontró Diva5.gs en el backend. Revisá la instalación en Apps Script.');
      return;
    }
    window.InterviewUI.open({
      patient: p,
      displayName: displayPatientName(p.paciente_id),
      def: divaDef,
      entrevista: existingInterview || null,
      showToast,
      onSaved: async () => {
        try { state.data = await window.AppAPI.clinicianBootstrap(); } catch (e) {}
      },
      onClose: () => { renderApp(); }
    });
  }

  // ===========================================================================
  // EVENTOS DEL ÁREA DE TRABAJO DE PACIENTES
  // ===========================================================================
  function bindWorkspaceEvents() {
    const newBtn = document.getElementById('btn-new-patient');
    if (newBtn) newBtn.addEventListener('click', () => openPatientModal(null));
    const emptyNew = document.getElementById('btn-empty-new');
    if (emptyNew) emptyNew.addEventListener('click', () => openPatientModal(null));

    const searchInp = document.getElementById('inp-search-patient');
    if (searchInp) searchInp.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      const pos = e.target.selectionStart;
      renderApp();
      const inp2 = document.getElementById('inp-search-patient');
      if (inp2) { inp2.focus(); inp2.setSelectionRange(pos, pos); }
    });

    document.querySelectorAll('[data-select-patient]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedPatientId = btn.getAttribute('data-select-patient');
        state.selectedSubToken = '';
        state.comparePacToken = '';
        state.compareInfToken = '';
        renderApp();
      });
    });

    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => { state.activeTab = btn.getAttribute('data-tab'); renderApp(); });
    });

    const p = (state.data.pacientes || []).find(x => x.paciente_id === state.selectedPatientId);
    if (!p) return;

    const btnEdit = document.getElementById('btn-edit-patient');
    if (btnEdit) btnEdit.addEventListener('click', () => openPatientModal(p));
    const btnAsig = document.getElementById('btn-assign-scales');
    if (btnAsig) btnAsig.addEventListener('click', () => openAssignModal(p));
    const btnEval = document.getElementById('btn-eval-consult');
    if (btnEval) btnEval.addEventListener('click', () => launchInterview(p, null));

    const selSubView = document.getElementById('sel-sub-view');
    if (selSubView) selSubView.addEventListener('change', (e) => { state.selectedSubToken = e.target.value; renderApp(); });
    const selSubResp = document.getElementById('sel-sub-resp');
    if (selSubResp) selSubResp.addEventListener('change', (e) => { state.selectedSubToken = e.target.value; renderApp(); });
    const selCompPac = document.getElementById('sel-comp-pac');
    if (selCompPac) selCompPac.addEventListener('change', (e) => { state.comparePacToken = e.target.value; renderApp(); });
    const selCompInf = document.getElementById('sel-comp-inf');
    if (selCompInf) selCompInf.addEventListener('change', (e) => { state.compareInfToken = e.target.value; renderApp(); });
    const selLong = document.getElementById('sel-long-metric');
    if (selLong) selLong.addEventListener('change', (e) => { state.longMetric = e.target.value; renderApp(); });

    // Botón único Exportar (Paciente + Historia Clínica)
    const btnExport = document.getElementById('btn-export-report');
    if (btnExport) btnExport.addEventListener('click', () => {
      const subs = (state.data.respuestas || []).filter(r => r.paciente_id === p.paciente_id && r.fecha_envio).sort((a, b) => String(b.fecha_envio).localeCompare(String(a.fecha_envio)));
      const sel = subs.find(s => s.token === state.selectedSubToken) || subs[0];
      const pacSubs = subs.filter(s => s.rol === 'Paciente');
      const idxCur = pacSubs.findIndex(s => s.token === sel.token);
      const prevSub = idxCur >= 0 && pacSubs[idxCur + 1] ? pacSubs[idxCur + 1] : null;
      const infSub = subs.find(s => s.rol === 'Allegado') || null;
      const cgis = (state.data.evaluaciones_clinicas || []).filter(e => e.paciente_id === p.paciente_id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
      const ents = (state.data.entrevistas_clinicas || []).filter(e => e.paciente_id === p.paciente_id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));

      window.AppReports.openExportModal({
        patient: p,
        submission: sel,
        prevSubmission: prevSub,
        informantSubmission: infSub,
        cgis,
        interviews: ents,
        displayName: displayPatientName(p.paciente_id),
        vaultUnlocked: state.vaultUnlocked
      }, showToast);
    });

    // Abrir / eliminar entrevistas DIVA-5
    document.querySelectorAll('[data-open-interview]').forEach(btn => {
      btn.addEventListener('click', () => {
        const eid = btn.getAttribute('data-open-interview');
        const ev = (state.data.entrevistas_clinicas || []).find(x => x.entrevista_id === eid);
        if (ev) launchInterview(p, ev);
      });
    });
    document.querySelectorAll('[data-del-interview]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('¿Eliminar esta entrevista DIVA-5?')) return;
        await window.AppAPI.clinicianDeleteInterview(btn.getAttribute('data-del-interview'));
        await loadBootstrap();
        showToast('Entrevista eliminada.');
      });
    });

    // CGI
    const btnCgi = document.getElementById('btn-save-cgi');
    if (btnCgi) btnCgi.addEventListener('click', async () => {
      const cgi_s = document.getElementById('cgi-s').value;
      const cgi_i = document.getElementById('cgi-i').value;
      const fecha = document.getElementById('cgi-fecha').value;
      const notas = document.getElementById('cgi-notas').value.trim();
      if (!cgi_s && !cgi_i) { showToast('Elegí al menos CGI-S o CGI-I.'); return; }
      await window.AppAPI.clinicianSaveCgi({ paciente_id: p.paciente_id, fecha, cgi_s, cgi_i, notas });
      await loadBootstrap();
      showToast('Registro CGI guardado.');
    });
    document.querySelectorAll('[data-del-cgi]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await window.AppAPI.clinicianDeleteCgi(btn.getAttribute('data-del-cgi'));
        await loadBootstrap();
        showToast('Registro CGI eliminado.');
      });
    });

    // Acciones en Escalas asignadas (botón único "Copiar invitación")
    document.querySelectorAll('[data-copy-inv]').forEach(btn => {
      btn.addEventListener('click', () => {
        const msg = window.AppAPI.formatInvitation(btn.getAttribute('data-inv-rol'), btn.getAttribute('data-copy-inv'));
        navigator.clipboard.writeText(msg).then(() => showToast('Invitación copiada al portapapeles.'));
      });
    });
    document.querySelectorAll('[data-view-sub]').forEach(btn => {
      btn.addEventListener('click', () => { state.selectedSubToken = btn.getAttribute('data-view-sub'); state.activeTab = 'resumen'; renderApp(); });
    });
    document.querySelectorAll('[data-reopen-asig]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('¿Reabrir esta asignación para que vuelva a admitir ediciones?')) return;
        await window.AppAPI.clinicianReopenAssignment(btn.getAttribute('data-reopen-asig'));
        await loadBootstrap();
        showToast('Asignación reabierta en estado Borrador.');
      });
    });
    document.querySelectorAll('[data-del-asig]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('¿Eliminar esta asignación y sus respuestas asociadas?')) return;
        await window.AppAPI.clinicianDeleteAssignment(btn.getAttribute('data-del-asig'));
        await loadBootstrap();
        showToast('Asignación eliminada.');
      });
    });
  }

  async function init() {
    window.SettingsUI.applyTheme(window.AppAPI.getPrefs().theme);
    if (window.AppAPI.isDemoMode()) {
      await loadBootstrap();
      return;
    }
    if (window.AppAPI.getIdToken()) {
      await loadBootstrap();
    } else {
      renderAuthScreen('');
    }
  }

  return { init };
})();
