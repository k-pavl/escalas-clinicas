/**
 * Escalas Clínicas — Panel Profesional Privado (v1.0.1)
 * - Acceso exclusivo mediante Google Sign-In (OAuth 2.0)
 * - Bóveda cifrada AES-GCM sincronizada en 3 dispositivos (PC casa, PC trabajo, celular)
 * - Gráficos SVG, contraste Paciente vs. Allegado, seguimiento longitudinal + CGI-S/I
 * - Informe imprimible / PDF personalizable para entregar al paciente
 */
window.ClinicianUI = (function () {
  'use strict';

  const S = window.Scoring;

  const state = {
    authenticated: false,
    demoMode: false,
    oled: localStorage.getItem('ec_theme_oled') === '1',
    data: {
      pacientes: [],
      asignaciones: [],
      respuestas: [],
      evaluaciones_clinicas: [],
      catalogo: [],
      vault: null
    },
    vaultUnlocked: false,
    vaultPassphrase: '',
    vaultMap: {}, // { paciente_id: { nombre, notas } }
    selectedPatientId: '',
    activeTab: 'resumen',
    searchQuery: '',
    showArchived: false,
    selectedSubToken: '',
    detailFilter: 'all',
    comparePacToken: '',
    compareInfToken: '',
    longMetric: 'baars_inat'
  };

  function esc(str) {
    return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(msg, undoLabel, undoFn) {
    const c = document.getElementById('toast-container');
    if (!c) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${esc(msg)}</span>${undoLabel ? `<button type="button">${esc(undoLabel)}</button>` : ''}`;
    if (undoLabel && undoFn) {
      el.querySelector('button').addEventListener('click', () => {
        el.remove();
        undoFn();
      });
    }
    c.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, undoLabel ? 6500 : 3800);
  }

  function applyTheme() {
    document.body.classList.toggle('theme-oled', state.oled);
    localStorage.setItem('ec_theme_oled', state.oled ? '1' : '0');
  }

  function displayPatientName(pid) {
    if (state.vaultUnlocked && state.vaultMap[pid] && state.vaultMap[pid].nombre) {
      return state.vaultMap[pid].nombre;
    }
    return pid;
  }

  function getCatalogMap() {
    const m = {};
    (state.data.catalogo || []).forEach(c => { m[c.scale_id] = c; });
    return m;
  }

  async function init() {
    applyTheme();
    state.demoMode = window.AppAPI.isDemoMode();

    if (state.demoMode) {
      state.authenticated = true;
      await loadBootstrap();
      return;
    }

    if (window.AppAPI.getIdToken()) {
      try {
        state.authenticated = true;
        await loadBootstrap();
        return;
      } catch (err) {
        window.AppAPI.setIdToken('');
        state.authenticated = false;
      }
    }
    renderLoginScreen();
  }

  function renderLoginScreen(errMsg) {
    const app = document.getElementById('app');
    const cfg = window.APP_CONFIG;
    app.innerHTML = `
      <header class="topbar">
        <div class="topbar-inner">
          <div>
            <h1 class="brand-title">${esc(cfg.APP_HEADER_TITLE)}</h1>
            <p class="brand-sub">Acceso exclusivo para el profesional</p>
          </div>
          <button type="button" class="btn btn-sm" id="btn-toggle-oled">${state.oled ? 'Modo claro' : 'Modo OLED'}</button>
        </div>
      </header>
      <main class="container">
        <div class="card auth-box">
          <span class="badge badge-primary" style="margin-bottom:10px;">Panel Privado</span>
          <h2 class="card-title" style="font-size:1.2rem;">Ingresá con tu cuenta de Google</h2>
          <p class="card-desc">Solo la cuenta autorizada en tu planilla de Google Sheets puede ver pacientes, respuestas y gráficos.</p>
          ${errMsg ? `<div class="alert-banner alert-danger" style="margin-top:14px;text-align:left;">${esc(errMsg)}</div>` : ''}
          <div id="gsi-btn-slot" style="display:flex;justify-content:center;margin:22px 0 10px;"></div>
          ${!cfg.GOOGLE_CLIENT_ID ? `<p class="small muted">Falta configurar <code>GOOGLE_CLIENT_ID</code> en <code>config.js</code>.</p>` : ''}
        </div>
      </main>
    `;
    document.getElementById('btn-toggle-oled').addEventListener('click', () => {
      state.oled = !state.oled;
      applyTheme();
      renderLoginScreen(errMsg);
    });

    if (cfg.GOOGLE_CLIENT_ID) {
      waitForGsi(() => {
        window.google.accounts.id.initialize({
          client_id: cfg.GOOGLE_CLIENT_ID,
          callback: async (resp) => {
            window.AppAPI.setIdToken(resp.credential);
            state.authenticated = true;
            try {
              await loadBootstrap();
            } catch (e) {
              window.AppAPI.setIdToken('');
              state.authenticated = false;
              renderLoginScreen(e.message);
            }
          }
        });
        window.google.accounts.id.renderButton(document.getElementById('gsi-btn-slot'), {
          theme: state.oled ? 'filled_black' : 'outline',
          size: 'large',
          text: 'signin_with',
          locale: 'es'
        });
      });
    }
  }

  function waitForGsi(cb, tries) {
    const t = tries || 0;
    if (window.google && window.google.accounts && window.google.accounts.id) return cb();
    if (t > 40) return;
    setTimeout(() => waitForGsi(cb, t + 1), 150);
  }

  async function loadBootstrap() {
    const app = document.getElementById('app');
    app.innerHTML = `<div class="boot-screen"><div class="spinner"></div><p>Sincronizando datos clínicos...</p></div>`;
    const res = await window.AppAPI.clinicianBootstrap();
    state.data = {
      pacientes: res.pacientes || [],
      asignaciones: res.asignaciones || [],
      respuestas: res.respuestas || [],
      evaluaciones_clinicas: res.evaluaciones_clinicas || [],
      catalogo: res.catalogo || [],
      vault: res.vault || null
    };
    if (!state.selectedPatientId && state.data.pacientes.length > 0) {
      state.selectedPatientId = state.data.pacientes[0].paciente_id;
    }
    renderWorkspace();
  }

  // ===========================================================================
  // RENDER PRINCIPAL DEL PANEL PROFESIONAL
  // ===========================================================================
  function renderWorkspace() {
    const app = document.getElementById('app');
    const cfg = window.APP_CONFIG;
    const filteredPatients = state.data.pacientes.filter(p => {
      const isAct = String(p.activo).toUpperCase() !== 'FALSE';
      if (!state.showArchived && !isAct) return false;
      if (!state.searchQuery.trim()) return true;
      const q = state.searchQuery.toLowerCase();
      const nm = displayPatientName(p.paciente_id).toLowerCase();
      return p.paciente_id.toLowerCase().includes(q) || nm.includes(q);
    });

    const curPatient = state.data.pacientes.find(p => p.paciente_id === state.selectedPatientId) || null;

    app.innerHTML = `
      <header class="topbar">
        <div class="topbar-inner">
          <div>
            <h1 class="brand-title">${esc(cfg.APP_HEADER_TITLE)}</h1>
            <p class="brand-sub">
              Panel profesional ${state.demoMode ? '· <strong style="color:var(--warn-text);">Modo demostración local (sin nube)</strong>' : '· Sincronizado con Google Sheets'}
            </p>
          </div>
          <div class="topbar-actions">
            <button type="button" class="btn btn-sm ${state.vaultUnlocked ? 'btn-accent' : ''}" id="btn-vault">
              ${state.vaultUnlocked ? 'Bóveda abierta' : 'Bóveda cerrada'}
            </button>
            <button type="button" class="btn btn-sm" id="btn-sync">Actualizar</button>
            <button type="button" class="btn btn-sm" id="btn-export-data">Exportar datos</button>
            <button type="button" class="btn btn-sm" id="btn-toggle-oled">${state.oled ? 'Claro' : 'OLED'}</button>
            ${!state.demoMode ? `<button type="button" class="btn btn-sm btn-ghost" id="btn-logout">Salir</button>` : ''}
          </div>
        </div>
      </header>

      <main class="container-wide">
        ${state.demoMode ? `
          <div class="alert-banner alert-warn">
            <strong>Modo demostración local:</strong> todavía no configuraste <code>SCRIPT_URL</code> en <code>config.js</code>.
            Podés probar toda la interfaz, los gráficos, la bóveda cifrada, la vista paciente (<a href="?t=demo-borrador" target="_blank">abrir borrador de prueba</a>) y el informe PDF.
          </div>` : ''}

        <div class="clinician-layout">
          <aside class="card sidebar-card">
            <div class="card-header" style="margin-bottom:8px;">
              <h2 class="card-title">Pacientes (${filteredPatients.length})</h2>
              <button type="button" class="btn btn-primary btn-sm" id="btn-new-patient">+ Nuevo</button>
            </div>
            <input type="search" class="input" id="patient-search" value="${esc(state.searchQuery)}" placeholder="Buscar por nombre o código...">
            <label style="display:flex;align-items:center;gap:6px;margin-top:8px;font-size:0.8rem;color:var(--text-muted);cursor:pointer;">
              <input type="checkbox" id="chk-archived" ${state.showArchived ? 'checked' : ''}> Mostrar archivados
            </label>
            <div class="patient-list">
              ${filteredPatients.length === 0 ? '<p class="small muted" style="padding:10px 2px;">Sin pacientes en la lista.</p>' : ''}
              ${filteredPatients.map(p => {
                const subs = state.data.respuestas.filter(r => r.paciente_id === p.paciente_id && r.fecha_envio);
                const drafts = state.data.asignaciones.filter(a => a.paciente_id === p.paciente_id && a.estado === 'Borrador');
                const hasAlert = subs.some(r => {
                  const sc = S.scoreSubmission(r);
                  return sc.phq9 && sc.phq9.alertaSeguridad;
                });
                const dispName = displayPatientName(p.paciente_id);
                return `
                  <button type="button" class="patient-item ${p.paciente_id === state.selectedPatientId ? 'active' : ''}" data-select-patient="${esc(p.paciente_id)}">
                    <span class="patient-item-name">${esc(dispName)}</span>
                    <div class="patient-item-meta">
                      <span>${esc(p.paciente_id)}</span>
                      <span>· ${subs.length} env.</span>
                      ${drafts.length ? `<span class="badge badge-warn">${drafts.length} borrador</span>` : ''}
                      ${hasAlert ? `<span class="badge badge-alert">Alerta Ítem 9</span>` : ''}
                    </div>
                  </button>`;
              }).join('')}
            </div>
          </aside>

          <section id="patient-workspace">
            ${curPatient ? renderPatientDetail(curPatient) : `
              <div class="card" style="text-align:center;padding:38px 20px;">
                <h2 class="card-title">Seleccioná un paciente o creá uno nuevo</h2>
                <p class="card-desc">Desde acá podrás asignar escalas por bloques, comparar con allegados, ver evolución longitudinal y exportar informes en PDF.</p>
              </div>`}
          </section>
        </div>
      </main>
    `;

    bindWorkspaceEvents(curPatient);
  }

  function renderPatientDetail(p) {
    const pid = p.paciente_id;
    const dispName = displayPatientName(pid);
    const asigs = state.data.asignaciones.filter(a => a.paciente_id === pid).sort((a, b) => String(b.creado_en).localeCompare(String(a.creado_en)));
    const subs = state.data.respuestas.filter(r => r.paciente_id === pid && r.fecha_envio).sort((a, b) => String(b.fecha_envio).localeCompare(String(a.fecha_envio)));
    const cgis = state.data.evaluaciones_clinicas.filter(e => e.paciente_id === pid).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));

    const curYear = new Date().getFullYear();
    const edad = p.anio_nacimiento ? (curYear - Number(p.anio_nacimiento)) : null;

    let tabContent = '';
    if (state.activeTab === 'resumen') tabContent = renderTabResumen(p, subs);
    if (state.activeTab === 'respuestas') tabContent = renderTabRespuestas(p, subs, asigs);
    if (state.activeTab === 'allegado') tabContent = renderTabAllegado(p, subs);
    if (state.activeTab === 'longitudinal') tabContent = renderTabLongitudinal(p, subs, cgis);
    if (state.activeTab === 'asignaciones') tabContent = renderTabAsignaciones(p, asigs);

    return `
      <div class="card" style="margin-bottom:14px;">
        <div class="card-header" style="margin-bottom:6px;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 class="card-title" style="font-size:1.2rem;">${esc(dispName)}</h2>
              <span class="badge badge-primary">${esc(pid)}</span>
              ${edad ? `<span class="badge">${edad} años</span>` : ''}
              ${p.sexo ? `<span class="badge">${esc(p.sexo)}</span>` : ''}
            </div>
            ${p.notas_clinicas ? `<p class="card-desc">${esc(p.notas_clinicas)}</p>` : ''}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" id="btn-edit-patient">Editar ficha</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-new-assignment">+ Asignar escalas</button>
          </div>
        </div>
      </div>

      <nav class="tabs-bar" role="tablist">
        <button type="button" class="tab-btn ${state.activeTab === 'resumen' ? 'active' : ''}" data-tab="resumen">Resumen y gráficos</button>
        <button type="button" class="tab-btn ${state.activeTab === 'respuestas' ? 'active' : ''}" data-tab="respuestas">Respuestas y comentarios (${subs.length})</button>
        <button type="button" class="tab-btn ${state.activeTab === 'allegado' ? 'active' : ''}" data-tab="allegado">Paciente vs. Allegado</button>
        <button type="button" class="tab-btn ${state.activeTab === 'longitudinal' ? 'active' : ''}" data-tab="longitudinal">Evolución longitudinal</button>
        <button type="button" class="tab-btn ${state.activeTab === 'asignaciones' ? 'active' : ''}" data-tab="asignaciones">Asignaciones y enlaces (${asigs.length})</button>
      </nav>

      ${tabContent}
    `;
  }

  // ---------------------------------------------------------------------------
  // TAB 1: RESUMEN Y GRÁFICOS
  // ---------------------------------------------------------------------------
  function renderTabResumen(p, subs) {
    if (subs.length === 0) {
      return `<div class="card"><p class="muted">Este paciente todavía no tiene cuestionarios enviados. Creá un enlace desde la pestaña <strong>Asignaciones y enlaces</strong>.</p></div>`;
    }
    const sel = subs.find(s => s.token === state.selectedSubToken) || subs[0];
    state.selectedSubToken = sel.token;
    const sc = S.scoreSubmission(sel);

    const bInf = sc.baars_infancia || sc.baars_infancia_allegado;
    const bAct = sc.baars_actual || sc.baars_actual_allegado;
    const bdefs = sc.bdefs_lf || sc.bdefs_lf_allegado;
    const bfis = sc.bfis_lf || sc.bfis_lf_allegado;
    const aci = sc.aci_cds;

    let html = `
      <div class="card">
        <div class="card-header" style="align-items:center;margin-bottom:0;">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <label class="small muted" for="sel-sub-resumen">Evaluación:</label>
            <select class="select" id="sel-sub-resumen" style="width:auto;min-width:250px;">
              ${subs.map(s => `<option value="${esc(s.token)}" ${s.token === sel.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)} · ${esc(s.rol)}${s.vinculo ? ' (' + esc(s.vinculo) + ')' : ''}</option>`).join('')}
            </select>
          </div>
          <button type="button" class="btn btn-accent btn-sm" id="btn-open-pdf-modal">Exportar informe para paciente (PDF)</button>
        </div>
      </div>
    `;

    // Alerta de seguridad PHQ-9 Ítem 9
    if (sc.phq9 && sc.phq9.alertaSeguridad) {
      html += `
        <div class="alert-banner alert-danger">
          <strong>ALERTA DE SEGURIDAD — PHQ-9 Ítem 9 (${sc.phq9.item9}/3):</strong> el paciente reportó pensamientos de muerte o autolesión. Evaluar riesgo de manera directa en entrevista.
        </div>`;
    }

    // KPIs principales (ocultando los que no se evaluaron en esta toma)
    html += `<div class="kpi-grid">`;
    if (bAct) {
      html += `
        <div class="kpi-card">
          <div class="kpi-label">Inatención actual</div>
          <div class="kpi-val">${bAct.inat.count3} / 9</div>
          <div class="kpi-sub">Bruto ${bAct.inat.sum} · ${bAct.inat.dsm5 ? 'Cumple DSM-5-TR (≥5)' : 'Bajo umbral (<5)'}</div>
        </div>
        <div class="kpi-card" style="border-top-color:var(--accent);">
          <div class="kpi-label">Hiperact. / Impulsiv.</div>
          <div class="kpi-val">${bAct.hi.count3} / 9</div>
          <div class="kpi-sub">Bruto ${bAct.hi.sum} · ${bAct.hi.dsm5 ? 'Cumple DSM-5-TR (≥5)' : 'Bajo umbral (<5)'}</div>
        </div>`;
    }
    if (bdefs) {
      html += `
        <div class="kpi-card" style="border-top-color:#4338CA;">
          <div class="kpi-label">BDEFS-LF Total</div>
          <div class="kpi-val">${bdefs.total.sum}</div>
          <div class="kpi-sub">Media ${S.formatNum(bdefs.total.avg, 2)} · ${bdefs.total.count3}/89 ítems ≥3</div>
        </div>`;
    }
    if (bfis) {
      html += `
        <div class="kpi-card" style="border-top-color:#B45309;">
          <div class="kpi-label">BFIS-LF Deterioro</div>
          <div class="kpi-val">${S.formatNum(bfis.mean, 2)} / 9</div>
          <div class="kpi-sub">${bfis.relevantCount} de ${bfis.applicable} áreas ≥5</div>
        </div>`;
    }
    if (aci) {
      html += `
        <div class="kpi-card" style="border-top-color:#0F766E;">
          <div class="kpi-label">ACI Núcleo 10 (CDS)</div>
          <div class="kpi-val">${aci.core10.sum} / 30</div>
          <div class="kpi-sub">Media ${S.formatNum(aci.core10.avg, 2)} · Total 16: ${aci.total.sum}/48</div>
        </div>`;
    }
    html += `</div>`;

    if (bAct) {
      html += `<div class="alert-banner alert-info"><strong>Presentación orientativa (DSM-5-TR):</strong> ${esc(bAct.presentacionDSM5)} · Ámbitos declarados: ${esc(bAct.ambitos)}</div>`;
    }

    // Gráficos SVG
    html += `<div class="charts-grid">`;
    if (bInf || bAct) {
      const barItems = [
        { label: 'Inatención (≥3)', a: bInf ? bInf.inat.count3 : 0, b: bAct ? bAct.inat.count3 : 0 },
        { label: 'Hip-Imp (≥3)', a: bInf ? bInf.hi.count3 : 0, b: bAct ? bAct.hi.count3 : 0 }
      ];
      if (bAct) barItems.push({ label: 'SCT / Ritmo (≥3)', a: 0, b: bAct.sct.count3 });
      html += `
        <div class="chart-box">
          <h3 class="chart-title">BAARS-IV: Infancia vs. Actualidad</h3>
          <p class="chart-sub">Conteo de síntomas presentes (puntaje 3 o 4, escala 0 a 9)</p>
          ${S.svgClusteredBars(barItems, 9, ['Infancia (5–12)', 'Actual (6 meses)'], ['#94A3B8', '#1E3A5F'])}
        </div>`;
    }
    if (bdefs) {
      html += `
        <div class="chart-box">
          <h3 class="chart-title">BDEFS-LF: Perfil de Funciones Ejecutivas</h3>
          <p class="chart-sub">Intensidad relativa normalizada en 5 dimensiones (0 % a 100 %)</p>
          ${S.svgRadar(bdefs.dimensions.map(d => ({ label: d.short, pct: d.pct })))}
        </div>`;
    }
    if (bAct && aci) {
      const compBars = [
        { label: 'TDAH Inatención', val: bAct.inat.pct, color: '#1E3A5F' },
        { label: 'TDAH Hip-Imp', val: bAct.hi.pct, color: '#3B82F6' },
        { label: 'BAARS-IV SCT', val: bAct.sct.pct, color: '#0F766E' },
        { label: 'ACI Total (16)', val: aci.total.pct, color: '#14B8A6' },
        { label: 'ACI Núcleo (10)', val: aci.core10.pct, color: '#0D9488' }
      ];
      html += `
        <div class="chart-box">
          <h3 class="chart-title">Perfil Cognitivo: TDAH vs. Desconexión (CDS)</h3>
          <p class="chart-sub">Severidad relativa sobre el rango efectivo de cada escala</p>
          ${S.svgHorizontalBars(compBars, 1, '#0F766E', '%')}
        </div>`;
    }
    if (bfis) {
      const domBars = bfis.domains
        .filter(d => d.val !== null)
        .map(d => ({ label: d.label, val: d.val, textVal: String(d.val), color: d.val >= 7 ? '#B91C1C' : (d.val >= 5 ? '#D97706' : '#0F766E') }));
      html += `
        <div class="chart-box">
          <h3 class="chart-title">BFIS-LF: Deterioro Funcional por Dominio</h3>
          <p class="chart-sub">Solo áreas aplicables (${bfis.applicable} de 15; excluye "NO") · Escala 0 a 9</p>
          ${domBars.length ? S.svgHorizontalBars(domBars, 9, '#D97706') : '<p class="small muted">Sin áreas aplicables puntuadas.</p>'}
        </div>`;
    }
    html += `</div>`;

    // Tabla de Comorbilidades (solo si se aplicó alguna)
    if (sc.phq9 || sc.gad7 || sc.mdq || sc.isi) {
      html += `
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Tamizaje de Comorbilidades y Diagnóstico Diferencial (Criterio E)</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Escala</th><th>Puntaje</th><th>Categoría / Resultado</th><th>Detalle clínico</th></tr></thead>
              <tbody>
                ${sc.phq9 ? `<tr><td><strong>PHQ-9</strong> (Depresión)</td><td>${sc.phq9.sum} / 27</td><td><span class="badge ${sc.phq9.positivo ? 'badge-alert' : 'badge-ok'}">${esc(sc.phq9.categoria)}</span></td><td>Ítem 9: ${sc.phq9.item9 ?? '—'} · Impacto: ${esc(sc.phq9.impacto)}</td></tr>` : ''}
                ${sc.gad7 ? `<tr><td><strong>GAD-7</strong> (Ansiedad)</td><td>${sc.gad7.sum} / 21</td><td><span class="badge ${sc.gad7.positivo ? 'badge-warn' : 'badge-ok'}">${esc(sc.gad7.categoria)}</span></td><td>Corte tamizaje ≥10</td></tr>` : ''}
                ${sc.mdq ? `<tr><td><strong>MDQ</strong> (Espectro bipolar)</td><td>${sc.mdq.yesCount} / 13</td><td><span class="badge ${sc.mdq.positivo ? 'badge-alert' : (sc.mdq.resultado.startsWith('Parcial') ? 'badge-warn' : 'badge-ok')}">${esc(sc.mdq.resultado)}</span></td><td>Act. Pos: ${sc.mdq.actPos}/4 · Act. Neg: ${sc.mdq.actNeg}/6 · P2: ${esc(sc.mdq.p2)} · P3: ${esc(sc.mdq.p3)} · Fam(P4): ${esc(sc.mdq.p4)}</td></tr>` : ''}
                ${sc.isi ? `<tr><td><strong>ISI</strong> (Insomnio)</td><td>${sc.isi.sum} / 28</td><td><span class="badge ${sc.isi.clinico ? 'badge-alert' : (sc.isi.tamizaje ? 'badge-warn' : 'badge-ok')}">${esc(sc.isi.categoria)}</span></td><td>Corte clínico ≥15 · Tamizaje ≥10</td></tr>` : ''}
              </tbody>
            </table>
          </div>
        </div>`;
    }

    return html;
  }

  // ---------------------------------------------------------------------------
  // TAB 2: RESPUESTAS Y COMENTARIOS (SOLO LECTURA CON DESBLOQUEO MANUAL)
  // ---------------------------------------------------------------------------
  function renderTabRespuestas(p, subs, asigs) {
    if (subs.length === 0) return `<div class="card"><p class="muted">No hay respuestas enviadas todavía.</p></div>`;
    const sel = subs.find(s => s.token === state.selectedSubToken) || subs[0];
    state.selectedSubToken = sel.token;
    const catMap = getCatalogMap();
    const comentarios = sel.comentarios || {};
    const meta = sel.metadatos || {};

    let html = `
      <div class="card">
        <div class="card-header" style="align-items:center;margin-bottom:10px;flex-wrap:wrap;">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <select class="select" id="sel-sub-detail" style="width:auto;">
              ${subs.map(s => `<option value="${esc(s.token)}" ${s.token === sel.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)} · ${esc(s.rol)}${s.vinculo ? ' (' + esc(s.vinculo) + ')' : ''}</option>`).join('')}
            </select>
            <select class="select" id="sel-detail-filter" style="width:auto;">
              <option value="all" ${state.detailFilter === 'all' ? 'selected' : ''}>Todos los ítems</option>
              <option value="high" ${state.detailFilter === 'high' ? 'selected' : ''}>Solo puntuaciones altas (≥3 / ≥2 / Sí / ≥5 BFIS)</option>
              <option value="comments" ${state.detailFilter === 'comments' ? 'selected' : ''}>Solo ítems con comentarios</option>
            </select>
          </div>
          <button type="button" class="btn btn-sm" id="btn-reopen-sub" data-token="${esc(sel.token)}">Desbloquear borrador</button>
        </div>
        <p class="small muted">
          Registro bloqueado en solo lectura · Enviado el ${S.formatDateAR(sel.fecha_envio)}
          ${meta.motivo_omision ? ` · <strong>Motivo de omisión:</strong> ${esc(meta.motivo_omision)}` : ''}
        </p>
        ${comentarios._general ? `<div class="card-subtle" style="margin-top:10px;"><strong>Comentario general:</strong> ${esc(comentarios._general)}</div>` : ''}
      </div>
    `;

    Object.keys(sel.respuestas || {}).forEach(sid => {
      const scaleDef = catMap[sid] && catMap[sid].definicion;
      const scaleResp = sel.respuestas[sid] || {};
      const ver = (sel.versiones && sel.versiones[sid]) || '1.0';
      const rows = [];

      if (scaleDef && scaleDef.blocks) {
        scaleDef.blocks.forEach(b => {
          b.items.forEach(it => {
            const val = scaleResp[it.id];
            const comm = comentarios[sid + '.' + it.id] || '';
            const isHigh = isHighValue(sid, val);
            if (state.detailFilter === 'high' && !isHigh) return;
            if (state.detailFilter === 'comments' && !comm) return;
            rows.push({ num: it.num, text: it.text, val: val ?? '—', comm, isHigh });
          });
        });
      }

      html += `
        <div class="card">
          <div class="card-header" style="margin-bottom:8px;">
            <h3 class="card-title">${esc(scaleDef ? scaleDef.titulo : sid)}</h3>
            <span class="badge">v${esc(ver)}</span>
          </div>
          ${rows.length === 0 ? '<p class="small muted">Ningún ítem coincide con el filtro actual.</p>' : `
            <div class="table-wrap"><table class="data-table">
              <thead><tr><th style="width:46px;">N.º</th><th>Ítem</th><th style="width:90px;">Valor</th><th>Comentario</th></tr></thead>
              <tbody>
                ${rows.map(r => `<tr>
                  <td>${r.num}</td>
                  <td>${esc(r.text)}</td>
                  <td><span class="badge ${r.isHigh ? 'badge-warn' : ''}">${esc(r.val)}</span></td>
                  <td class="small muted">${esc(r.comm || '—')}</td>
                </tr>`).join('')}
              </tbody>
            </table></div>`}
        </div>`;
    });
    return html;
  }

  function isHighValue(sid, val) {
    if (val === undefined || val === null || val === '') return false;
    if (sid === 'mdq') return val === 'Sí';
    if (sid.startsWith('bfis')) return Number(val) >= 5;
    if (sid === 'aci_cds' || sid === 'gad7' || sid === 'phq9') return Number(val) >= 2;
    return Number(val) >= 3;
  }

  // ---------------------------------------------------------------------------
  // TAB 3: CONTRASTE PACIENTE vs. ALLEGADO
  // ---------------------------------------------------------------------------
  function renderTabAllegado(p, subs) {
    const pacSubs = subs.filter(s => s.rol === 'Paciente');
    const infSubs = subs.filter(s => s.rol === 'Allegado');
    if (pacSubs.length === 0 || infSubs.length === 0) {
      return `
        <div class="card">
          <h3 class="card-title">Contraste Paciente vs. Allegado / Familiar</h3>
          <p class="card-desc">Para habilitar esta comparativa necesitás al menos una evaluación enviada por el paciente (${pacSubs.length}) y una enviada por un allegado (${infSubs.length}).</p>
          <p class="small muted" style="margin-top:8px;">Podés generar un enlace para un familiar o pareja desde la pestaña <strong>Asignaciones y enlaces</strong> eligiendo rol <strong>Allegado</strong>.</p>
        </div>`;
    }

    const selP = pacSubs.find(s => s.token === state.comparePacToken) || pacSubs[0];
    const selI = infSubs.find(s => s.token === state.compareInfToken) || infSubs[0];
    state.comparePacToken = selP.token;
    state.compareInfToken = selI.token;

    const compRows = S.comparePatientVsInformant(selP, selI);
    const maxScaleForChart = compRows.every(r => r.max <= 9) ? 9 : 9;

    return `
      <div class="card">
        <div class="form-grid">
          <div class="field" style="margin-bottom:0;">
            <label>Evaluación del Paciente</label>
            <select class="select" id="sel-comp-pac">
              ${pacSubs.map(s => `<option value="${esc(s.token)}" ${s.token === selP.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)}</option>`).join('')}
            </select>
          </div>
          <div class="field" style="margin-bottom:0;">
            <label>Evaluación del Allegado</label>
            <select class="select" id="sel-comp-inf">
              ${infSubs.map(s => `<option value="${esc(s.token)}" ${s.token === selI.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)} · ${esc(s.vinculo || 'Allegado')}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>

      ${compRows.length === 0 ? '<div class="card"><p class="muted">Las dos evaluaciones seleccionadas no comparten escalas equivalentes (BAARS-IV, BDEFS-LF o BFIS-LF).</p></div>' : `
        <div class="charts-grid">
          <div class="chart-box">
            <h3 class="chart-title">Comparativa visual: Paciente vs. ${esc(selI.vinculo || 'Allegado')}</h3>
            <p class="chart-sub">Síntomas frecuentes (0–9) y promedios comparados</p>
            ${S.svgClusteredBars(
              compRows.filter(r => r.max === 9).map(r => ({ label: r.label, a: r.pac, b: r.inf, isDecimal: r.isDecimal })),
              maxScaleForChart,
              ['Paciente', selI.vinculo || 'Allegado'],
              ['#1E3A5F', '#D97706']
            )}
          </div>
          ${compRows.some(r => r.max === 4) ? `
            <div class="chart-box">
              <h3 class="chart-title">BDEFS-LF: Paciente vs. ${esc(selI.vinculo || 'Allegado')}</h3>
              <p class="chart-sub">Media por dimensión ejecutiva (escala 1 a 4)</p>
              ${S.svgClusteredBars(
                compRows.filter(r => r.max === 4).map(r => ({ label: r.label, a: r.pac, b: r.inf, isDecimal: true })),
                4,
                ['Paciente', selI.vinculo || 'Allegado'],
                ['#1E3A5F', '#D97706']
              )}
            </div>` : ''}
        </div>

        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Tabla de concordancia y discrepancias</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Escala</th><th>Indicador</th><th>Paciente</th><th>${esc(selI.vinculo || 'Allegado')}</th><th>Diferencia (Pac − All)</th><th>Lectura</th></tr></thead>
              <tbody>
                ${compRows.map(r => {
                  const pTxt = r.isDecimal ? S.formatNum(r.pac, 2) : r.pac;
                  const iTxt = r.isDecimal ? S.formatNum(r.inf, 2) : r.inf;
                  const dTxt = (r.delta > 0 ? '+' : '') + (r.isDecimal ? S.formatNum(r.delta, 2) : r.delta);
                  const notable = r.isDecimal ? Math.abs(r.delta) >= 0.7 : Math.abs(r.delta) >= 2;
                  const note = !notable ? 'Concordante' : (r.delta < 0 ? 'Allegado observa mayor intensidad' : 'Paciente percibe mayor intensidad');
                  return `<tr>
                    <td class="small muted">${esc(r.group)}</td>
                    <td><strong>${esc(r.label)}</strong></td>
                    <td>${pTxt}</td>
                    <td>${iTxt}</td>
                    <td><span class="badge ${notable ? 'badge-warn' : 'badge-ok'}">${dTxt}</span></td>
                    <td class="small muted">${note}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `}
    `;
  }

  // ---------------------------------------------------------------------------
  // TAB 4: EVOLUCIÓN LONGITUDINAL + CGI-S / CGI-I
  // ---------------------------------------------------------------------------
  function renderTabLongitudinal(p, subs, cgis) {
    const metrics = [
      { k: 'baars_inat',  l: 'BAARS-IV Actual — Inatención (9–36)', max: 36 },
      { k: 'baars_hi',    l: 'BAARS-IV Actual — Hip-Imp (9–36)', max: 36 },
      { k: 'baars_sct',   l: 'BAARS-IV Actual — SCT (9–36)', max: 36 },
      { k: 'bdefs_total', l: 'BDEFS-LF — Puntaje Total (89–356)', max: 356 },
      { k: 'bfis_mean',   l: 'BFIS-LF — Deterioro Medio (0–9)', max: 9 },
      { k: 'aci_core',    l: 'ACI — Núcleo CDS 10 ítems (0–30)', max: 30 },
      { k: 'gad7',        l: 'GAD-7 — Ansiedad (0–21)', max: 21 },
      { k: 'isi',         l: 'ISI — Insomnio (0–28)', max: 28 },
      { k: 'phq9',        l: 'PHQ-9 — Depresión (0–27)', max: 27 },
      { k: 'cgi_s',       l: 'CGI-S — Gravedad Clínica (1–7)', max: 7 },
      { k: 'cgi_i',       l: 'CGI-I — Mejoría Clínica (1–7)', max: 7 }
    ];
    const curM = metrics.find(m => m.k === state.longMetric) || metrics[0];
    const pts = S.buildLongitudinalSeries(subs, cgis, curM.k);

    return `
      <div class="card">
        <div class="card-header" style="align-items:center;flex-wrap:wrap;">
          <div>
            <h3 class="card-title">Curva evolutiva en el tiempo</h3>
            <p class="card-desc">Comparación automática de todas las tomas fechadas del paciente</p>
          </div>
          <select class="select" id="sel-long-metric" style="width:auto;min-width:270px;">
            ${metrics.map(m => `<option value="${m.k}" ${m.k === curM.k ? 'selected' : ''}>${esc(m.l)}</option>`).join('')}
          </select>
        </div>
        <div style="margin-top:8px;">
          ${S.svgLineChart(pts, curM.max, curM.l)}
        </div>
        ${pts.length > 0 ? `
          <div class="table-wrap" style="margin-top:12px;">
            <table class="data-table">
              <thead><tr><th>Fecha</th><th>Valor</th><th>Cambio vs. anterior</th><th>Cambio vs. basal</th></tr></thead>
              <tbody>
                ${pts.map((pt, i) => {
                  const dPrev = i > 0 ? pt.val - pts[i - 1].val : null;
                  const dBase = i > 0 ? pt.val - pts[0].val : null;
                  const fmtD = d => d === null ? '—' : ((d > 0 ? '+' : '') + S.formatNum(d, d % 1 === 0 ? 0 : 2));
                  return `<tr>
                    <td>${S.formatDateAR(pt.date)}</td>
                    <td><strong>${S.formatNum(pt.val, pt.val % 1 === 0 ? 0 : 2)}</strong></td>
                    <td>${fmtD(dPrev)}</td>
                    <td>${fmtD(dBase)}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>` : ''}
      </div>

      <div class="card">
        <h3 class="card-title" style="margin-bottom:8px;">Impresión Clínica Global (CGI-S / CGI-I) — Registro del profesional</h3>
        <div class="form-grid">
          <div class="field">
            <label>Fecha</label>
            <input type="date" class="input" id="cgi-date" value="${new Date().toISOString().slice(0, 10)}">
          </div>
          <div class="field">
            <label>CGI-S (Gravedad)</label>
            <select class="select" id="cgi-s">
              <option value="">Sin indicar</option>
              ${Object.entries(S.CGI_S_LABELS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>CGI-I (Mejoría)</label>
            <select class="select" id="cgi-i">
              <option value="">No aplica / Primera consulta</option>
              ${Object.entries(S.CGI_I_LABELS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label>Observación breve (opcional)</label>
          <input type="text" class="input" id="cgi-notes" placeholder="Ej.: ajuste de dosis, mejoría en organización laboral...">
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-save-cgi">Guardar registro CGI</button>

        ${cgis.length > 0 ? `
          <hr class="divider">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Fecha</th><th>CGI-S</th><th>CGI-I</th><th>Observación</th><th></th></tr></thead>
              <tbody>
                ${cgis.map(e => `<tr>
                  <td>${S.formatDateAR(e.fecha)}</td>
                  <td>${e.cgi_s ? esc(S.CGI_S_LABELS[e.cgi_s] || e.cgi_s) : '—'}</td>
                  <td>${e.cgi_i ? esc(S.CGI_I_LABELS[e.cgi_i] || e.cgi_i) : '—'}</td>
                  <td class="small muted">${esc(e.notas || '—')}</td>
                  <td><button type="button" class="btn btn-ghost btn-sm" data-del-cgi="${esc(e.eval_id)}">Quitar</button></td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>` : ''}
      </div>
    `;
  }

  // ---------------------------------------------------------------------------
  // TAB 5: ASIGNACIONES Y ENLACES
  // ---------------------------------------------------------------------------
  function renderTabAsignaciones(p, asigs) {
    const baseUrl = window.location.origin + window.location.pathname;
    const catMap = getCatalogMap();
    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Enlaces asignados a ${esc(displayPatientName(p.paciente_id))}</h3>
            <p class="card-desc">Cada enlace abre únicamente las escalas que seleccionaste y se bloquea automáticamente cuando la persona lo envía.</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btn-new-asig-tab">+ Nueva asignación</button>
        </div>

        ${asigs.length === 0 ? '<p class="muted small">Todavía no creaste enlaces para este paciente.</p>' : `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Fecha</th><th>Rol</th><th>Escalas</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                ${asigs.map(a => {
                  const link = baseUrl + '?t=' + encodeURIComponent(a.token);
                  const names = (a.escalas || []).map(sid => (catMap[sid] && catMap[sid].titulo_corto) || sid).join(', ');
                  const isSent = a.estado === 'Enviado';
                  return `<tr>
                    <td class="small">${S.formatDateAR(a.creado_en)}</td>
                    <td><span class="badge ${a.rol === 'Allegado' ? 'badge-accent' : 'badge-primary'}">${esc(a.rol)}${a.vinculo ? ' · ' + esc(a.vinculo) : ''}</span></td>
                    <td class="small">${esc(names)}${a.notas_asignacion ? `<div class="muted">${esc(a.notas_asignacion)}</div>` : ''}</td>
                    <td><span class="badge ${isSent ? 'badge-ok' : 'badge-warn'}">${esc(a.estado)}</span></td>
                    <td>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${!isSent ? `
                          <button type="button" class="btn btn-sm" data-copy-link="${esc(link)}">Copiar enlace</button>
                          <button type="button" class="btn btn-sm btn-accent" data-copy-wa="${esc(link)}" data-wa-rol="${esc(a.rol)}">Mensaje WhatsApp</button>
                          <a class="btn btn-sm btn-ghost" href="${esc(link)}" target="_blank">Abrir</a>` : `
                          <button type="button" class="btn btn-sm" data-view-sub="${esc(a.token)}">Ver resultados</button>`}
                        <button type="button" class="btn btn-sm btn-danger" data-del-asig="${esc(a.token)}" data-sent="${isSent ? '1' : '0'}">Eliminar</button>
                      </div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>`}
      </div>
    `;
  }

  // ===========================================================================
  // MODALES: NUEVO/EDITAR PACIENTE, NUEVA ASIGNACIÓN, BÓVEDA CIFRADA, PDF
  // ===========================================================================
  function openPatientModal(existing) {
    const year = new Date().getFullYear();
    const prefix = window.APP_CONFIG.PATIENT_CODE_PREFIX || 'P';
    const nextNum = String(state.data.pacientes.length + 1).padStart(3, '0');
    const suggestedCode = existing ? existing.paciente_id : `${prefix}-${year}-${nextNum}`;
    const curName = existing && state.vaultMap[existing.paciente_id] ? state.vaultMap[existing.paciente_id].nombre : '';

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <h3 class="card-title">${existing ? 'Editar ficha del paciente' : 'Nuevo paciente'}</h3>
        <p class="card-desc">En Google Sheets se guarda solo el código opaco. El nombre real se cifra localmente en tu bóveda.</p>
        <div class="form-grid" style="margin-top:12px;">
          <div class="field">
            <label>Código en la nube</label>
            <input type="text" class="input" id="pm-code" value="${esc(suggestedCode)}" ${existing ? 'readonly' : ''}>
          </div>
          <div class="field">
            <label>Nombre y apellido (solo en bóveda cifrada)</label>
            <input type="text" class="input" id="pm-name" value="${esc(curName)}" placeholder="${state.vaultUnlocked ? 'Nombre completo...' : 'Desbloqueá la bóveda para guardar nombre'}" ${!state.vaultUnlocked ? 'disabled' : ''}>
          </div>
          <div class="field">
            <label>Año de nacimiento (opcional)</label>
            <input type="number" class="input" id="pm-year" value="${esc(existing ? existing.anio_nacimiento : '')}" placeholder="Ej.: 1988">
          </div>
          <div class="field">
            <label>Sexo / Género (opcional)</label>
            <select class="select" id="pm-sex">
              <option value="">Sin especificar</option>
              ${['Femenino', 'Masculino', 'Otro'].map(sx => `<option value="${sx}" ${existing && existing.sexo === sx ? 'selected' : ''}>${sx}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label>Notas clínicas generales (sin datos identificatorios)</label>
          <textarea class="textarea" id="pm-notes">${esc(existing ? existing.notas_clinicas : '')}</textarea>
        </div>
        ${existing ? `
          <label style="display:flex;align-items:center;gap:6px;font-size:0.86rem;cursor:pointer;">
            <input type="checkbox" id="pm-active" ${String(existing.activo).toUpperCase() !== 'FALSE' ? 'checked' : ''}> Paciente activo
          </label>` : ''}
        <div class="modal-actions">
          <button type="button" class="btn" id="pm-cancel">Cancelar</button>
          <button type="button" class="btn btn-primary" id="pm-save">Guardar</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#pm-cancel').addEventListener('click', () => modal.remove());
    modal.querySelector('#pm-save').addEventListener('click', async () => {
      const pid = modal.querySelector('#pm-code').value.trim();
      if (!pid) return showToast('Ingresá un código de paciente.');
      const btn = modal.querySelector('#pm-save');
      btn.disabled = true;
      btn.textContent = 'Guardando...';
      try {
        const pacObj = {
          paciente_id: pid,
          anio_nacimiento: modal.querySelector('#pm-year').value.trim(),
          sexo: modal.querySelector('#pm-sex').value,
          notas_clinicas: modal.querySelector('#pm-notes').value.trim(),
          activo: existing ? modal.querySelector('#pm-active').checked : true
        };
        await window.AppAPI.clinicianUpsertPatient(pacObj);
        if (state.vaultUnlocked) {
          const nm = modal.querySelector('#pm-name').value.trim();
          if (nm) {
            state.vaultMap[pid] = { ...(state.vaultMap[pid] || {}), nombre: nm };
            await saveEncryptedVault();
          }
        }
        state.selectedPatientId = pid;
        modal.remove();
        await loadBootstrap();
        showToast('Ficha guardada correctamente.');
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Guardar';
        showToast('Error: ' + err.message);
      }
    });
  }

  function openNewAssignmentModal(p) {
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    let rol = 'Paciente';

    function renderBody() {
      const cat = state.data.catalogo.filter(c => c.rol_destinatario === rol);
      const principales = cat.filter(c => c.activo_por_defecto);
      const opcionales = cat.filter(c => !c.activo_por_defecto);
      const groups = {};
      principales.forEach(c => {
        const g = c.grupo || 'Escalas';
        if (!groups[g]) groups[g] = [];
        groups[g].push(c);
      });

      modal.innerHTML = `
        <div class="modal-card">
          <h3 class="card-title">Nueva asignación para ${esc(displayPatientName(p.paciente_id))}</h3>
          <p class="card-desc">Seleccioná únicamente las escalas que querés enviar en esta instancia.</p>
          <div class="form-grid" style="margin-top:12px;">
            <div class="field">
              <label>Quién completa el cuestionario</label>
              <select class="select" id="na-rol">
                <option value="Paciente" ${rol === 'Paciente' ? 'selected' : ''}>Paciente</option>
                <option value="Allegado" ${rol === 'Allegado' ? 'selected' : ''}>Familiar / Allegado</option>
              </select>
            </div>
            <div class="field ${rol === 'Allegado' ? '' : 'hidden'}">
              <label>Vínculo del allegado</label>
              <select class="select" id="na-vinculo">
                <option value="Pareja">Pareja</option>
                <option value="Madre">Madre</option>
                <option value="Padre">Padre</option>
                <option value="Hermano/a">Hermano/a</option>
                <option value="Amigo/a">Amigo/a</option>
                <option value="Otro allegado">Otro allegado</option>
              </select>
            </div>
          </div>

          <div class="field">
            <label>Nota breve de contexto (opcional, visible al inicio del enlace)</label>
            <input type="text" class="input" id="na-nota" placeholder="Ej.: Evaluación inicial · Control a los 30 días...">
          </div>

          <div style="margin-top:8px;">
            ${Object.entries(groups).map(([gName, items]) => `
              <div class="scale-check-group">
                <p class="scale-check-group-title">${esc(gName)}</p>
                ${items.map(c => `
                  <label class="scale-check-item">
                    <input type="checkbox" class="na-scale-chk" value="${esc(c.scale_id)}">
                    <span><strong>${esc(c.titulo_corto)}</strong><br><span class="small muted">${esc(c.titulo)}</span></span>
                  </label>`).join('')}
              </div>`).join('')}

            ${opcionales.length > 0 ? `
              <details style="margin-top:10px;">
                <summary class="small muted" style="cursor:pointer;font-weight:600;">Otras escalas disponibles (apagadas por defecto)</summary>
                <div style="margin-top:8px;">
                  ${opcionales.map(c => `
                    <label class="scale-check-item">
                      <input type="checkbox" class="na-scale-chk" value="${esc(c.scale_id)}">
                      <span><strong>${esc(c.titulo_corto)}</strong><br><span class="small muted">${esc(c.titulo)}</span></span>
                    </label>`).join('')}
                </div>
              </details>` : ''}
          </div>

          <div class="modal-actions">
            <button type="button" class="btn" id="na-cancel">Cancelar</button>
            <button type="button" class="btn btn-primary" id="na-create">Generar enlace</button>
          </div>
        </div>
      `;

      modal.querySelector('#na-rol').addEventListener('change', (e) => {
        rol = e.target.value;
        renderBody();
      });
      modal.querySelector('#na-cancel').addEventListener('click', () => modal.remove());
      modal.querySelector('#na-create').addEventListener('click', async () => {
        const chosen = Array.from(modal.querySelectorAll('.na-scale-chk:checked')).map(c => c.value);
        if (chosen.length === 0) return showToast('Seleccioná al menos una escala.');
        const btn = modal.querySelector('#na-create');
        btn.disabled = true;
        btn.textContent = 'Generando...';
        try {
          const vinculo = rol === 'Allegado' ? modal.querySelector('#na-vinculo').value : '';
          const notas = modal.querySelector('#na-nota').value.trim();
          await window.AppAPI.clinicianCreateAssignment({
            paciente_id: p.paciente_id,
            rol,
            vinculo,
            escalas: chosen,
            notas_asignacion: notas
          });
          modal.remove();
          state.activeTab = 'asignaciones';
          await loadBootstrap();
          showToast('Enlace creado correctamente.');
        } catch (err) {
          btn.disabled = false;
          btn.textContent = 'Generar enlace';
          showToast('Error: ' + err.message);
        }
      });
    }

    document.body.appendChild(modal);
    renderBody();
  }

  function openVaultModal() {
    const hasCloudVault = !!(state.data.vault && state.data.vault.payload_cifrado);
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <h3 class="card-title">Bóveda cifrada de identidades (AES-GCM 256)</h3>
        <p class="card-desc">
          Asocia cada código (<code>P-2026-001</code>) con el nombre real del paciente. Los nombres se cifran en tu navegador antes de sincronizarse con tus otros dispositivos: en Google Sheets solo se guarda un bloque ilegible.
        </p>

        ${state.vaultUnlocked ? `
          <div class="alert-banner alert-info" style="margin-top:12px;">
            Bóveda desbloqueada en esta sesión (${Object.keys(state.vaultMap).length} nombres guardados).
          </div>
          <div class="modal-actions" style="justify-content:space-between;">
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm" id="v-export">Respaldo JSON</button>
              <label class="btn btn-sm" style="cursor:pointer;">Importar JSON<input type="file" id="v-import" accept=".json" class="hidden"></label>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm btn-danger" id="v-lock">Bloquear ahora</button>
              <button type="button" class="btn btn-sm" id="v-close">Cerrar</button>
            </div>
          </div>
        ` : `
          <div class="field" style="margin-top:14px;">
            <label>${hasCloudVault ? 'Ingresá tu frase clave para desbloquear la bóveda sincronizada' : 'Creá una frase clave personal para activar la bóveda cifrada'}</label>
            <input type="password" class="input" id="v-pass" placeholder="Frase clave personal...">
          </div>
          ${!hasCloudVault ? `
            <div class="field">
              <label>Confirmá la frase clave</label>
              <input type="password" class="input" id="v-pass2" placeholder="Repetí tu frase clave...">
            </div>` : ''}
          <p class="small muted">Importante: si olvidás la frase clave, no existe recuperación automática. Recordá bajar un respaldo JSON periódicamente.</p>
          <div class="modal-actions">
            <button type="button" class="btn" id="v-close">Cancelar</button>
            <button type="button" class="btn btn-primary" id="v-unlock">${hasCloudVault ? 'Desbloquear' : 'Crear y activar bóveda'}</button>
          </div>
        `}
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#v-close').addEventListener('click', () => modal.remove());

    if (state.vaultUnlocked) {
      modal.querySelector('#v-lock').addEventListener('click', () => {
        state.vaultUnlocked = false;
        state.vaultPassphrase = '';
        state.vaultMap = {};
        modal.remove();
        renderWorkspace();
        showToast('Bóveda bloqueada.');
      });
      modal.querySelector('#v-export').addEventListener('click', () => {
        downloadFile('boveda-identidades-respaldo.json', JSON.stringify({ exportedAt: new Date().toISOString(), names: state.vaultMap }, null, 2), 'application/json');
      });
      modal.querySelector('#v-import').addEventListener('change', async (ev) => {
        const file = ev.target.files[0];
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          state.vaultMap = { ...state.vaultMap, ...(parsed.names || parsed) };
          await saveEncryptedVault();
          modal.remove();
          renderWorkspace();
          showToast('Nombres importados y sincronizados en la bóveda cifrada.');
        } catch (e) {
          showToast('Archivo JSON inválido.');
        }
      });
    } else {
      modal.querySelector('#v-unlock').addEventListener('click', async () => {
        const pass = modal.querySelector('#v-pass').value;
        if (!pass || pass.length < 6) return showToast('Usá una frase clave de al menos 6 caracteres.');
        try {
          if (hasCloudVault) {
            const plain = await window.AppAPI.VaultCrypto.decrypt(state.data.vault.payload_cifrado, pass);
            state.vaultMap = (plain && plain.names) || {};
            state.vaultPassphrase = pass;
            state.vaultUnlocked = true;
            modal.remove();
            renderWorkspace();
            showToast('Bóveda desbloqueada correctamente.');
          } else {
            const pass2 = modal.querySelector('#v-pass2').value;
            if (pass !== pass2) return showToast('Las frases clave no coinciden.');
            state.vaultPassphrase = pass;
            state.vaultMap = {};
            state.vaultUnlocked = true;
            await saveEncryptedVault();
            modal.remove();
            renderWorkspace();
            showToast('Bóveda cifrada activada y sincronizada.');
          }
        } catch (err) {
          showToast('Frase clave incorrecta.');
        }
      });
    }
  }

  async function saveEncryptedVault() {
    if (!state.vaultUnlocked || !state.vaultPassphrase) return;
    const payload = await window.AppAPI.VaultCrypto.encrypt({ v: 1, names: state.vaultMap }, state.vaultPassphrase);
    const res = await window.AppAPI.clinicianSaveVault(payload);
    state.data.vault = { payload_cifrado: payload, actualizado_en: res.actualizado_en };
  }

  // ===========================================================================
  // INFORME EXPORTABLE PARA ENTREGAR AL PACIENTE (PDF / IMPRIMIR)
  // ===========================================================================
  function openPatientReportModal(p, sub) {
    const sc = S.scoreSubmission(sub);
    const available = [];
    if (sc.baars_infancia || sc.baars_actual) available.push({ key: 'baars', label: 'Atención, inquietud e impulsividad (BAARS-IV)', checked: true });
    if (sc.bdefs_lf) available.push({ key: 'bdefs', label: 'Mapa de funciones ejecutivas (BDEFS-LF)', checked: true });
    if (sc.bfis_lf) available.push({ key: 'bfis', label: 'Impacto en actividades cotidianas (BFIS-LF)', checked: true });
    if (sc.aci_cds) available.push({ key: 'aci', label: 'Ritmo cognitivo y desconexión mental (ACI)', checked: true });
    if (sc.gad7 || sc.isi) available.push({ key: 'comorb_leve', label: 'Ansiedad y descanso (GAD-7 / ISI)', checked: false });

    const hasRealName = state.vaultUnlocked && state.vaultMap[p.paciente_id] && state.vaultMap[p.paciente_id].nombre;
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <h3 class="card-title">Exportar informe visual para el paciente (PDF)</h3>
        <p class="card-desc">Elegí qué secciones incluir y sumá tus observaciones clínicas antes de guardar como PDF o imprimir.</p>

        <div class="field" style="margin-top:12px;">
          <label>Identificación en el encabezado del PDF</label>
          <select class="select" id="rep-ident">
            ${hasRealName ? `<option value="name">Nombre real (${esc(state.vaultMap[p.paciente_id].nombre)})</option>` : ''}
            <option value="code">Solo código (${esc(p.paciente_id)})</option>
          </select>
        </div>

        <div class="scale-check-group">
          <p class="scale-check-group-title">Secciones a incluir en la devolución</p>
          ${available.map(a => `
            <label class="scale-check-item">
              <input type="checkbox" class="rep-sec-chk" value="${a.key}" ${a.checked ? 'checked' : ''}>
              <span>${esc(a.label)}</span>
            </label>`).join('')}
        </div>

        <div class="field">
          <label>Observaciones clínicas y acuerdos (aparece en el informe)</label>
          <textarea class="textarea" id="rep-notes" placeholder="Ej.: Principales áreas de fortaleza, puntos a trabajar en las próximas semanas, pautas de seguimiento..."></textarea>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn" id="rep-cancel">Cancelar</button>
          <button type="button" class="btn btn-primary" id="rep-print">Generar PDF / Imprimir</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#rep-cancel').addEventListener('click', () => modal.remove());
    modal.querySelector('#rep-print').addEventListener('click', () => {
      const secs = Array.from(modal.querySelectorAll('.rep-sec-chk:checked')).map(c => c.value);
      const identMode = modal.querySelector('#rep-ident').value;
      const notes = modal.querySelector('#rep-notes').value.trim();
      const identText = identMode === 'name' && hasRealName ? state.vaultMap[p.paciente_id].nombre : p.paciente_id;
      buildPrintReport(identText, sub, sc, secs, notes);
      modal.remove();
      setTimeout(() => window.print(), 120);
    });
  }

  function buildPrintReport(identText, sub, sc, secs, clinicalNotes) {
    const cfg = window.APP_CONFIG;
    const container = document.getElementById('print-report');
    const bInf = sc.baars_infancia;
    const bAct = sc.baars_actual;
    const bdefs = sc.bdefs_lf;
    const bfis = sc.bfis_lf;
    const aci = sc.aci_cds;

    let kpis = '';
    if (secs.includes('baars') && bAct) {
      kpis += `<div class="print-kpi"><div class="pk-l">Atención actual</div><div class="pk-v">${bAct.inat.count3} / 9</div><div class="pk-s">${bAct.inat.dsm5 ? 'Elevado (ref. ≥5)' : 'Por debajo de 5'}</div></div>`;
      kpis += `<div class="print-kpi"><div class="pk-l">Inquietud / Impulsiv.</div><div class="pk-v">${bAct.hi.count3} / 9</div><div class="pk-s">${bAct.hi.dsm5 ? 'Elevado (ref. ≥5)' : 'Por debajo de 5'}</div></div>`;
    }
    if (secs.includes('bdefs') && bdefs) {
      kpis += `<div class="print-kpi"><div class="pk-l">Funciones ejecutivas</div><div class="pk-v">${S.formatPct(bdefs.total.pct)}</div><div class="pk-s">Intensidad global</div></div>`;
    }
    if (secs.includes('bfis') && bfis) {
      kpis += `<div class="print-kpi"><div class="pk-l">Impacto cotidiano</div><div class="pk-v">${S.formatNum(bfis.mean, 1)} / 9</div><div class="pk-s">${bfis.relevantCount} áreas relevantes</div></div>`;
    }

    let body = `
      <div class="print-header">
        <h1>${esc(cfg.APP_HEADER_TITLE)}</h1>
        <p>Resumen visual de devolución clínica</p>
      </div>
      <div class="print-meta">
        <span><strong>Paciente:</strong> ${esc(identText)}</span>
        <span><strong>Fecha de evaluación:</strong> ${S.formatDateAR(sub.fecha_envio)}</span>
      </div>
      ${kpis ? `<div class="print-kpis">${kpis}</div>` : ''}
    `;

    if (secs.includes('baars') || secs.includes('bdefs')) {
      body += `<div class="print-section"><div class="print-charts-2">`;
      if (secs.includes('baars') && (bInf || bAct)) {
        const items = [
          { label: 'Falta de atención', a: bInf ? bInf.inat.count3 : 0, b: bAct ? bAct.inat.count3 : 0 },
          { label: 'Inquietud e impulsividad', a: bInf ? bInf.hi.count3 : 0, b: bAct ? bAct.hi.count3 : 0 }
        ];
        body += `<div class="print-chart-card"><h2>1. Evolución: Infancia vs. Actualidad</h2>${S.svgClusteredBars(items, 9, ['Infancia (5–12 años)', 'Últimos 6 meses'], ['#94A3B8', '#1E3A5F'])}</div>`;
      }
      if (secs.includes('bdefs') && bdefs) {
        body += `<div class="print-chart-card"><h2>2. Mapa de Funciones Ejecutivas</h2>${S.svgRadar(bdefs.dimensions.map(d => ({ label: d.short, pct: d.pct })))}</div>`;
      }
      body += `</div></div>`;
    }

    if (secs.includes('bdefs') && bdefs) {
      const descMap = {
        tiempo: 'Calcular plazos, planificar y evitar dejar tareas para último momento.',
        org: 'Ordenar ideas, priorizar tareas y sostener el hilo al leer o explicar.',
        autocontrol: 'Esperar, pensar antes de actuar y frenar respuestas rápidas.',
        motivacion: 'Iniciar tareas exigentes y sostener el esfuerzo sin recompensa inmediata.',
        emocion: 'Regular la frustración, calmarse y manejar reacciones intensas.'
      };
      body += `
        <div class="print-section">
          <h2>Qué significa cada función ejecutiva en la rutina diaria</h2>
          <table class="data-table">
            <thead><tr><th>Dimensión</th><th>Cómo se refleja en el día a día</th><th>Intensidad</th></tr></thead>
            <tbody>
              ${bdefs.dimensions.map(d => `<tr><td><strong>${esc(d.label)}</strong></td><td>${esc(descMap[d.key] || '')}</td><td><strong>${S.formatPct(d.pct)}</strong></td></tr>`).join('')}
              ${secs.includes('aci') && aci ? `<tr><td><strong>Desconexión mental (ACI)</strong></td><td>Quedarse ausente, soñar despierto o sentir la mente nublada.</td><td><strong>${S.formatPct(aci.core10.pct)}</strong></td></tr>` : ''}
            </tbody>
          </table>
        </div>`;
    }

    if (secs.includes('bfis') && bfis) {
      const domBars = bfis.domains.filter(d => d.val !== null).map(d => ({
        label: d.label, val: d.val, textVal: String(d.val),
        color: d.val >= 7 ? '#B91C1C' : (d.val >= 5 ? '#D97706' : '#0F766E')
      }));
      if (domBars.length) {
        body += `
          <div class="print-section">
            <h2>Impacto en áreas de la vida cotidiana (escala 0 a 9)</h2>
            <div class="print-chart-card">${S.svgHorizontalBars(domBars, 9, '#D97706')}</div>
          </div>`;
      }
    }

    if (secs.includes('comorb_leve') && (sc.gad7 || sc.isi)) {
      body += `
        <div class="print-section">
          <h2>Otros factores que influyen en la atención</h2>
          <table class="data-table">
            <tbody>
              ${sc.gad7 ? `<tr><td><strong>Ansiedad (GAD-7)</strong></td><td>${sc.gad7.sum} / 21</td><td>${esc(sc.gad7.categoria)}</td></tr>` : ''}
              ${sc.isi ? `<tr><td><strong>Calidad del descanso (ISI)</strong></td><td>${sc.isi.sum} / 28</td><td>${esc(sc.isi.categoria)}</td></tr>` : ''}
            </tbody>
          </table>
        </div>`;
    }

    if (clinicalNotes) {
      body += `
        <div class="print-section">
          <h2>Observaciones y acuerdos de la consulta</h2>
          <div class="print-notes">${esc(clinicalNotes)}</div>
        </div>`;
    }

    body += `
      <div class="print-footer">
        <strong>Cómo leer este resumen:</strong> estos gráficos sintetizan tus propias respuestas para facilitar la conversación en consulta. Los cuestionarios son una herramienta complementaria y no constituyen un diagnóstico por sí solos: la evaluación clínica integra tu historia personal, la entrevista médica y factores como el descanso, el estrés o el estado de ánimo.
      </div>`;

    container.innerHTML = body;
  }

  // ===========================================================================
  // EXPORTACIÓN CSV / JSON
  // ===========================================================================
  function openExportDataModal() {
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <h3 class="card-title">Exportar base de datos</h3>
        <p class="card-desc">Los archivos exportados utilizan únicamente códigos de paciente (sin nombres reales de la bóveda).</p>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px;">
          <button type="button" class="btn btn-primary" id="ex-csv">Descargar tabla resumen en CSV (Excel / SPSS / R)</button>
          <button type="button" class="btn" id="ex-json">Descargar respaldo completo en JSON (incluye respuestas crudas)</button>
        </div>
        <div class="modal-actions"><button type="button" class="btn btn-ghost" id="ex-close">Cerrar</button></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#ex-close').addEventListener('click', () => modal.remove());
    modal.querySelector('#ex-json').addEventListener('click', () => {
      downloadFile('escalas-clinicas-respaldo-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(state.data, null, 2), 'application/json');
      modal.remove();
    });
    modal.querySelector('#ex-csv').addEventListener('click', () => {
      const headers = ['paciente_id', 'fecha_envio', 'rol', 'vinculo', 'baars_inf_inat_c3', 'baars_inf_hi_c3', 'baars_act_inat_bruto', 'baars_act_inat_c3', 'baars_act_hi_bruto', 'baars_act_hi_c3', 'baars_sct_bruto', 'bdefs_total', 'bfis_media', 'aci_total16', 'aci_nucleo10', 'gad7', 'mdq_si', 'mdq_resultado', 'isi', 'phq9'];
      const lines = [headers.join(';')];
      state.data.respuestas.filter(r => r.fecha_envio).forEach(r => {
        const sc = S.scoreSubmission(r);
        const bi = sc.baars_infancia || sc.baars_infancia_allegado;
        const ba = sc.baars_actual || sc.baars_actual_allegado;
        const bd = sc.bdefs_lf || sc.bdefs_lf_allegado;
        const bf = sc.bfis_lf || sc.bfis_lf_allegado;
        const row = [
          r.paciente_id, r.fecha_envio.slice(0, 10), r.rol, r.vinculo || '',
          bi ? bi.inat.count3 : '', bi ? bi.hi.count3 : '',
          ba ? ba.inat.sum : '', ba ? ba.inat.count3 : '',
          ba ? ba.hi.sum : '', ba ? ba.hi.count3 : '', ba ? ba.sct.sum : '',
          bd ? bd.total.sum : '', bf && bf.mean !== null ? S.formatNum(bf.mean, 2) : '',
          sc.aci_cds ? sc.aci_cds.total.sum : '', sc.aci_cds ? sc.aci_cds.core10.sum : '',
          sc.gad7 ? sc.gad7.sum : '', sc.mdq ? sc.mdq.yesCount : '', sc.mdq ? sc.mdq.resultado : '',
          sc.isi ? sc.isi.sum : '', sc.phq9 ? sc.phq9.sum : ''
        ];
        lines.push(row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'));
      });
      downloadFile('escalas-clinicas-resumen-' + new Date().toISOString().slice(0, 10) + '.csv', '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
      modal.remove();
    });
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 300);
  }

  // ===========================================================================
  // EVENTOS DEL PANEL PROFESIONAL
  // ===========================================================================
  function bindWorkspaceEvents(curPatient) {
    const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };

    on('btn-toggle-oled', 'click', () => { state.oled = !state.oled; applyTheme(); renderWorkspace(); });
    on('btn-sync', 'click', () => loadBootstrap().then(() => showToast('Datos actualizados.')).catch(e => showToast(e.message)));
    on('btn-vault', 'click', () => openVaultModal());
    on('btn-export-data', 'click', () => openExportDataModal());
    on('btn-logout', 'click', () => { window.AppAPI.setIdToken(''); state.authenticated = false; state.vaultUnlocked = false; state.vaultMap = {}; renderLoginScreen(); });
    on('btn-new-patient', 'click', () => openPatientModal(null));

    on('patient-search', 'input', (e) => {
      state.searchQuery = e.target.value;
      const pos = e.target.selectionStart;
      renderWorkspace();
      const inp = document.getElementById('patient-search');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    });
    on('chk-archived', 'change', (e) => { state.showArchived = e.target.checked; renderWorkspace(); });

    document.querySelectorAll('[data-select-patient]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedPatientId = btn.getAttribute('data-select-patient');
        state.selectedSubToken = '';
        state.comparePacToken = '';
        state.compareInfToken = '';
        renderWorkspace();
      });
    });

    if (!curPatient) return;

    on('btn-edit-patient', 'click', () => openPatientModal(curPatient));
    on('btn-new-assignment', 'click', () => openNewAssignmentModal(curPatient));
    on('btn-new-asig-tab', 'click', () => openNewAssignmentModal(curPatient));

    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.getAttribute('data-tab');
        renderWorkspace();
      });
    });

    on('sel-sub-resumen', 'change', (e) => { state.selectedSubToken = e.target.value; renderWorkspace(); });
    on('sel-sub-detail', 'change', (e) => { state.selectedSubToken = e.target.value; renderWorkspace(); });
    on('sel-detail-filter', 'change', (e) => { state.detailFilter = e.target.value; renderWorkspace(); });
    on('sel-comp-pac', 'change', (e) => { state.comparePacToken = e.target.value; renderWorkspace(); });
    on('sel-comp-inf', 'change', (e) => { state.compareInfToken = e.target.value; renderWorkspace(); });
    on('sel-long-metric', 'change', (e) => { state.longMetric = e.target.value; renderWorkspace(); });

    on('btn-open-pdf-modal', 'click', () => {
      const sub = state.data.respuestas.find(r => r.token === state.selectedSubToken);
      if (sub) openPatientReportModal(curPatient, sub);
    });

    on('btn-reopen-sub', 'click', async (e) => {
      const tok = e.target.getAttribute('data-token');
      if (!confirm('¿Desbloquear esta evaluación y volverla a estado Borrador para que pueda editarse?')) return;
      await window.AppAPI.clinicianReopenAssignment(tok);
      await loadBootstrap();
      showToast('Evaluación reabierta como borrador.');
    });

    on('btn-save-cgi', 'click', async () => {
      const cgi_s = document.getElementById('cgi-s').value;
      const cgi_i = document.getElementById('cgi-i').value;
      const fecha = document.getElementById('cgi-date').value;
      const notas = document.getElementById('cgi-notes').value.trim();
      if (!cgi_s && !cgi_i) return showToast('Seleccioná CGI-S o CGI-I.');
      await window.AppAPI.clinicianSaveCgi({ paciente_id: curPatient.paciente_id, fecha, cgi_s, cgi_i, notas });
      await loadBootstrap();
      showToast('Registro CGI guardado.');
    });

    document.querySelectorAll('[data-del-cgi]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const eid = btn.getAttribute('data-del-cgi');
        const backup = state.data.evaluaciones_clinicas.find(x => x.eval_id === eid);
        await window.AppAPI.clinicianDeleteCgi(eid);
        await loadBootstrap();
        showToast('Registro CGI eliminado.', 'Deshacer', async () => {
          if (backup) {
            await window.AppAPI.clinicianSaveCgi(backup);
            await loadBootstrap();
          }
        });
      });
    });

    document.querySelectorAll('[data-copy-link]').forEach(btn => {
      btn.addEventListener('click', () => {
        navigator.clipboard.writeText(btn.getAttribute('data-copy-link')).then(() => showToast('Enlace copiado al portapapeles.'));
      });
    });

    document.querySelectorAll('[data-copy-wa]').forEach(btn => {
      btn.addEventListener('click', () => {
        const link = btn.getAttribute('data-copy-wa');
        const rol = btn.getAttribute('data-wa-rol');
        const msg = rol === 'Allegado'
          ? `Hola, te comparto este enlace para completar un cuestionario breve como allegado para la evaluación en el consultorio de Pablo Fleitas Rumak. Podés completarlo por partes y retomarlo desde el celular o la computadora con el mismo link:\n${link}`
          : `Hola, te comparto el enlace para completar las escalas de evaluación antes de la consulta. No hace falta hacerlo todo de una vez: tu avance se guarda por bloques y podés empezar en el celular y seguir en la computadora con este mismo link:\n${link}`;
        navigator.clipboard.writeText(msg).then(() => showToast('Mensaje listo para pegar en WhatsApp.'));
      });
    });

    document.querySelectorAll('[data-view-sub]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedSubToken = btn.getAttribute('data-view-sub');
        state.activeTab = 'resumen';
        renderWorkspace();
      });
    });

    document.querySelectorAll('[data-del-asig]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const tok = btn.getAttribute('data-del-asig');
        const isSent = btn.getAttribute('data-sent') === '1';
        if (isSent && !confirm('Esta evaluación ya fue enviada y contiene respuestas. ¿Querés eliminarla definitivamente?')) return;
        await window.AppAPI.clinicianDeleteAssignment(tok);
        await loadBootstrap();
        showToast('Asignación eliminada.');
      });
    });
  }

  return { init };
})();
