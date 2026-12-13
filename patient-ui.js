/**
 * Escalas Clínicas — Interfaz de Paciente y Allegado (v1.0.0)
 * - Bloques cortos con autocolapso al completarse (editable mientras sea borrador)
 * - Guardado automático en nube por bloque completado y barra inferior fija
 * - Bloqueo en solo lectura tras enviar y pantalla de confirmación sobria
 */
window.PatientUI = (function () {
  'use strict';

  const state = {
    token: '',
    assignment: null,
    scales: [],
    respuestas: {},
    comentarios: {},
    metadatos: {},
    collapsed: {},
    openComments: {},
    saving: false,
    lastSaved: '',
    dirty: false
  };

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const c = document.getElementById('toast-container');
    if (!c) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${esc(msg)}</span>`;
    c.appendChild(el);
    setTimeout(() => { el.remove(); }, 3500);
  }

  async function init(token) {
    state.token = token;
    document.body.classList.remove('theme-oled'); // Estética clara y legible siempre para el paciente
    const app = document.getElementById('app');

    try {
      const res = await window.AppAPI.patientLoad(token);
      if (res.locked) {
        renderSubmittedScreen(res.enviado_en, res.rol);
        return;
      }
      state.assignment = res.assignment;
      state.scales = res.scales || [];
      state.respuestas = (res.draft && res.draft.respuestas) || {};
      state.comentarios = (res.draft && res.draft.comentarios) || {};
      state.metadatos = (res.draft && res.draft.metadatos) || {};
      state.lastSaved = state.assignment.actualizado_en || '';

      // Autocolapsar inicialmente solo los bloques que ya estaban 100 % completos en el borrador
      state.scales.forEach(sc => {
        (sc.blocks || []).forEach(b => {
          const bKey = sc.scale_id + ':' + b.id;
          if (isBlockComplete(sc.scale_id, b)) state.collapsed[bKey] = true;
        });
      });

      renderForm();
    } catch (err) {
      app.innerHTML = `
        <header class="topbar"><div class="topbar-inner">
          <div><h1 class="brand-title">${esc(window.APP_CONFIG.APP_HEADER_TITLE)}</h1></div>
        </div></header>
        <main class="container">
          <div class="card">
            <h2 class="card-title">No se pudo abrir el cuestionario</h2>
            <p class="card-desc">${esc(err.message)}</p>
            <p class="small muted" style="margin-top:12px;">Si considerás que se trata de un error, solicitalo nuevamente al consultorio.</p>
          </div>
        </main>`;
    }
  }

  function isItemAnswered(scaleId, itemId) {
    const v = state.respuestas[scaleId] && state.respuestas[scaleId][itemId];
    return v !== undefined && v !== null && v !== '';
  }

  function isBlockComplete(scaleId, block) {
    return (block.items || []).every(it => isItemAnswered(scaleId, it.id));
  }

  function computeProgress() {
    let total = 0, answered = 0;
    state.scales.forEach(sc => {
      (sc.blocks || []).forEach(b => {
        (b.items || []).forEach(it => {
          total++;
          if (isItemAnswered(sc.scale_id, it.id)) answered++;
        });
      });
    });
    const pct = total ? Math.round((answered / total) * 100) : 0;
    return { total, answered, pct };
  }

  function renderForm() {
    const app = document.getElementById('app');
    const isAllegado = state.assignment && state.assignment.rol === 'Allegado';
    const vinculo = (state.assignment && state.assignment.vinculo) || '';
    const prog = computeProgress();

    let html = `
      <header class="topbar">
        <div class="topbar-inner">
          <div>
            <h1 class="brand-title">${esc(window.APP_CONFIG.APP_HEADER_TITLE)}</h1>
            <p class="brand-sub">${isAllegado ? 'Cuestionario para familiar / allegado' + (vinculo ? ' (' + esc(vinculo) + ')' : '') : 'Cuestionario de evaluación'}</p>
          </div>
          <span class="badge badge-primary">${prog.answered} de ${prog.total}</span>
        </div>
      </header>
      <main class="container">
        <div class="card">
          <h2 class="card-title">${isAllegado ? 'Gracias por colaborar con esta evaluación' : 'Indicaciones antes de comenzar'}</h2>
          <p class="card-desc">
            ${isAllegado
              ? 'Respondé cada afirmación pensando en cómo observás a la persona evaluada. No hay respuestas correctas ni incorrectas.'
              : 'Respondé según tu experiencia habitual. No es necesario completarlo todo de una sola vez: cada vez que terminás un bloque tu avance se guarda automáticamente y podés continuar más tarde desde tu celular o desde una computadora con este mismo enlace.'}
          </p>
          ${state.assignment.notas_asignacion ? `<p class="small muted" style="margin-top:8px;"><strong>Nota:</strong> ${esc(state.assignment.notas_asignacion)}</p>` : ''}
        </div>
    `;

    state.scales.forEach((sc, sIdx) => {
      html += `
        <section class="card scale-header-card" data-scale="${esc(sc.scale_id)}">
          <div class="card-header" style="margin-bottom:4px;">
            <div>
              <span class="badge badge-accent">Parte ${sIdx + 1} de ${state.scales.length}</span>
              <h2 class="card-title" style="margin-top:6px;">${esc(sc.titulo)}</h2>
            </div>
          </div>
          <p class="card-desc">${esc(sc.instrucciones || '')}</p>
          ${sc.escala_referencia ? `<div class="scale-ref">${esc(sc.escala_referencia)}</div>` : ''}
        </section>
      `;

      (sc.blocks || []).forEach(block => {
        const bKey = sc.scale_id + ':' + block.id;
        const complete = isBlockComplete(sc.scale_id, block);
        const collapsed = !!state.collapsed[bKey];
        const doneCount = block.items.filter(it => isItemAnswered(sc.scale_id, it.id)).length;
        const optClass = sc.options.length === 2 ? 'opt-2' : (sc.options.length === 5 ? 'opt-5' : (sc.options.length > 6 ? 'opt-bfis' : ''));

        html += `
          <div class="block-card ${complete ? 'is-complete' : ''} ${collapsed ? 'is-collapsed' : ''}" id="blk-${esc(bKey)}">
            <button type="button" class="block-head" data-toggle-block="${esc(bKey)}">
              <div class="block-title-wrap">
                <span class="block-title">${esc(block.title)}</span>
                <span class="block-meta">${doneCount} de ${block.items.length} respondidas</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                ${complete ? '<span class="badge badge-ok">Completado</span>' : '<span class="badge">Pendiente</span>'}
                <span class="small muted">${collapsed ? 'Editar ▾' : 'Ocultar ▴'}</span>
              </div>
            </button>
            <div class="block-body">
        `;

        block.items.forEach(item => {
          const curVal = state.respuestas[sc.scale_id] ? state.respuestas[sc.scale_id][item.id] : undefined;
          const commKey = sc.scale_id + '.' + item.id;
          const commVal = state.comentarios[commKey] || '';
          const showComm = !!state.openComments[commKey] || commVal !== '';

          html += `
            <div class="q-item ${curVal !== undefined && curVal !== '' ? 'answered' : ''}">
              <div class="q-top">
                <span class="q-num">${item.num}</span>
                <p class="q-text">${esc(item.text)}</p>
              </div>
              <div class="opt-row ${optClass}">
                ${sc.options.map(opt => {
                  const sel = String(curVal) === String(opt.v);
                  return `<button type="button" class="opt-btn ${sel ? 'selected' : ''}" data-scale="${esc(sc.scale_id)}" data-block="${esc(block.id)}" data-item="${esc(item.id)}" data-val="${esc(opt.v)}">
                    <span class="opt-val">${esc(opt.l)}</span>
                    ${opt.d ? `<span class="opt-lbl">${esc(opt.d)}</span>` : ''}
                  </button>`;
                }).join('')}
              </div>
              <button type="button" class="q-comment-toggle" data-comm-toggle="${esc(commKey)}">
                ${showComm ? 'Ocultar comentario' : '+ Agregar comentario (opcional)'}
              </button>
              <div class="q-comment-box ${showComm ? '' : 'hidden'}">
                <input type="text" class="input" data-comm-input="${esc(commKey)}" value="${esc(commVal)}" placeholder="Podés agregar una aclaración o ejemplo si lo necesitás...">
              </div>
            </div>
          `;
        });

        html += `</div></div>`;
      });

      // Campos complementarios de la escala (ámbitos, P2–P5 de MDQ, impacto de PHQ-9)
      if (sc.extra_fields && sc.extra_fields.length > 0) {
        html += `<div class="card-subtle">`;
        sc.extra_fields.forEach(ef => {
          const cur = (state.respuestas[sc.scale_id] && state.respuestas[sc.scale_id][ef.id]) || '';
          html += `
            <div class="field" style="margin-bottom:10px;">
              <label>${esc(ef.label)}</label>
              <select class="select" data-extra-scale="${esc(sc.scale_id)}" data-extra-id="${esc(ef.id)}">
                <option value="">Seleccioná una opción...</option>
                ${(ef.options || []).map(o => `<option value="${esc(o)}" ${cur === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
              </select>
            </div>
          `;
        });
        html += `</div>`;
      }
    });

    // Comentario general opcional al cierre
    const notaGeneral = state.comentarios['_general'] || '';
    html += `
        <div class="card">
          <div class="field" style="margin-bottom:0;">
            <label>Comentarios generales o aclaraciones (opcional)</label>
            <textarea class="textarea" id="general-comment" placeholder="Si querés dejar alguna aclaración general sobre cómo completaste estas preguntas, podés escribirla acá...">${esc(notaGeneral)}</textarea>
          </div>
        </div>
      </main>

      <footer class="sticky-footer">
        <div class="sticky-footer-inner">
          <div class="progress-wrap">
            <div class="progress-top">
              <span id="prog-text">${prog.answered} de ${prog.total} (${prog.pct} %)</span>
              <span id="save-status">${formatSaveStatus()}</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" id="prog-fill" style="width:${prog.pct}%"></div></div>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn" id="btn-save-later">Guardar y seguir después</button>
            <button type="button" class="btn btn-primary" id="btn-submit-final">Enviar respuestas</button>
          </div>
        </div>
      </footer>
    `;

    app.innerHTML = html;
    bindEvents();
  }

  function formatSaveStatus() {
    if (state.saving) return 'Guardando...';
    if (state.dirty) return 'Cambios pendientes';
    if (state.lastSaved) {
      const d = new Date(state.lastSaved);
      if (!Number.isNaN(d.getTime())) {
        return 'Guardado · ' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
      }
    }
    return 'Borrador activo';
  }

  function updateFooterOnly() {
    const prog = computeProgress();
    const pt = document.getElementById('prog-text');
    const pf = document.getElementById('prog-fill');
    const ss = document.getElementById('save-status');
    if (pt) pt.textContent = `${prog.answered} de ${prog.total} (${prog.pct} %)`;
    if (pf) pf.style.width = prog.pct + '%';
    if (ss) ss.textContent = formatSaveStatus();
  }

  function bindEvents() {
    document.querySelectorAll('[data-toggle-block]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-toggle-block');
        state.collapsed[key] = !state.collapsed[key];
        const card = document.getElementById('blk-' + key);
        if (card) {
          card.classList.toggle('is-collapsed', state.collapsed[key]);
          const lbl = btn.querySelector('.small.muted');
          if (lbl) lbl.textContent = state.collapsed[key] ? 'Editar ▾' : 'Ocultar ▴';
        }
      });
    });

    document.querySelectorAll('.opt-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.getAttribute('data-scale');
        const bid = btn.getAttribute('data-block');
        const iid = btn.getAttribute('data-item');
        const rawVal = btn.getAttribute('data-val');
        const val = (rawVal === 'NO' || rawVal === 'Sí' || rawVal === 'No') ? rawVal : Number(rawVal);

        if (!state.respuestas[sid]) state.respuestas[sid] = {};
        state.respuestas[sid][iid] = val;
        state.dirty = true;

        // Respaldo inmediato en IndexedDB local
        window.AppAPI.idbPut('drafts', {
          token: state.token,
          respuestas: state.respuestas,
          comentarios: state.comentarios,
          metadatos: state.metadatos,
          updatedAt: new Date().toISOString()
        });

        // Verificar si se acaba de completar el bloque para autocolapsar y sincronizar con nube
        const sc = state.scales.find(s => s.scale_id === sid);
        const block = sc && sc.blocks.find(b => b.id === bid);
        const bKey = sid + ':' + bid;
        const justCompleted = block && isBlockComplete(sid, block);

        if (justCompleted) {
          state.collapsed[bKey] = true;
          renderForm();
          syncDraftToCloud(true);
          // Desplazar suavemente al siguiente bloque abierto
          setTimeout(() => {
            const nextOpen = document.querySelector('.block-card:not(.is-collapsed)');
            if (nextOpen) nextOpen.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 120);
        } else {
          // Actualización puntual sin redibujar toda la página (sin saltos)
          const row = btn.parentElement;
          row.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          const qItem = btn.closest('.q-item');
          if (qItem) qItem.classList.add('answered');
          // Actualizar contador del bloque
          if (block) {
            const doneCount = block.items.filter(it => isItemAnswered(sid, it.id)).length;
            const meta = document.querySelector('#blk-' + CSS.escape(bKey) + ' .block-meta');
            if (meta) meta.textContent = `${doneCount} de ${block.items.length} respondidas`;
          }
          updateFooterOnly();
        }
      });
    });

    document.querySelectorAll('[data-comm-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-comm-toggle');
        state.openComments[key] = !state.openComments[key];
        const box = btn.nextElementSibling;
        if (box) box.classList.toggle('hidden', !state.openComments[key]);
        btn.textContent = state.openComments[key] ? 'Ocultar comentario' : '+ Agregar comentario (opcional)';
      });
    });

    document.querySelectorAll('[data-comm-input]').forEach(inp => {
      inp.addEventListener('input', () => {
        const key = inp.getAttribute('data-comm-input');
        state.comentarios[key] = inp.value;
        state.dirty = true;
        updateFooterOnly();
      });
    });

    document.querySelectorAll('[data-extra-scale]').forEach(sel => {
      sel.addEventListener('change', () => {
        const sid = sel.getAttribute('data-extra-scale');
        const eid = sel.getAttribute('data-extra-id');
        if (!state.respuestas[sid]) state.respuestas[sid] = {};
        state.respuestas[sid][eid] = sel.value;
        state.dirty = true;
        syncDraftToCloud(true);
      });
    });

    const gen = document.getElementById('general-comment');
    if (gen) {
      gen.addEventListener('input', () => {
        state.comentarios['_general'] = gen.value;
        state.dirty = true;
        updateFooterOnly();
      });
    }

    const btnSave = document.getElementById('btn-save-later');
    if (btnSave) {
      btnSave.addEventListener('click', async () => {
        const ok = await syncDraftToCloud(false);
        if (ok) {
          showToast('Tu avance quedó guardado. Podés cerrar y continuar luego desde tu celular o PC con este mismo enlace.');
        }
      });
    }

    const btnSubmit = document.getElementById('btn-submit-final');
    if (btnSubmit) {
      btnSubmit.addEventListener('click', () => openSubmitModal());
    }
  }

  async function syncDraftToCloud(silent) {
    if (state.saving) return false;
    state.saving = true;
    updateFooterOnly();
    try {
      const res = await window.AppAPI.patientSaveDraft(
        state.token, state.respuestas, state.comentarios, state.metadatos
      );
      state.dirty = false;
      state.lastSaved = res.guardado_en || new Date().toISOString();
      state.saving = false;
      updateFooterOnly();
      if (!silent) return true;
      return true;
    } catch (err) {
      state.saving = false;
      updateFooterOnly();
      if (!silent) showToast('No se pudo sincronizar ahora (tu avance sigue guardado en este dispositivo).');
      return false;
    }
  }

  function openSubmitModal() {
    const prog = computeProgress();
    const missing = prog.total - prog.answered;
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <h3 class="card-title">Confirmar envío de respuestas</h3>
        <p class="card-desc">
          ${missing > 0
            ? `Te faltan responder <strong>${missing}</strong> de ${prog.total} preguntas. Podés volver para completarlas o enviar igualmente el cuestionario indicando el motivo si alguna no aplicaba.`
            : `Completaste las ${prog.total} preguntas asignadas. Una vez enviado, el cuestionario quedará bloqueado y tus respuestas llegarán únicamente al profesional.`}
        </p>
        ${missing > 0 ? `
          <div class="field" style="margin-top:12px;">
            <label>Motivo de las preguntas sin responder (opcional)</label>
            <input type="text" class="input" id="omit-reason" placeholder="Ej.: no recordaba esa etapa, prefiero conversarlo en consulta...">
          </div>` : ''}
        <div class="modal-actions">
          <button type="button" class="btn" id="m-cancel">Volver a revisar</button>
          <button type="button" class="btn btn-primary" id="m-confirm">Confirmar y enviar</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#m-cancel').addEventListener('click', () => modal.remove());
    modal.querySelector('#m-confirm').addEventListener('click', async () => {
      const btn = modal.querySelector('#m-confirm');
      btn.disabled = true;
      btn.textContent = 'Enviando...';
      const reasonEl = modal.querySelector('#omit-reason');
      if (reasonEl && reasonEl.value.trim()) {
        state.metadatos.motivo_omision = reasonEl.value.trim();
      }
      state.metadatos.completadas = prog.answered;
      state.metadatos.total_items = prog.total;
      try {
        const res = await window.AppAPI.patientSubmit(
          state.token, state.respuestas, state.comentarios, state.metadatos
        );
        modal.remove();
        renderSubmittedScreen(res.guardado_en, state.assignment.rol);
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Confirmar y enviar';
        showToast('No se pudo enviar: ' + err.message);
      }
    });
  }

  function renderSubmittedScreen(fechaIso, rol) {
    const app = document.getElementById('app');
    const fechaTxt = fechaIso ? window.Scoring.formatDateAR(fechaIso) : '';
    app.innerHTML = `
      <header class="topbar">
        <div class="topbar-inner">
          <div><h1 class="brand-title">${esc(window.APP_CONFIG.APP_HEADER_TITLE)}</h1></div>
        </div>
      </header>
      <main class="container">
        <div class="card" style="text-align:center;padding:34px 22px;">
          <span class="badge badge-ok" style="margin-bottom:10px;">Respuestas enviadas</span>
          <h2 class="card-title" style="font-size:1.25rem;">Muchas gracias por tu tiempo</h2>
          <p class="card-desc" style="max-width:520px;margin:10px auto 0;">
            ${rol === 'Allegado'
              ? 'Tus respuestas fueron registradas correctamente y quedarán disponibles exclusivamente para el profesional durante la evaluación.'
              : 'Tus respuestas fueron registradas correctamente. El profesional revisará el cuestionario completo y lo conversarán juntos en la consulta.'}
          </p>
          ${fechaTxt ? `<p class="small muted" style="margin-top:14px;">Fecha de registro: ${esc(fechaTxt)}</p>` : ''}
          <p class="small muted" style="margin-top:6px;">Ya podés cerrar esta ventana.</p>
        </div>
      </main>
    `;
  }

  return { init };
})();
