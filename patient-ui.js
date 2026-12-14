/**
 * Escalas Clínicas — Vista Paciente / Allegado (v1.1.0)
 * - Barra superior fija (sticky) con título, consigna y referencia numérica de la escala activa.
 * - Acordeón automático en todas las escalas: abre solo el bloque activo.
 * - Botón "Guardar y continuar" al pie de cada bloque con guardado local + nube.
 * - Aviso suave ante ítems pendientes con opción discreta "Continuar sin responderlas" (nunca imputa 1).
 * - Comentarios siempre visibles debajo de cada ítem para fomentar ejemplos clínicos.
 * - Soporte de casillas múltiples (ámbitos) y edad de inicio (con "No sé" en Allegado).
 */
window.PatientUI = (function () {
  'use strict';

  const SCALE_OPTIONS = {
    likert_1_4: [
      { v: 1, l: 'Nunca o casi nunca' },
      { v: 2, l: 'A veces' },
      { v: 3, l: 'A menudo' },
      { v: 4, l: 'Muy a menudo' }
    ],
    likert_0_3: [
      { v: 0, l: 'Nunca' },
      { v: 1, l: 'Varios días / A veces' },
      { v: 2, l: 'Más de la mitad / A menudo' },
      { v: 3, l: 'Casi siempre / Muy a menudo' }
    ],
    isi_0_4: [
      { v: 0, l: '0 · Ninguno' },
      { v: 1, l: '1 · Leve' },
      { v: 2, l: '2 · Moderado' },
      { v: 3, l: '3 · Grave' },
      { v: 4, l: '4 · Muy grave' }
    ],
    yes_no: [
      { v: 'Sí', l: 'Sí' },
      { v: 'No', l: 'No' }
    ],
    bfis_0_9_no: [
      { v: 0, l: '0' }, { v: 1, l: '1' }, { v: 2, l: '2' }, { v: 3, l: '3' },
      { v: 4, l: '4' }, { v: 5, l: '5' }, { v: 6, l: '6' }, { v: 7, l: '7' },
      { v: 8, l: '8' }, { v: 9, l: '9' }, { v: 'NO', l: 'NO' }
    ]
  };

  let state = {
    token: '',
    assignment: null,
    scales: [],
    flatBlocks: [], // [{ key, scaleIdx, blockIdx, scale, block, isLastOfScale }]
    activeBlockKey: '',
    draft: { respuestas: {}, comentarios: {}, metadatos: {} },
    missingWarnBlocks: {}, // blockKey -> [itemIds]
    syncStatus: 'Listo',
    isSaving: false,
    lastSavedAt: ''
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

  function getScaleOptions(sc) {
    if (sc.scale_id === 'aci_cds') {
      return [{ v: 0, l: 'Nunca' }, { v: 1, l: 'A veces' }, { v: 2, l: 'A menudo' }, { v: 3, l: 'Muy a menudo' }];
    }
    if (sc.scale_id === 'phq9' || sc.scale_id === 'gad7') {
      return [{ v: 0, l: 'Nunca' }, { v: 1, l: 'Varios días' }, { v: 2, l: 'Más de la mitad' }, { v: 3, l: 'Casi todos los días' }];
    }
    return SCALE_OPTIONS[sc.scale_type] || SCALE_OPTIONS.likert_1_4;
  }

  function isHighScore(sc, val) {
    if (val === undefined || val === null || val === '' || val === 'NO') return false;
    const n = Number(val);
    if (Number.isNaN(n)) return false;
    if (sc.scale_type === 'likert_1_4') return n >= 3;
    if (sc.scale_type === 'bfis_0_9_no') return n >= 5;
    if (sc.scale_type === 'likert_0_3') return n >= 2;
    if (sc.scale_type === 'isi_0_4') return n >= 3;
    return false;
  }

  function ensureScaleResp(scaleId) {
    if (!state.draft.respuestas[scaleId]) state.draft.respuestas[scaleId] = {};
    return state.draft.respuestas[scaleId];
  }

  function countBlockProgress(scaleId, block) {
    const r = state.draft.respuestas[scaleId] || {};
    let answered = 0;
    const missingIds = [];
    block.items.forEach(it => {
      const v = r[it.id];
      if (v !== undefined && v !== null && String(v).trim() !== '') answered++;
      else missingIds.push(it.id);
    });
    return { answered, total: block.items.length, missingIds };
  }

  function computeTotalProgress() {
    let answered = 0, total = 0;
    state.flatBlocks.forEach(fb => {
      const p = countBlockProgress(fb.scale.scale_id, fb.block);
      answered += p.answered;
      total += p.total;
    });
    return { answered, total, pct: total ? Math.round((answered / total) * 100) : 0 };
  }

  function buildFlatBlocks() {
    const flat = [];
    state.scales.forEach((sc, si) => {
      const blks = sc.blocks || [];
      blks.forEach((b, bi) => {
        flat.push({
          key: sc.scale_id + '__' + b.id,
          scaleIdx: si,
          blockIdx: bi,
          scale: sc,
          block: b,
          isLastOfScale: bi === blks.length - 1
        });
      });
    });
    state.flatBlocks = flat;
    // Abrir inicialmente el primer bloque con pendientes (o el primero si están todos completos)
    const firstPending = flat.find(fb => countBlockProgress(fb.scale.scale_id, fb.block).missingIds.length > 0);
    state.activeBlockKey = (firstPending || flat[0] || {}).key || '';
  }

  function getActiveScale() {
    const fb = state.flatBlocks.find(x => x.key === state.activeBlockKey) || state.flatBlocks[0];
    return fb ? fb.scale : null;
  }

  function updateStickyLegend(sc) {
    const box = document.getElementById('patient-sticky-legend');
    if (!box || !sc) return;
    box.querySelector('.patient-sticky-title').textContent = sc.titulo || '';
    box.querySelector('.patient-sticky-inst').textContent = sc.instrucciones || '';
    const scaleLine = box.querySelector('.patient-sticky-scale');
    if (sc.legend_text) {
      scaleLine.textContent = sc.legend_text;
      scaleLine.style.display = '';
    } else {
      scaleLine.style.display = 'none';
    }
  }

  function updateFooterUI() {
    const prog = computeTotalProgress();
    const txt = document.getElementById('pt-progress-text');
    const fill = document.getElementById('pt-progress-fill');
    const syncEl = document.getElementById('pt-sync-label');
    if (txt) txt.textContent = `${prog.answered} de ${prog.total} respondidas (${prog.pct}%)`;
    if (fill) fill.style.width = prog.pct + '%';
    if (syncEl) syncEl.textContent = state.syncStatus;
  }

  async function saveDraft(remote) {
    if (remote && state.isSaving) return;
    if (remote) { state.isSaving = true; state.syncStatus = 'Guardando en la nube...'; updateFooterUI(); }
    try {
      const res = await window.AppAPI.patientSaveDraft(state.token, state.draft, !remote);
      if (remote) {
        const hhmm = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
        state.lastSavedAt = hhmm;
        state.syncStatus = `Guardado en la nube (${hhmm})`;
      } else {
        state.syncStatus = 'Avance respaldado localmente';
      }
      return res;
    } catch (err) {
      state.syncStatus = 'Guardado en este dispositivo (pendiente de señal)';
      if (remote) showToast('Sin conexión: tu avance quedó guardado en este dispositivo.');
    } finally {
      if (remote) state.isSaving = false;
      updateFooterUI();
    }
  }

  function renderExtraFields(sc) {
    const extras = sc.extra_fields || [];
    if (!extras.length) return '';
    const r = state.draft.respuestas[sc.scale_id] || {};
    return `
      <div class="card-subtle" style="margin-top:14px;margin-bottom:4px;">
        <div class="small" style="font-weight:700;color:var(--primary);margin-bottom:8px;">Preguntas de cierre de ${esc(sc.titulo_corto)}</div>
        ${extras.map(ef => {
          const cur = r[ef.id];
          if (ef.type === 'checkboxes') {
            const arr = Array.isArray(cur) ? cur : (cur ? [cur] : []);
            return `
              <div class="field" style="margin-bottom:10px;">
                <label>${esc(ef.label)}</label>
                <div class="checkbox-group">
                  ${(ef.options || []).map(opt => `
                    <label class="checkbox-pill">
                      <input type="checkbox" data-extra-cb="${esc(sc.scale_id)}" data-field="${esc(ef.id)}" value="${esc(opt)}" ${arr.indexOf(opt) !== -1 ? 'checked' : ''}>
                      <span>${esc(opt)}</span>
                    </label>
                  `).join('')}
                </div>
              </div>
            `;
          }
          if (ef.type === 'age_input') {
            const isUnk = String(cur || '') === 'No sé';
            return `
              <div class="field" style="margin-bottom:10px;">
                <label>${esc(ef.label)}</label>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  <input type="number" min="2" max="90" class="input" style="max-width:130px;"
                    data-extra-age="${esc(sc.scale_id)}" data-field="${esc(ef.id)}"
                    value="${isUnk ? '' : esc(cur || '')}" ${isUnk ? 'disabled' : ''} placeholder="${esc(ef.placeholder || 'Ej.: 8')}">
                  ${ef.allow_unknown ? `
                    <label class="checkbox-pill">
                      <input type="checkbox" data-extra-age-unk="${esc(sc.scale_id)}" data-field="${esc(ef.id)}" ${isUnk ? 'checked' : ''}>
                      <span>No sé</span>
                    </label>
                  ` : ''}
                </div>
              </div>
            `;
          }
          return `
            <div class="field" style="margin-bottom:10px;">
              <label>${esc(ef.label)}</label>
              <select class="select" data-extra-sel="${esc(sc.scale_id)}" data-field="${esc(ef.id)}">
                <option value="">Seleccioná una opción...</option>
                ${(ef.options || []).map(o => `<option value="${esc(o)}" ${cur === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
              </select>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderLockedScreen(enviadoEn, rol) {
    const app = document.getElementById('app');
    const fecha = enviadoEn ? window.AppScoring.formatDateAR(enviadoEn) : '';
    app.innerHTML = `
      <header class="topbar">
        <div class="topbar-inner">
          <div>
            <h1 class="brand-title">${esc(window.APP_CONFIG.APP_HEADER_TITLE)}</h1>
            <p class="brand-sub">${rol === 'Allegado' ? 'Cuestionario para informante / allegado' : 'Evaluación clínica'}</p>
          </div>
        </div>
      </header>
      <main class="container">
        <div class="card" style="text-align:center;padding:30px 22px;">
          <span class="badge badge-ok" style="margin-bottom:12px;">Cuestionario enviado</span>
          <h2 class="card-title" style="font-size:1.25rem;">Muchas gracias por completar las escalas</h2>
          <p class="card-desc" style="max-width:520px;margin:10px auto 0;">
            Tus respuestas ya fueron recibidas${fecha ? ' el ' + fecha : ''} y quedaron cerradas en modo de solo lectura.
            El profesional las revisará para conversarlas en consulta.
          </p>
        </div>
      </main>
    `;
  }

  function renderErrorScreen(msg) {
    document.getElementById('app').innerHTML = `
      <main class="container">
        <div class="card">
          <h2 class="card-title">No se pudo abrir el cuestionario</h2>
          <p class="card-desc">${esc(msg)}</p>
        </div>
      </main>
    `;
  }

  function renderForm() {
    const app = document.getElementById('app');
    const isInformant = state.assignment.rol === 'Allegado';
    const activeScale = getActiveScale();

    let scalesHtml = '';
    state.scales.forEach((sc, si) => {
      const opts = getScaleOptions(sc);
      const optClass = sc.scale_type === 'bfis_0_9_no' ? 'opt-bfis' : (sc.scale_type === 'yes_no' ? 'opt-2' : (sc.scale_type === 'isi_0_4' ? 'opt-5' : ''));
      const scaleBlocks = state.flatBlocks.filter(fb => fb.scaleIdx === si);

      scalesHtml += `
        <section class="scale-section" data-scale-section="${esc(sc.scale_id)}">
          <div class="card scale-header-card">
            <h2 class="card-title">${esc(sc.titulo)}</h2>
            <p class="card-desc">${esc(sc.instrucciones || '')}</p>
            ${sc.legend_text ? `<div class="scale-ref">${esc(sc.legend_text)}</div>` : ''}
          </div>
      `;

      scaleBlocks.forEach(fb => {
        const b = fb.block;
        const prog = countBlockProgress(sc.scale_id, b);
        const isComplete = prog.missingIds.length === 0;
        const isOpen = fb.key === state.activeBlockKey;
        const warnMissing = state.missingWarnBlocks[fb.key] || [];
        const flatIdx = state.flatBlocks.findIndex(x => x.key === fb.key);
        const isVeryLast = flatIdx === state.flatBlocks.length - 1;
        const scaleResp = state.draft.respuestas[sc.scale_id] || {};

        scalesHtml += `
          <div class="block-card ${isComplete ? 'is-complete' : ''} ${isOpen ? '' : 'is-collapsed'}" data-block-card="${esc(fb.key)}" data-scale-id="${esc(sc.scale_id)}">
            <button type="button" class="block-head" data-toggle-block="${esc(fb.key)}">
              <div class="block-title-wrap">
                <span class="block-title">${esc(b.title)}</span>
                <span class="block-meta">${prog.answered} de ${prog.total} respondidas</span>
              </div>
              <span class="badge ${isComplete ? 'badge-ok' : (isOpen ? 'badge-primary' : '')}">
                ${isComplete ? 'Completo ✓' : (isOpen ? 'En curso' : 'Pendiente')}
              </span>
            </button>
            <div class="block-body">
              ${b.items.map(it => {
                const curVal = scaleResp[it.id];
                const isAns = curVal !== undefined && curVal !== null && String(curVal).trim() !== '';
                const commKey = sc.scale_id + '.' + it.id;
                const commVal = state.draft.comentarios[commKey] || '';
                const high = isHighScore(sc, curVal);
                const isMissingWarn = warnMissing.indexOf(it.id) !== -1 && !isAns;

                return `
                  <div class="q-item ${isAns ? 'answered' : ''} ${isMissingWarn ? 'missing-gentle' : ''}" data-q-item="${esc(sc.scale_id)}__${esc(it.id)}">
                    <div class="q-top">
                      <span class="q-num">${esc(it.num)}</span>
                      <p class="q-text">${esc(it.text)}</p>
                    </div>
                    <div class="opt-row ${optClass}">
                      ${opts.map(o => `
                        <button type="button" class="opt-btn ${String(curVal) === String(o.v) ? 'selected' : ''}"
                          data-ans-scale="${esc(sc.scale_id)}" data-ans-item="${esc(it.id)}" data-ans-val="${esc(o.v)}" data-ans-block="${esc(fb.key)}">
                          <span class="opt-val">${esc(o.v)}</span>
                          ${sc.scale_type !== 'bfis_0_9_no' && sc.scale_type !== 'yes_no' ? `<span class="opt-lbl">${esc(o.l)}</span>` : ''}
                        </button>
                      `).join('')}
                    </div>
                    <div class="item-comment-always">
                      <textarea class="item-comment-input ${high ? 'encourage-high' : ''}" rows="1"
                        data-comm-key="${esc(commKey)}"
                        placeholder="${high ? '¿Podés anotar un ejemplo breve de tu día a día? (opcional)' : 'Comentario o ejemplo breve (opcional)'}">${esc(commVal)}</textarea>
                    </div>
                  </div>
                `;
              }).join('')}

              ${fb.isLastOfScale ? renderExtraFields(sc) : ''}

              <div class="block-footer-bar">
                ${warnMissing.length ? `
                  <div class="block-missing-banner">
                    Quedaron <strong>${warnMissing.length} pregunta(s) sin responder</strong> en este bloque. Si fue por descuido, podés completarlas ahora.
                  </div>
                ` : ''}
                <div class="block-footer-actions">
                  ${warnMissing.length ? `
                    <button type="button" class="btn btn-sm btn-ghost" data-skip-block="${esc(fb.key)}">Continuar sin responderlas</button>
                  ` : `<span class="small muted">Tu avance se guarda al continuar.</span>`}
                  <button type="button" class="btn btn-primary" data-next-block="${esc(fb.key)}">
                    ${isVeryLast ? 'Guardar bloque' : 'Guardar y continuar →'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        `;
      });

      scalesHtml += '</section>';
    });

    app.innerHTML = `
      <header class="topbar">
        <div class="topbar-inner">
          <div>
            <h1 class="brand-title">${esc(window.APP_CONFIG.APP_HEADER_TITLE)}</h1>
            <p class="brand-sub">${isInformant ? `Cuestionario para allegado${state.assignment.vinculo ? ' (' + esc(state.assignment.vinculo) + ')' : ''}` : 'Cuestionario de evaluación clínica'}</p>
          </div>
          <span class="badge badge-primary">${state.scales.length} escala(s)</span>
        </div>
      </header>

      <main class="container">
        <div class="card-subtle" style="margin-bottom:14px;">
          <strong style="color:var(--primary);">Cómo completar estas escalas</strong>
          <p class="small muted" style="margin:6px 0 0;">
            No hace falta completar todo de una sola vez: al finalizar cada bloque tocá <strong>Guardar y continuar</strong> y podés retomar desde el celular o la computadora con este mismo enlace.
            Debajo de cada pregunta tenés un espacio breve para anotar ejemplos de tu vida cotidiana (especialmente útiles en puntuaciones altas o cuando compensás una dificultad).
          </p>
        </div>

        <div id="patient-sticky-legend" class="patient-sticky-legend">
          <div class="patient-sticky-title">${esc(activeScale ? activeScale.titulo : '')}</div>
          <div class="patient-sticky-inst">${esc(activeScale ? activeScale.instrucciones : '')}</div>
          <div class="patient-sticky-scale" ${activeScale && activeScale.legend_text ? '' : 'style="display:none;"'}>${esc(activeScale ? activeScale.legend_text : '')}</div>
        </div>

        ${scalesHtml}

        <div class="card" style="margin-top:20px;">
          <h3 class="card-title">Comentarios generales (opcional)</h3>
          <p class="card-desc">Si querés agregar alguna aclaración general para la entrevista, podés escribirla acá.</p>
          <textarea id="pt-general-comment" class="textarea" style="margin-top:8px;" placeholder="Observaciones generales...">${esc(state.draft.comentarios._general || '')}</textarea>
        </div>
      </main>

      <footer class="sticky-footer">
        <div class="sticky-footer-inner">
          <div class="progress-wrap">
            <div class="progress-top">
              <span id="pt-progress-text">0 de 0</span>
              <span id="pt-sync-label">${esc(state.syncStatus)}</span>
            </div>
            <div class="progress-bar"><div id="pt-progress-fill" class="progress-fill" style="width:0%"></div></div>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-sm" id="pt-btn-save">Guardar borrador</button>
            <button type="button" class="btn btn-sm btn-accent" id="pt-btn-submit">Enviar cuestionario</button>
          </div>
        </div>
      </footer>
    `;

    updateFooterUI();
    bindFormEvents();
  }

  async function advanceFromBlock(blockKey, allowMissing) {
    const idx = state.flatBlocks.findIndex(x => x.key === blockKey);
    if (idx === -1) return;
    const fb = state.flatBlocks[idx];
    const prog = countBlockProgress(fb.scale.scale_id, fb.block);

    if (prog.missingIds.length > 0 && !allowMissing) {
      state.missingWarnBlocks[blockKey] = prog.missingIds;
      renderForm();
      const firstId = prog.missingIds[0];
      const qEl = document.querySelector(`[data-q-item="${fb.scale.scale_id}__${firstId}"]`);
      if (qEl) qEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    delete state.missingWarnBlocks[blockKey];
    await saveDraft(true);

    const nextFb = state.flatBlocks[idx + 1];
    if (nextFb) {
      state.activeBlockKey = nextFb.key;
      renderForm();
      setTimeout(() => {
        const nextCard = document.querySelector(`[data-block-card="${nextFb.key}"]`);
        if (nextCard) nextCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      state.activeBlockKey = '';
      renderForm();
      showToast('Bloque guardado. Cuando estés listo/a, tocá "Enviar cuestionario" abajo.');
    }
  }

  function openSubmitModal() {
    const prog = computeTotalProgress();
    const missing = prog.total - prog.answered;
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <h3 class="card-title">Confirmar envío definitivo</h3>
        ${missing > 0 ? `
          <div class="alert-banner alert-warn" style="margin-top:10px;">
            Quedaron <strong>${missing} pregunta(s) sin responder</strong> de ${prog.total}. Si fue por descuido, podés volver a revisarlas; si preferís enviar así, tus respuestas registradas quedarán guardadas sin completar las faltantes.
          </div>
        ` : `
          <p class="card-desc" style="margin-top:8px;">Respondiste todas las preguntas (${prog.answered}/${prog.total}). Una vez enviado, el cuestionario quedará cerrado en solo lectura para que lo revise el profesional.</p>
        `}
        <div class="modal-actions">
          <button type="button" class="btn" id="sub-cancel">Volver a revisar</button>
          <button type="button" class="btn btn-accent" id="sub-confirm">${missing > 0 ? 'Enviar de todos modos' : 'Enviar cuestionario'}</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#sub-cancel').addEventListener('click', () => modal.remove());
    modal.querySelector('#sub-confirm').addEventListener('click', async (ev) => {
      ev.target.disabled = true;
      ev.target.textContent = 'Enviando...';
      try {
        const res = await window.AppAPI.patientSubmit(state.token, state.draft);
        modal.remove();
        renderLockedScreen(res.guardado_en, state.assignment.rol);
      } catch (err) {
        showToast('No se pudo enviar: ' + err.message);
        ev.target.disabled = false;
        ev.target.textContent = 'Reintentar envío';
      }
    });
  }

  function bindFormEvents() {
    // Acordeón manual al tocar el encabezado de cualquier bloque
    document.querySelectorAll('[data-toggle-block]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-toggle-block');
        state.activeBlockKey = (state.activeBlockKey === key) ? '' : key;
        renderForm();
        if (state.activeBlockKey) {
          const card = document.querySelector(`[data-block-card="${key}"]`);
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    });

    // Selección de respuesta (actualización rápida del DOM sin re-render completo)
    document.querySelectorAll('[data-ans-scale]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.getAttribute('data-ans-scale');
        const iid = btn.getAttribute('data-ans-item');
        const rawVal = btn.getAttribute('data-ans-val');
        const bKey = btn.getAttribute('data-ans-block');
        const val = (rawVal === 'Sí' || rawVal === 'No' || rawVal === 'NO') ? rawVal : Number(rawVal);

        ensureScaleResp(sid)[iid] = val;
        if (state.missingWarnBlocks[bKey]) {
          state.missingWarnBlocks[bKey] = state.missingWarnBlocks[bKey].filter(x => x !== iid);
        }

        // Actualizar botones de este ítem
        const qCard = btn.closest('.q-item');
        qCard.classList.add('answered');
        qCard.classList.remove('missing-gentle');
        qCard.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');

        // Fomentar comentario suavemente en puntajes altos
        const sc = state.scales.find(s => s.scale_id === sid);
        const commEl = qCard.querySelector('.item-comment-input');
        if (sc && commEl) {
          const high = isHighScore(sc, val);
          commEl.classList.toggle('encourage-high', high);
          commEl.placeholder = high
            ? '¿Podés anotar un ejemplo breve de tu día a día? (opcional)'
            : 'Comentario o ejemplo breve (opcional)';
        }

        // Actualizar contador del encabezado del bloque
        const fb = state.flatBlocks.find(x => x.key === bKey);
        if (fb) {
          const prog = countBlockProgress(sid, fb.block);
          const blockCard = document.querySelector(`[data-block-card="${bKey}"]`);
          if (blockCard) {
            const meta = blockCard.querySelector('.block-meta');
            if (meta) meta.textContent = `${prog.answered} de ${prog.total} respondidas`;
            if (prog.missingIds.length === 0) {
              blockCard.classList.add('is-complete');
              const banner = blockCard.querySelector('.block-missing-banner');
              if (banner) banner.remove();
            }
          }
          updateStickyLegend(fb.scale);
        }

        saveDraft(false);
        updateFooterUI();
      });
    });

    // Comentarios siempre visibles
    document.querySelectorAll('[data-comm-key]').forEach(ta => {
      ta.addEventListener('input', () => {
        state.draft.comentarios[ta.getAttribute('data-comm-key')] = ta.value;
        saveDraft(false);
      });
    });

    const genComm = document.getElementById('pt-general-comment');
    if (genComm) genComm.addEventListener('input', () => { state.draft.comentarios._general = genComm.value; saveDraft(false); });

    // Campos extra: checkboxes (ámbitos), age_input (edad de inicio) y select
    document.querySelectorAll('[data-extra-cb]').forEach(cb => {
      cb.addEventListener('change', () => {
        const sid = cb.getAttribute('data-extra-cb'), fid = cb.getAttribute('data-field');
        const r = ensureScaleResp(sid);
        const cur = Array.isArray(r[fid]) ? r[fid] : (r[fid] ? [r[fid]] : []);
        r[fid] = cb.checked ? Array.from(new Set([...cur, cb.value])) : cur.filter(x => x !== cb.value);
        saveDraft(false);
      });
    });

    document.querySelectorAll('[data-extra-age]').forEach(inp => {
      inp.addEventListener('input', () => {
        ensureScaleResp(inp.getAttribute('data-extra-age'))[inp.getAttribute('data-field')] = inp.value;
        saveDraft(false);
      });
    });

    document.querySelectorAll('[data-extra-age-unk]').forEach(cb => {
      cb.addEventListener('change', () => {
        const sid = cb.getAttribute('data-extra-age-unk'), fid = cb.getAttribute('data-field');
        const numInp = document.querySelector(`[data-extra-age="${sid}"][data-field="${fid}"]`);
        if (cb.checked) {
          ensureScaleResp(sid)[fid] = 'No sé';
          if (numInp) { numInp.value = ''; numInp.disabled = true; }
        } else {
          ensureScaleResp(sid)[fid] = '';
          if (numInp) numInp.disabled = false;
        }
        saveDraft(false);
      });
    });

    document.querySelectorAll('[data-extra-sel]').forEach(sel => {
      sel.addEventListener('change', () => {
        ensureScaleResp(sel.getAttribute('data-extra-sel'))[sel.getAttribute('data-field')] = sel.value;
        saveDraft(false);
      });
    });

    // Botones de bloque: Guardar y continuar / Continuar sin responderlas
    document.querySelectorAll('[data-next-block]').forEach(btn => {
      btn.addEventListener('click', () => advanceFromBlock(btn.getAttribute('data-next-block'), false));
    });
    document.querySelectorAll('[data-skip-block]').forEach(btn => {
      btn.addEventListener('click', () => advanceFromBlock(btn.getAttribute('data-skip-block'), true));
    });

    document.getElementById('pt-btn-save').addEventListener('click', () => saveDraft(true));
    document.getElementById('pt-btn-submit').addEventListener('click', openSubmitModal);
  }

  async function init(token) {
    state.token = token;
    try {
      const res = await window.AppAPI.patientLoad(token);
      if (res.locked) {
        renderLockedScreen(res.enviado_en, res.rol);
        return;
      }
      state.assignment = res.assignment;
      state.scales = res.scales || [];
      state.draft = res.draft || { respuestas: {}, comentarios: {}, metadatos: {} };
      if (!state.draft.respuestas) state.draft.respuestas = {};
      if (!state.draft.comentarios) state.draft.comentarios = {};
      if (!state.draft.metadatos) state.draft.metadatos = {};
      buildFlatBlocks();
      renderForm();
    } catch (err) {
      renderErrorScreen(err.message || 'No se pudo cargar el cuestionario.');
    }
  }

  return { init };
})();
