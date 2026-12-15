/**
 * Escalas Clínicas — Vista Paciente y Enlace Multi-Allegado (v1.4.0)
 * - Enlace compartido para allegados: pantalla breve de vínculo + etapa de conocimiento
 *   (filtra automáticamente Infancia vs. Actualidad) y genera sub_token independiente.
 * - Recuerdo en el dispositivo para retomar borrador o iniciar como otra persona.
 * - Botón "Copiar mi enlace personal" para pasar del celular a la computadora.
 * - Soporte de escalas likert_0_4 (ASRS v1.1, WURS-25) y bsds_narrative (19 frases tildables).
 * - Diseño móvil aireado sin triple barra fija.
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

  let state = {
    token: '',
    subToken: '',
    assignment: null,
    scales: [],
    flatBlocks: [],
    activeBlockKey: '',
    draft: { respuestas: {}, comentarios: {}, metadatos: {} },
    missingWarnBlocks: {},
    syncStatus: 'Listo',
    isSaving: false
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const box = document.getElementById('toast-container'); if (!box) return;
    const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = `<span>${esc(msg)}</span>`;
    box.appendChild(el); setTimeout(() => { if (el.parentNode) el.remove(); }, 3400);
  }

  function getPersonalLink() {
    const base = window.location.origin + window.location.pathname;
    if (state.assignment && state.assignment.rol === 'Allegado' && state.subToken && state.subToken !== state.token) {
      return `${base}?t=${encodeURIComponent(state.token)}&s=${encodeURIComponent(state.subToken)}`;
    }
    return `${base}?t=${encodeURIComponent(state.token)}`;
  }

  function updateBrowserUrl() {
    try {
      if (state.assignment && state.assignment.rol === 'Allegado' && state.subToken && state.subToken !== state.token) {
        const nextUrl = `${window.location.pathname}?t=${encodeURIComponent(state.token)}&s=${encodeURIComponent(state.subToken)}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch (e) {}
  }

  function getScaleOptions(sc) {
    if (Array.isArray(sc.option_labels) && sc.option_labels.length) {
      const startVal = (sc.scale_type && sc.scale_type.indexOf('likert_1_') === 0) ? 1 : 0;
      return sc.option_labels.map((l, idx) => ({ v: idx + startVal, l }));
    }
    if (sc.scale_id === 'aci_cds') return [{ v: 0, l: 'Nunca' }, { v: 1, l: 'A veces' }, { v: 2, l: 'A menudo' }, { v: 3, l: 'Muy a menudo' }];
    if (sc.scale_id === 'phq9' || sc.scale_id === 'gad7') return [{ v: 0, l: 'Nunca' }, { v: 1, l: 'Varios días' }, { v: 2, l: 'Más de la mitad' }, { v: 3, l: 'Casi todos los días' }];
    return SCALE_OPTIONS[sc.scale_type] || SCALE_OPTIONS.likert_1_4;
  }

  function isHighScore(sc, val) {
    if (val === undefined || val === null || val === '' || val === 'NO') return false;
    if (sc.scale_type === 'bsds_narrative') return Number(val) === 1;
    const n = Number(val); if (Number.isNaN(n)) return false;
    if (sc.scale_type === 'likert_1_4') return n >= 3;
    if (sc.scale_type === 'bfis_0_9_no') return n >= 5;
    if (sc.scale_type === 'likert_0_3') return n >= 2;
    if (sc.scale_type === 'likert_0_4' || sc.scale_type === 'isi_0_4' || sc.scale_type === 'custom_options') return n >= 3;
    if (sc.scale_type === 'raads_0_3') return n >= 2;
    if (sc.scale_type === 'likert_1_7') return n >= 6;
    if (sc.scale_type === 'likert_1_5') return n >= 4;
    return false;
  }

  function ensureScaleResp(scaleId) {
    if (!state.draft.respuestas[scaleId]) state.draft.respuestas[scaleId] = {};
    return state.draft.respuestas[scaleId];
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

  function computeTotalProgress() {
    let answered = 0, total = 0;
    state.flatBlocks.forEach(fb => {
      if (fb.scale.scale_type === 'bsds_narrative') {
        total += 1;
        const r = state.draft.respuestas[fb.scale.scale_id] || {};
        if (r.ajuste_global || fb.block.items.some(it => Number(r[it.id]) === 1)) answered += 1;
      } else {
        const p = countBlockProgress(fb.scale, fb.block);
        answered += p.answered; total += p.total;
      }
    });
    return { answered, total, pct: total ? Math.round((answered / total) * 100) : 0 };
  }

  function buildFlatBlocks() {
    const flat = [];
    state.scales.forEach((sc, si) => {
      const blks = sc.blocks || [];
      blks.forEach((b, bi) => {
        flat.push({ key: sc.scale_id + '__' + b.id, scaleIdx: si, blockIdx: bi, scale: sc, block: b, isLastOfScale: bi === blks.length - 1 });
      });
    });
    state.flatBlocks = flat;
    const firstPending = flat.find(fb => {
      if (fb.scale.scale_type === 'bsds_narrative') return !(state.draft.respuestas[fb.scale.scale_id] && state.draft.respuestas[fb.scale.scale_id].ajuste_global);
      return countBlockProgress(fb.scale, fb.block).missingIds.length > 0;
    });
    state.activeBlockKey = (firstPending || flat[0] || {}).key || '';
  }

  function getActiveScale() {
    const fb = state.flatBlocks.find(x => x.key === state.activeBlockKey) || state.flatBlocks[0];
    return fb ? fb.scale : null;
  }

  function updateStickyLegend(sc) {
    const box = document.getElementById('patient-sticky-legend'); if (!box || !sc) return;
    box.querySelector('.patient-sticky-title').textContent = sc.titulo || '';
    box.querySelector('.patient-sticky-inst').textContent = sc.instrucciones || '';
    const sl = box.querySelector('.patient-sticky-scale');
    if (sc.legend_text) { sl.textContent = sc.legend_text; sl.style.display = ''; } else { sl.style.display = 'none'; }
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

  async function saveDraft(remote) {
    if (remote && state.isSaving) return;
    if (remote) { state.isSaving = true; state.syncStatus = 'Guardando...'; updateFooterUI(); }
    try {
      const payload = { ...state.draft, vinculo: state.assignment ? state.assignment.vinculo : '', etapa_conocimiento: state.assignment ? state.assignment.etapa_conocimiento : 'ambas' };
      const res = await window.AppAPI.patientSaveDraft(state.token, state.subToken, payload, !remote);
      if (remote) {
        const hhmm = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
        state.syncStatus = `Guardado en la nube (${hhmm})`;
      } else {
        state.syncStatus = 'Guardado en este dispositivo';
      }
      return res;
    } catch (err) {
      state.syncStatus = 'Guardado localmente (pendiente de señal)';
      if (remote) showToast('Sin conexión: tu avance quedó respaldado en este dispositivo.');
    } finally {
      if (remote) state.isSaving = false;
      updateFooterUI();
    }
  }

  // ===========================================================================
  // PANTALLA DE BIENVENIDA MULTI-ALLEGADO
  // ===========================================================================
  function renderInformantOnboarding(asig) {
    const app = document.getElementById('app');
    const localSessions = window.AppAPI.getLocalInformantSessions(state.token).filter(s => s.status !== 'Enviado');
    const showStageChoice = asig.has_infancia && asig.has_actual;

    app.innerHTML = `
      <header class="topbar">
        <div class="topbar-inner">
          <div>
            <h1 class="brand-title">${esc(window.APP_CONFIG.APP_HEADER_TITLE)}</h1>
            <p class="brand-sub">Cuestionario para allegado / informante</p>
          </div>
        </div>
      </header>
      <main class="container">
        ${localSessions.length ? `
          <div class="card" style="border-left:4px solid var(--accent);">
            <h2 class="card-title">Tenés un cuestionario en curso en este dispositivo</h2>
            <p class="card-desc">Podés retomarlo exactamente donde lo dejaste, o iniciar uno nuevo si sos otra persona usando el mismo dispositivo.</p>
            <div style="display:grid;gap:8px;margin-top:12px;">
              ${localSessions.map(s => `
                <button type="button" class="btn btn-primary" data-resume-sub="${esc(s.sub_token)}">
                  Continuar mi cuestionario (${esc(s.vinculo)} · ${s.pct || 0}%)
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="card">
          <h2 class="card-title">${localSessions.length ? 'Completar como otra persona' : 'Antes de comenzar'}</h2>
          <p class="card-desc">
            Tus respuestas se guardan de forma privada e independiente y llegan únicamente al profesional tratante.
            Podés completar por partes tocando <strong>Guardar y continuar</strong>.
          </p>

          <div class="field" style="margin-top:16px;">
            <label>Tu relación o vínculo con la persona evaluada *</label>
            <select id="onb-rel-sel" class="select">
              <option value="">Seleccioná tu vínculo...</option>
              <option value="Pareja">Pareja / Conviviente</option>
              <option value="Madre">Madre</option>
              <option value="Padre">Padre</option>
              <option value="Hermano/a">Hermano/a</option>
              <option value="Hijo/a">Hijo/a</option>
              <option value="Amigo/a">Amigo/a cercano/a</option>
              <option value="Otro">Otro (especificar)</option>
            </select>
          </div>

          <div class="field hidden" id="onb-rel-other-wrap">
            <label>Especificá el vínculo *</label>
            <input type="text" id="onb-rel-other" class="input" placeholder="Ej.: Compañero/a de trabajo, Tía, Prima...">
          </div>

          ${showStageChoice ? `
            <div class="field" style="margin-top:12px;">
              <label>¿En qué etapa de su vida conocés a la persona? *</label>
              <p class="small muted" style="margin:0 0 8px;">Esto nos permite mostrarte solo las preguntas que realmente podés responder.</p>
              <div style="display:grid;gap:8px;">
                <label class="checkbox-pill" style="justify-content:flex-start;">
                  <input type="radio" name="onb-etapa" value="ambas" checked>
                  <span><strong>Infancia y actualidad</strong> (la conozco desde chico/a y en la actualidad)</span>
                </label>
                <label class="checkbox-pill" style="justify-content:flex-start;">
                  <input type="radio" name="onb-etapa" value="actual">
                  <span><strong>Solo actualidad (adultez)</strong> — oculta las preguntas de infancia</span>
                </label>
                <label class="checkbox-pill" style="justify-content:flex-start;">
                  <input type="radio" name="onb-etapa" value="infancia">
                  <span><strong>Solo infancia (5 a 12 años)</strong> — muestra únicamente infancia</span>
                </label>
              </div>
            </div>
          ` : ''}

          <p id="onb-err" class="small" style="color:var(--alert-text);"></p>
          <div style="margin-top:16px;">
            <button type="button" class="btn btn-primary" id="onb-start-btn" style="width:100%;">Comenzar cuestionario →</button>
          </div>
        </div>
      </main>
    `;

    document.querySelectorAll('[data-resume-sub]').forEach(btn => {
      btn.addEventListener('click', () => init(state.token, btn.getAttribute('data-resume-sub')));
    });

    const relSel = document.getElementById('onb-rel-sel'), otherWrap = document.getElementById('onb-rel-other-wrap');
    relSel.addEventListener('change', () => { otherWrap.classList.toggle('hidden', relSel.value !== 'Otro'); });

    document.getElementById('onb-start-btn').addEventListener('click', async (ev) => {
      const errEl = document.getElementById('onb-err'); errEl.textContent = '';
      let vinc = relSel.value;
      if (vinc === 'Otro') vinc = document.getElementById('onb-rel-other').value.trim();
      if (!vinc) { errEl.textContent = 'Indicá tu relación con la persona evaluada para continuar.'; return; }
      const etapaEl = document.querySelector('input[name="onb-etapa"]:checked');
      const etapa = etapaEl ? etapaEl.value : 'ambas';

      ev.target.disabled = true; ev.target.textContent = 'Preparando tus escalas...';
      try {
        const res = await window.AppAPI.informantStart(state.token, vinc, etapa);
        state.subToken = res.sub_token;
        state.assignment = res.assignment;
        state.scales = res.scales || [];
        state.draft = res.draft || { respuestas: {}, comentarios: {}, metadatos: {} };
        updateBrowserUrl();
        window.AppAPI.saveLocalInformantSession(state.token, { sub_token: state.subToken, vinculo: state.assignment.vinculo, pct: 0, status: 'Borrador', updatedAt: new Date().toISOString() });
        buildFlatBlocks();
        renderForm();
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
        <div class="small" style="font-weight:700;color:var(--primary);margin-bottom:8px;">Preguntas de cierre de ${esc(sc.titulo_corto)}</div>
        ${extras.map(ef => {
          const cur = r[ef.id];
          if (ef.type === 'checkboxes') {
            const arr = Array.isArray(cur) ? cur : (cur ? [cur] : []);
            return `<div class="field" style="margin-bottom:10px;"><label>${esc(ef.label)}</label><div class="checkbox-group">${(ef.options || []).map(opt => `<label class="checkbox-pill"><input type="checkbox" data-extra-cb="${esc(sc.scale_id)}" data-field="${esc(ef.id)}" value="${esc(opt)}" ${arr.indexOf(opt) !== -1 ? 'checked' : ''}><span>${esc(opt)}</span></label>`).join('')}</div></div>`;
          }
          if (ef.type === 'age_input') {
            const isUnk = String(cur || '') === 'No sé';
            return `<div class="field" style="margin-bottom:10px;"><label>${esc(ef.label)}</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;"><input type="number" min="2" max="90" class="input" style="max-width:130px;" data-extra-age="${esc(sc.scale_id)}" data-field="${esc(ef.id)}" value="${isUnk ? '' : esc(cur || '')}" ${isUnk ? 'disabled' : ''} placeholder="${esc(ef.placeholder || 'Ej.: 8')}">${ef.allow_unknown ? `<label class="checkbox-pill"><input type="checkbox" data-extra-age-unk="${esc(sc.scale_id)}" data-field="${esc(ef.id)}" ${isUnk ? 'checked' : ''}><span>No sé</span></label>` : ''}</div></div>`;
          }
          return `<div class="field" style="margin-bottom:10px;"><label>${esc(ef.label)}</label><select class="select" data-extra-sel="${esc(sc.scale_id)}" data-field="${esc(ef.id)}"><option value="">Seleccioná una opción...</option>${(ef.options || []).map(o => `<option value="${esc(o)}" ${cur === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
        }).join('')}
      </div>
    `;
  }

  function renderLockedScreen(enviadoEn, rol, customMsg) {
    const fecha = enviadoEn ? window.AppScoring.formatDateAR(enviadoEn) : '';
    document.getElementById('app').innerHTML = `
      <header class="topbar"><div class="topbar-inner"><div><h1 class="brand-title">${esc(window.APP_CONFIG.APP_HEADER_TITLE)}</h1><p class="brand-sub">${rol === 'Allegado' ? 'Cuestionario para allegado' : 'Evaluación clínica'}</p></div></div></header>
      <main class="container"><div class="card" style="text-align:center;padding:30px 22px;">
        <span class="badge badge-ok" style="margin-bottom:12px;">${customMsg ? 'Invitación cerrada' : 'Cuestionario enviado'}</span>
        <h2 class="card-title" style="font-size:1.25rem;">${customMsg ? 'Enlace finalizado' : 'Muchas gracias por completar las escalas'}</h2>
        <p class="card-desc" style="max-width:520px;margin:10px auto 0;">${esc(customMsg || `Tus respuestas fueron recibidas${fecha ? ' el ' + fecha : ''} y quedaron guardadas en modo de solo lectura para revisión del profesional.`)}</p>
      </div></main>`;
  }

  function renderErrorScreen(msg) {
    document.getElementById('app').innerHTML = `<main class="container"><div class="card"><h2 class="card-title">No se pudo abrir el cuestionario</h2><p class="card-desc">${esc(msg)}</p></div></main>`;
  }

  function renderForm() {
    const isInformant = state.assignment.rol === 'Allegado', activeScale = getActiveScale();
    let scalesHtml = '';

    state.scales.forEach((sc, si) => {
      const isBsds = sc.scale_type === 'bsds_narrative';
      const opts = isBsds ? [] : getScaleOptions(sc);
      const optClass = sc.scale_type === 'bfis_0_9_no' ? 'opt-bfis' : (sc.scale_type === 'yes_no' ? 'opt-2' : (sc.scale_type === 'likert_1_7' ? 'opt-7' : (sc.scale_type === 'likert_0_5' ? 'opt-6' : (sc.scale_type === 'custom_options' ? 'opt-custom' : ((sc.scale_type === 'isi_0_4' || sc.scale_type === 'likert_0_4' || sc.scale_type === 'likert_1_5') ? 'opt-5' : '')))));
      const scaleBlocks = state.flatBlocks.filter(fb => fb.scaleIdx === si);

      scalesHtml += `<section class="scale-section" data-scale-section="${esc(sc.scale_id)}">
        <div class="card scale-header-card">
          <h2 class="card-title">${esc(sc.titulo)}</h2>
          <p class="card-desc">${esc(sc.instrucciones || '')}</p>
          ${sc.legend_text ? `<div class="scale-ref">${esc(sc.legend_text)}</div>` : ''}
        </div>`;

      scaleBlocks.forEach(fb => {
        const b = fb.block, prog = countBlockProgress(sc, b), isComplete = !prog.isChecklist && prog.missingIds.length === 0;
        const isOpen = fb.key === state.activeBlockKey, warnMissing = state.missingWarnBlocks[fb.key] || [];
        const isVeryLast = state.flatBlocks.findIndex(x => x.key === fb.key) === state.flatBlocks.length - 1;
        const scaleResp = state.draft.respuestas[sc.scale_id] || {};

        scalesHtml += `
          <div class="block-card ${isComplete ? 'is-complete' : ''} ${isOpen ? '' : 'is-collapsed'}" data-block-card="${esc(fb.key)}" data-scale-id="${esc(sc.scale_id)}">
            <button type="button" class="block-head" data-toggle-block="${esc(fb.key)}">
              <div class="block-title-wrap">
                <span class="block-title">${esc(b.title)}</span>
                <span class="block-meta">${prog.isChecklist ? `${prog.answered} de ${prog.total} marcada(s)` : `${prog.answered} de ${prog.total} respondidas`}</span>
              </div>
              <span class="badge ${isComplete ? 'badge-ok' : (isOpen ? 'badge-primary' : '')}">${isComplete ? 'Completo ✓' : (isOpen ? 'En curso' : 'Pendiente')}</span>
            </button>
            <div class="block-body">
              ${b.items.map(it => {
                const curVal = scaleResp[it.id], isAns = curVal !== undefined && curVal !== null && String(curVal).trim() !== '';
                const commKey = sc.scale_id + '.' + it.id, commVal = state.draft.comentarios[commKey] || '';
                const high = isHighScore(sc, curVal), isMissingWarn = warnMissing.indexOf(it.id) !== -1 && !isAns;

                if (isBsds) {
                  const checked = Number(curVal) === 1;
                  return `
                    <div class="q-item ${checked ? 'answered' : ''}" data-q-item="${esc(sc.scale_id)}__${esc(it.id)}">
                      <button type="button" class="bsds-item-btn ${checked ? 'checked' : ''}" data-bsds-toggle="${esc(sc.scale_id)}" data-bsds-item="${esc(it.id)}" data-bsds-block="${esc(fb.key)}">
                        <span class="bsds-check-box">${checked ? '✓' : ''}</span>
                        <span><strong>${it.num}.</strong> ${esc(it.text)}</span>
                      </button>
                      <div class="item-comment-always">
                        <textarea class="item-comment-input ${checked ? 'encourage-high' : ''}" rows="1" data-comm-key="${esc(commKey)}" placeholder="Ejemplo o aclaración breve (opcional)">${esc(commVal)}</textarea>
                      </div>
                    </div>`;
                }

                return `
                  <div class="q-item ${isAns ? 'answered' : ''} ${isMissingWarn ? 'missing-gentle' : ''}" data-q-item="${esc(sc.scale_id)}__${esc(it.id)}">
                    <div class="q-top"><span class="q-num">${esc(it.num)}</span><p class="q-text">${esc(it.text)}</p></div>
                    <div class="opt-row ${Array.isArray(it.options) ? 'opt-custom' : optClass}">
                      ${(Array.isArray(it.options) ? it.options : opts).map(o => `
                        <button type="button" class="opt-btn ${String(curVal) === String(o.v) ? 'selected' : ''}"
                          data-ans-scale="${esc(sc.scale_id)}" data-ans-item="${esc(it.id)}" data-ans-val="${esc(o.v)}" data-ans-block="${esc(fb.key)}">
                          <span class="opt-val">${esc(o.v)}</span>
                          ${sc.scale_type !== 'bfis_0_9_no' && sc.scale_type !== 'yes_no' ? `<span class="opt-lbl">${esc(o.l)}</span>` : ''}
                        </button>
                      `).join('')}
                    </div>
                    <div class="item-comment-always">
                      <textarea class="item-comment-input ${high ? 'encourage-high' : ''}" rows="1" data-comm-key="${esc(commKey)}"
                        placeholder="${high ? '¿Podés anotar un ejemplo breve de tu día a día? (opcional)' : 'Comentario o ejemplo breve (opcional)'}">${esc(commVal)}</textarea>
                    </div>
                  </div>`;
              }).join('')}

              ${fb.isLastOfScale ? renderExtraFields(sc) : ''}

              <div class="block-footer-bar">
                ${warnMissing.length ? `<div class="block-missing-banner">Quedaron <strong>${warnMissing.length} pregunta(s) sin responder</strong> en este bloque. Si fue por descuido, podés completarlas ahora.</div>` : ''}
                <div class="block-footer-actions">
                  ${warnMissing.length ? `<button type="button" class="btn btn-sm btn-ghost" data-skip-block="${esc(fb.key)}">Continuar sin responderlas</button>` : `<span class="small muted">Tu avance se guarda al continuar.</span>`}
                  <button type="button" class="btn btn-primary" data-next-block="${esc(fb.key)}">${isVeryLast ? 'Guardar bloque' : 'Guardar y continuar →'}</button>
                </div>
              </div>
            </div>
          </div>`;
      });
      scalesHtml += '</section>';
    });

    document.getElementById('app').innerHTML = `
      <header class="topbar"><div class="topbar-inner">
        <div>
          <h1 class="brand-title">${esc(window.APP_CONFIG.APP_SHORT_NAME)}</h1>
          <p class="brand-sub">${isInformant ? `Allegado (${esc(state.assignment.vinculo || 'Informante')})` : 'Evaluación clínica'}</p>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          ${isInformant ? `<button type="button" class="btn btn-sm" id="pt-copy-personal" title="Para continuar en otra computadora o dispositivo">Copiar mi link</button>` : ''}
          <span class="badge badge-primary">${state.scales.length} escala(s)</span>
        </div>
      </div></header>

      <main class="container">
        <div id="patient-sticky-legend" class="patient-sticky-legend">
          <div class="patient-sticky-title">${esc(activeScale ? activeScale.titulo : '')}</div>
          <div class="patient-sticky-inst">${esc(activeScale ? activeScale.instrucciones : '')}</div>
          <div class="patient-sticky-scale" ${activeScale && activeScale.legend_text ? '' : 'style="display:none;"'}>${esc(activeScale ? activeScale.legend_text : '')}</div>
        </div>

        <div class="card-subtle" style="margin-bottom:14px;">
          <p class="small muted" style="margin:0;">
            Al finalizar cada bloque tocá <strong>Guardar y continuar</strong>. Podés retomar en otro momento${isInformant ? ' (tocá <strong>Copiar mi link</strong> arriba si querés pasar del celular a la computadora)' : ' desde el celular o la computadora con este mismo link'}.
          </p>
        </div>

        ${scalesHtml}

        <div class="card" style="margin-top:20px;">
          <h3 class="card-title">Comentarios generales (opcional)</h3>
          <textarea id="pt-general-comment" class="textarea" style="margin-top:8px;" placeholder="Aclaraciones generales para la entrevista...">${esc(state.draft.comentarios._general || '')}</textarea>
        </div>
      </main>

      <footer class="sticky-footer">
        <div class="sticky-footer-inner">
          <div class="progress-wrap">
            <div class="progress-top"><span id="pt-progress-text">0 de 0</span><span id="pt-sync-label">${esc(state.syncStatus)}</span></div>
            <div class="progress-bar"><div id="pt-progress-fill" class="progress-fill" style="width:0%"></div></div>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-sm" id="pt-btn-save">Guardar</button>
            <button type="button" class="btn btn-sm btn-accent" id="pt-btn-submit">Enviar</button>
          </div>
        </div>
      </footer>
    `;

    updateFooterUI();
    bindFormEvents();
  }

  async function advanceFromBlock(blockKey, allowMissing) {
    const idx = state.flatBlocks.findIndex(x => x.key === blockKey); if (idx === -1) return;
    const fb = state.flatBlocks[idx], prog = countBlockProgress(fb.scale, fb.block);
    if (!prog.isChecklist && prog.missingIds.length > 0 && !allowMissing) {
      state.missingWarnBlocks[blockKey] = prog.missingIds;
      renderForm();
      const qEl = document.querySelector(`[data-q-item="${fb.scale.scale_id}__${prog.missingIds[0]}"]`);
      if (qEl) qEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    delete state.missingWarnBlocks[blockKey];
    await saveDraft(true);
    const nextFb = state.flatBlocks[idx + 1];
    if (nextFb) {
      state.activeBlockKey = nextFb.key; renderForm();
      setTimeout(() => { const nc = document.querySelector(`[data-block-card="${nextFb.key}"]`); if (nc) nc.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    } else {
      state.activeBlockKey = ''; renderForm();
      showToast('Bloque guardado. Cuando estés listo/a, tocá "Enviar" abajo.');
    }
  }

  function openSubmitModal() {
    const prog = computeTotalProgress(), missing = Math.max(0, prog.total - prog.answered);
    const modal = document.createElement('div'); modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <h3 class="card-title">Confirmar envío definitivo</h3>
        ${missing > 0 ? `<div class="alert-banner alert-warn" style="margin-top:10px;">Quedaron <strong>${missing} pregunta(s) sin responder</strong>. Si fue por descuido podés volver a revisarlas; si preferís enviar así, las faltantes quedarán sin completar.</div>`
          : `<p class="card-desc" style="margin-top:8px;">Completaste el cuestionario. Una vez enviado quedará cerrado en modo de solo lectura para revisión del profesional.</p>`}
        <div class="modal-actions">
          <button type="button" class="btn" id="sub-cancel">Volver a revisar</button>
          <button type="button" class="btn btn-accent" id="sub-confirm">${missing > 0 ? 'Enviar de todos modos' : 'Enviar cuestionario'}</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
    modal.querySelector('#sub-cancel').addEventListener('click', () => modal.remove());
    modal.querySelector('#sub-confirm').addEventListener('click', async ev => {
      ev.target.disabled = true; ev.target.textContent = 'Enviando...';
      try {
        const res = await window.AppAPI.patientSubmit(state.token, state.subToken, { ...state.draft, vinculo: state.assignment.vinculo || '', etapa_conocimiento: state.assignment.etapa_conocimiento || 'ambas' });
        if (state.assignment.rol === 'Allegado' && state.subToken) {
          window.AppAPI.saveLocalInformantSession(state.token, { sub_token: state.subToken, vinculo: state.assignment.vinculo, pct: 100, status: 'Enviado', updatedAt: new Date().toISOString() });
        }
        modal.remove();
        renderLockedScreen(res.guardado_en, state.assignment.rol);
      } catch (err) { showToast('No se pudo enviar: ' + err.message); ev.target.disabled = false; ev.target.textContent = 'Reintentar'; }
    });
  }

  function bindFormEvents() {
    const copyP = document.getElementById('pt-copy-personal');
    if (copyP) copyP.addEventListener('click', () => { navigator.clipboard.writeText(getPersonalLink()).then(() => showToast('Enlace personal copiado para seguir en otro dispositivo.')); });

    document.querySelectorAll('[data-toggle-block]').forEach(btn => btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-toggle-block');
      state.activeBlockKey = (state.activeBlockKey === k) ? '' : k; renderForm();
      if (state.activeBlockKey) { const c = document.querySelector(`[data-block-card="${k}"]`); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    }));

    // BSDS toggle checkboxes
    document.querySelectorAll('[data-bsds-toggle]').forEach(btn => btn.addEventListener('click', () => {
      const sid = btn.getAttribute('data-bsds-toggle'), iid = btn.getAttribute('data-bsds-item'), bKey = btn.getAttribute('data-bsds-block');
      const r = ensureScaleResp(sid), next = Number(r[iid]) === 1 ? 0 : 1;
      r[iid] = next;
      btn.classList.toggle('checked', next === 1);
      btn.querySelector('.bsds-check-box').textContent = next === 1 ? '✓' : '';
      const qCard = btn.closest('.q-item'); qCard.classList.toggle('answered', next === 1);
      const fb = state.flatBlocks.find(x => x.key === bKey);
      if (fb) {
        const p = countBlockProgress(fb.scale, fb.block);
        const bc = document.querySelector(`[data-block-card="${bKey}"] .block-meta`);
        if (bc) bc.textContent = `${p.answered} de ${p.total} marcada(s)`;
        updateStickyLegend(fb.scale);
      }
      saveDraft(false); updateFooterUI();
    }));

    // Standard Likert / Yes-No / BFIS
    document.querySelectorAll('[data-ans-scale]').forEach(btn => btn.addEventListener('click', () => {
      const sid = btn.getAttribute('data-ans-scale'), iid = btn.getAttribute('data-ans-item'), rawVal = btn.getAttribute('data-ans-val'), bKey = btn.getAttribute('data-ans-block');
      const val = (rawVal === 'Sí' || rawVal === 'No' || rawVal === 'NO') ? rawVal : Number(rawVal);
      ensureScaleResp(sid)[iid] = val;
      if (state.missingWarnBlocks[bKey]) state.missingWarnBlocks[bKey] = state.missingWarnBlocks[bKey].filter(x => x !== iid);
      const qCard = btn.closest('.q-item'); qCard.classList.add('answered'); qCard.classList.remove('missing-gentle');
      qCard.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('selected')); btn.classList.add('selected');
      const sc = state.scales.find(s => s.scale_id === sid), commEl = qCard.querySelector('.item-comment-input');
      if (sc && commEl) { const h = isHighScore(sc, val); commEl.classList.toggle('encourage-high', h); commEl.placeholder = h ? '¿Podés anotar un ejemplo breve de tu día a día? (opcional)' : 'Comentario o ejemplo breve (opcional)'; }
      const fb = state.flatBlocks.find(x => x.key === bKey);
      if (fb) {
        const p = countBlockProgress(fb.scale, fb.block), bc = document.querySelector(`[data-block-card="${bKey}"]`);
        if (bc) { const m = bc.querySelector('.block-meta'); if (m) m.textContent = `${p.answered} de ${p.total} respondidas`; if (!p.missingIds.length) { bc.classList.add('is-complete'); const bn = bc.querySelector('.block-missing-banner'); if (bn) bn.remove(); } }
        updateStickyLegend(fb.scale);
      }
      saveDraft(false); updateFooterUI();
    }));

    document.querySelectorAll('[data-comm-key]').forEach(ta => ta.addEventListener('input', () => { state.draft.comentarios[ta.getAttribute('data-comm-key')] = ta.value; saveDraft(false); }));
    const gc = document.getElementById('pt-general-comment'); if (gc) gc.addEventListener('input', () => { state.draft.comentarios._general = gc.value; saveDraft(false); });
    document.querySelectorAll('[data-extra-cb]').forEach(cb => cb.addEventListener('change', () => { const r = ensureScaleResp(cb.getAttribute('data-extra-cb')), f = cb.getAttribute('data-field'), cur = Array.isArray(r[f]) ? r[f] : (r[f] ? [r[f]] : []); r[f] = cb.checked ? Array.from(new Set([...cur, cb.value])) : cur.filter(x => x !== cb.value); saveDraft(false); }));
    document.querySelectorAll('[data-extra-age]').forEach(inp => inp.addEventListener('input', () => { ensureScaleResp(inp.getAttribute('data-extra-age'))[inp.getAttribute('data-field')] = inp.value; saveDraft(false); }));
    document.querySelectorAll('[data-extra-age-unk]').forEach(cb => cb.addEventListener('change', () => { const s = cb.getAttribute('data-extra-age-unk'), f = cb.getAttribute('data-field'), inp = document.querySelector(`[data-extra-age="${s}"][data-field="${f}"]`); if (cb.checked) { ensureScaleResp(s)[f] = 'No sé'; if (inp) { inp.value = ''; inp.disabled = true; } } else { ensureScaleResp(s)[f] = ''; if (inp) inp.disabled = false; } saveDraft(false); }));
    document.querySelectorAll('[data-extra-sel]').forEach(sel => sel.addEventListener('change', () => { ensureScaleResp(sel.getAttribute('data-extra-sel'))[sel.getAttribute('data-field')] = sel.value; saveDraft(false); updateFooterUI(); }));
    document.querySelectorAll('[data-next-block]').forEach(btn => btn.addEventListener('click', () => advanceFromBlock(btn.getAttribute('data-next-block'), false)));
    document.querySelectorAll('[data-skip-block]').forEach(btn => btn.addEventListener('click', () => advanceFromBlock(btn.getAttribute('data-skip-block'), true)));
    document.getElementById('pt-btn-save').addEventListener('click', () => saveDraft(true));
    document.getElementById('pt-btn-submit').addEventListener('click', openSubmitModal);
  }

  async function init(token, subToken) {
    state.token = token;
    state.subToken = subToken || '';
    try {
      const res = await window.AppAPI.patientLoad(token, subToken || '');
      if (res.locked) { renderLockedScreen(res.enviado_en, res.rol, res.mensaje_cierre || ''); return; }
      if (res.needs_onboarding) { renderInformantOnboarding(res.assignment); return; }
      state.subToken = res.sub_token || subToken || token;
      state.assignment = res.assignment;
      state.scales = res.scales || [];
      state.draft = res.draft || { respuestas: {}, comentarios: {}, metadatos: {} };
      if (!state.draft.respuestas) state.draft.respuestas = {};
      if (!state.draft.comentarios) state.draft.comentarios = {};
      if (!state.draft.metadatos) state.draft.metadatos = {};
      updateBrowserUrl();
      buildFlatBlocks();
      renderForm();
    } catch (err) { renderErrorScreen(err.message || 'No se pudo cargar el cuestionario.'); }
  }

  return { init };
})();
