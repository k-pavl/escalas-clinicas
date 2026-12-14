/**
 * Escalas Clínicas — Motor de Escalas Heteroadministradas en Consulta (v1.1.0)
 * Inaugurado con DIVA-5 (3.ª ed., adaptación al español rioplatense formal).
 * - Autoguardado local en IndexedDB ante cada clic.
 * - Guardado como Borrador o Finalizada en Google Sheets (hoja Entrevistas_Clinicas).
 * - Contadores en vivo de criterios A1–A9 y H/I 1–9 (Adultez e Infancia) + presentación sugerida.
 */
window.InterviewUI = (function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  let ctx = null; // { patient, displayName, def, entrevista, section, onClose, onSaved, showToast }

  function defaultDivaDatos() {
    return {
      criterios: {},
      criterio_b: { desde_siempre: '', edad_inicio: '' },
      disfuncion: {},
      disfuncion_adulto_ge2: '',
      disfuncion_infancia_ge2: '',
      particularidades: '',
      criterio_e_descartado: '',
      criterio_e_otro: '',
      hetero: {
        padres_apoyo: 'no_procede', padres_quien: '',
        pareja_apoyo: 'no_procede', pareja_quien: '',
        informes_apoyo: 'no_procede', explicacion: ''
      },
      diagnostico_code: '',
      remision_parcial: false,
      gravedad: ''
    };
  }

  function ensureCrit(id) {
    if (!ctx.entrevista.datos.criterios) ctx.entrevista.datos.criterios = {};
    if (!ctx.entrevista.datos.criterios[id]) {
      ctx.entrevista.datos.criterios[id] = {
        adulto_presente: '', infancia_presente: '',
        adulto_ejemplos: [], infancia_ejemplos: [],
        adulto_otros: '', infancia_otros: ''
      };
    }
    return ctx.entrevista.datos.criterios[id];
  }

  function ensureDisf(id) {
    if (!ctx.entrevista.datos.disfuncion) ctx.entrevista.datos.disfuncion = {};
    if (!ctx.entrevista.datos.disfuncion[id]) {
      ctx.entrevista.datos.disfuncion[id] = { adulto_ejemplos: [], infancia_ejemplos: [], adulto_otros: '', infancia_otros: '' };
    }
    return ctx.entrevista.datos.disfuncion[id];
  }

  async function saveLocalCache() {
    if (!ctx) return;
    const key = 'interview_draft_' + ctx.patient.paciente_id + '_' + (ctx.entrevista.entrevista_id || 'new');
    await window.AppAPI.idbPut('kv', { key, entrevista: ctx.entrevista, updatedAt: new Date().toISOString() });
  }

  function updateCountersDOM() {
    const r = window.AppScoring.scoreDiva5(ctx.entrevista.datos, ctx.def);
    const el = document.getElementById('diva-live-counters');
    if (!el) return;
    el.innerHTML = `
      <span class="badge ${r.adulto_a >= 5 ? 'badge-alert' : 'badge-primary'}">Adultez A: ${r.adulto_a}/9</span>
      <span class="badge ${r.adulto_hi >= 5 ? 'badge-alert' : 'badge-primary'}">Adultez H/I: ${r.adulto_hi}/9</span>
      <span class="badge ${r.infancia_a >= 3 ? 'badge-warn' : ''}">Infancia A: ${r.infancia_a}/9</span>
      <span class="badge ${r.infancia_hi >= 3 ? 'badge-warn' : ''}">Infancia H/I: ${r.infancia_hi}/9</span>
    `;
  }

  function renderCriterionCard(c) {
    const st = ensureCrit(c.id);
    const renderStage = (stageKey, title, examples, presentKey, exKey, otherKey) => `
      <div class="diva-stage-box">
        <div class="diva-stage-title">
          <span>${esc(title)}</span>
          <span class="small muted">${(st[exKey] || []).length} tildado(s)</span>
        </div>
        <div class="diva-ex-list">
          ${examples.map((txt, idx) => `
            <label class="diva-ex-item">
              <input type="checkbox" data-diva-ex="${esc(c.id)}" data-stage="${exKey}" value="${idx}" ${(st[exKey] || []).indexOf(idx) !== -1 ? 'checked' : ''}>
              <span>${esc(txt)}</span>
            </label>
          `).join('')}
        </div>
        <input type="text" class="input" style="padding:6px 9px;font-size:0.84rem;" data-diva-other="${esc(c.id)}" data-stage="${otherKey}" value="${esc(st[otherKey] || '')}" placeholder="Otros ejemplos relatados...">
        <div class="diva-present-row">
          <strong class="small">Síntoma presente:</strong>
          <div class="yn-toggle">
            <button type="button" class="yn-pill ${st[presentKey] === 'Sí' ? 'active-yes' : ''}" data-diva-yn="${esc(c.id)}" data-stage="${presentKey}" data-val="Sí">Sí</button>
            <button type="button" class="yn-pill ${st[presentKey] === 'No' ? 'active-no' : ''}" data-diva-yn="${esc(c.id)}" data-stage="${presentKey}" data-val="No">No</button>
          </div>
        </div>
      </div>
    `;

    return `
      <div class="diva-criterion-card">
        <p class="diva-criterion-q"><span class="badge badge-primary" style="margin-right:6px;">${esc(c.id)} · ${esc(c.dsm_code)}</span> ${esc(c.pregunta)}</p>
        ${c.nota_pie ? `<p class="small muted" style="margin:-4px 0 8px;">${esc(c.nota_pie)}</p>` : ''}
        <div class="diva-2col">
          ${renderStage('adulto', 'Edad adulta (últimos 6 meses)', c.adulto, 'adulto_presente', 'adulto_ejemplos', 'adulto_otros')}
          ${renderStage('infancia', 'Infancia (5 a 12 años)', c.infancia, 'infancia_presente', 'infancia_ejemplos', 'infancia_otros')}
        </div>
      </div>
    `;
  }

  function renderPart3() {
    const d = ctx.entrevista.datos;
    const cb = d.criterio_b || { desde_siempre: '', edad_inicio: '' };
    return `
      <div class="card">
        <h3 class="card-title">Criterio B — Edad de inicio</h3>
        <p class="card-desc">¿Los síntomas citados de inatención y/o hiperactividad-impulsividad estuvieron presentes desde siempre (varios síntomas antes de los 12 años)?</p>
        <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-top:10px;">
          <div class="yn-toggle">
            <button type="button" class="yn-pill ${cb.desde_siempre === 'Sí' ? 'active-yes' : ''}" data-diva-cb="Sí">Sí (antes de los 12 años)</button>
            <button type="button" class="yn-pill ${cb.desde_siempre === 'No' ? 'active-no' : ''}" data-diva-cb="No">No (inicio posterior)</button>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <label class="small muted">Edad aproximada de inicio:</label>
            <input type="number" id="diva-edad-inicio" class="input" style="width:90px;padding:6px 8px;" min="2" max="80" value="${esc(cb.edad_inicio || '')}" placeholder="años">
          </div>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title">Criterios C y D — Disfunción en las 5 áreas de la vida diaria</h3>
        <p class="card-desc">Marcá los ejemplos reconocidos en edad adulta y en infancia/adolescencia.</p>
      </div>

      ${ctx.def.parte3_disfuncion.map(dom => {
        const st = ensureDisf(dom.id);
        return `
          <div class="diva-criterion-card">
            <div class="diva-2col">
              <div class="diva-stage-box">
                <div class="diva-stage-title"><span>Adultez — ${esc(dom.titulo_adulto)}</span></div>
                <div class="diva-ex-list">
                  ${dom.adulto.map((txt, idx) => `
                    <label class="diva-ex-item">
                      <input type="checkbox" data-diva-disf="${esc(dom.id)}" data-stage="adulto_ejemplos" value="${idx}" ${(st.adulto_ejemplos || []).indexOf(idx) !== -1 ? 'checked' : ''}>
                      <span>${esc(txt)}</span>
                    </label>
                  `).join('')}
                </div>
                <input type="text" class="input" style="padding:6px 9px;font-size:0.84rem;" data-diva-disf-other="${esc(dom.id)}" data-stage="adulto_otros" value="${esc(st.adulto_otros || '')}" placeholder="Otros ejemplos...">
              </div>
              <div class="diva-stage-box">
                <div class="diva-stage-title"><span>Infancia/Adolesc. — ${esc(dom.titulo_infancia)}</span></div>
                <div class="diva-ex-list">
                  ${dom.infancia.map((txt, idx) => `
                    <label class="diva-ex-item">
                      <input type="checkbox" data-diva-disf="${esc(dom.id)}" data-stage="infancia_ejemplos" value="${idx}" ${(st.infancia_ejemplos || []).indexOf(idx) !== -1 ? 'checked' : ''}>
                      <span>${esc(txt)}</span>
                    </label>
                  `).join('')}
                </div>
                <input type="text" class="input" style="padding:6px 9px;font-size:0.84rem;" data-diva-disf-other="${esc(dom.id)}" data-stage="infancia_otros" value="${esc(st.infancia_otros || '')}" placeholder="Otros ejemplos...">
              </div>
            </div>
          </div>
        `;
      }).join('')}

      <div class="card">
        <div class="form-grid">
          <div class="field">
            <label>Edad adulta: ¿disfunción en ≥2 campos?</label>
            <div class="yn-toggle">
              <button type="button" class="yn-pill ${d.disfuncion_adulto_ge2 === 'Sí' ? 'active-yes' : ''}" data-diva-ge2="disfuncion_adulto_ge2" data-val="Sí">Sí</button>
              <button type="button" class="yn-pill ${d.disfuncion_adulto_ge2 === 'No' ? 'active-no' : ''}" data-diva-ge2="disfuncion_adulto_ge2" data-val="No">No</button>
            </div>
          </div>
          <div class="field">
            <label>Infancia / Adolescencia: ¿disfunción en ≥2 campos?</label>
            <div class="yn-toggle">
              <button type="button" class="yn-pill ${d.disfuncion_infancia_ge2 === 'Sí' ? 'active-yes' : ''}" data-diva-ge2="disfuncion_infancia_ge2" data-val="Sí">Sí</button>
              <button type="button" class="yn-pill ${d.disfuncion_infancia_ge2 === 'No' ? 'active-no' : ''}" data-diva-ge2="disfuncion_infancia_ge2" data-val="No">No</button>
            </div>
          </div>
        </div>
        <div class="field" style="margin-top:8px;">
          <label>Particularidades eventuales / notas de entrevista</label>
          <textarea id="diva-partic" class="textarea" placeholder="Observaciones clínicas, contexto de la entrevista, estrategias compensatorias...">${esc(d.particularidades || '')}</textarea>
        </div>
      </div>
    `;
  }

  function renderSummary() {
    const d = ctx.entrevista.datos;
    const h = d.hetero || {};
    const r = window.AppScoring.scoreDiva5(d, ctx.def);
    const chosenCode = d.diagnostico_code || r.sugerido_code;

    return `
      <div class="card">
        <h3 class="card-title">Resumen de síntomas y Formulario de puntuación DSM-5</h3>
        <div class="kpi-grid" style="margin-top:12px;">
          <div class="kpi-card">
            <div class="kpi-label">Adultez — Inatención</div>
            <div class="kpi-val">${r.adulto_a} / 9</div>
            <div class="kpi-sub">${r.adulto_a >= 5 ? 'Cumple umbral adulto (≥5)' : 'Bajo umbral adulto (<5)'}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Adultez — Hiperact./Imp.</div>
            <div class="kpi-val">${r.adulto_hi} / 9</div>
            <div class="kpi-sub">${r.adulto_hi >= 5 ? 'Cumple umbral adulto (≥5)' : 'Bajo umbral adulto (<5)'}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Infancia — Inatención</div>
            <div class="kpi-val">${r.infancia_a} / 9</div>
            <div class="kpi-sub">${r.infancia_a >= 3 ? 'Varios síntomas (<12 a)' : '<3 síntomas'}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Infancia — Hiperact./Imp.</div>
            <div class="kpi-val">${r.infancia_hi} / 9</div>
            <div class="kpi-sub">${r.infancia_hi >= 3 ? 'Varios síntomas (<12 a)' : '<3 síntomas'}</div>
          </div>
        </div>

        <div class="alert-banner alert-info">
          <strong>Presentación sugerida automáticamente por conteo DSM-5:</strong>
          ${esc((ctx.def.diagnosticos_dsm5.find(x => x.code === r.sugerido_code) || {}).label || '—')}
        </div>

        <div class="field">
          <label>Criterio E: ¿los síntomas NO se explican mejor por otro trastorno psíquico?</label>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
            <div class="yn-toggle">
              <button type="button" class="yn-pill ${d.criterio_e_descartado === 'Sí' ? 'active-yes' : ''}" data-diva-ce="Sí">Sí (descartado otro trastorno)</button>
              <button type="button" class="yn-pill ${d.criterio_e_descartado === 'No' ? 'active-no' : ''}" data-diva-ce="No">No (mejor explicado por otro)</button>
            </div>
            <input type="text" id="diva-ce-otro" class="input" style="flex:1;min-width:220px;" value="${esc(d.criterio_e_otro || '')}" placeholder="Especificar diagnóstico diferencial si corresponde...">
          </div>
        </div>

        <hr class="divider">
        <h4 style="margin:0 0 8px;">Apoyo de información colateral (heteroanamnesis)</h4>
        <div class="form-grid">
          <div class="field">
            <label>Padres / hermanos / otros</label>
            <select id="diva-het-padres" class="select">
              <option value="no_procede" ${h.padres_apoyo === 'no_procede' ? 'selected' : ''}>No procede</option>
              <option value="0" ${h.padres_apoyo === '0' ? 'selected' : ''}>0 — Poco o nada de apoyo</option>
              <option value="1" ${h.padres_apoyo === '1' ? 'selected' : ''}>1 — Un poco de apoyo</option>
              <option value="2" ${h.padres_apoyo === '2' ? 'selected' : ''}>2 — Un apoyo claro</option>
            </select>
            <input type="text" id="diva-het-padres-q" class="input" style="margin-top:4px;" value="${esc(h.padres_quien || '')}" placeholder="¿Con quién se realizó?">
          </div>
          <div class="field">
            <label>Pareja / amigo/a íntimo/a / otros</label>
            <select id="diva-het-pareja" class="select">
              <option value="no_procede" ${h.pareja_apoyo === 'no_procede' ? 'selected' : ''}>No procede</option>
              <option value="0" ${h.pareja_apoyo === '0' ? 'selected' : ''}>0 — Poco o nada de apoyo</option>
              <option value="1" ${h.pareja_apoyo === '1' ? 'selected' : ''}>1 — Un poco de apoyo</option>
              <option value="2" ${h.pareja_apoyo === '2' ? 'selected' : ''}>2 — Un apoyo claro</option>
            </select>
            <input type="text" id="diva-het-pareja-q" class="input" style="margin-top:4px;" value="${esc(h.pareja_quien || '')}" placeholder="¿Con quién se realizó?">
          </div>
          <div class="field">
            <label>Informes escolares / boletines</label>
            <select id="diva-het-inf" class="select">
              <option value="no_procede" ${h.informes_apoyo === 'no_procede' ? 'selected' : ''}>No procede</option>
              <option value="0" ${h.informes_apoyo === '0' ? 'selected' : ''}>0 — Poco o nada de apoyo</option>
              <option value="1" ${h.informes_apoyo === '1' ? 'selected' : ''}>1 — Un poco de apoyo</option>
              <option value="2" ${h.informes_apoyo === '2' ? 'selected' : ''}>2 — Un apoyo claro</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>Explicación / comentarios sobre heteroanamnesis</label>
          <input type="text" id="diva-het-exp" class="input" value="${esc(h.explicacion || '')}" placeholder="Aclaraciones breves sobre el grado de concordancia...">
        </div>

        <hr class="divider">
        <h4 style="margin:0 0 8px;">Conclusión diagnóstica DSM-5</h4>
        <div class="form-grid">
          <div class="field">
            <label>Diagnóstico de TDAH</label>
            <select id="diva-diag" class="select">
              ${ctx.def.diagnosticos_dsm5.map(dg => `<option value="${esc(dg.code)}" ${chosenCode === dg.code ? 'selected' : ''}>${esc(dg.label)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Gravedad</label>
            <select id="diva-grav" class="select">
              <option value="">Sin especificar</option>
              <option value="Leve" ${d.gravedad === 'Leve' ? 'selected' : ''}>Leve</option>
              <option value="Moderada" ${d.gravedad === 'Moderada' ? 'selected' : ''}>Moderada</option>
              <option value="Grave" ${d.gravedad === 'Grave' ? 'selected' : ''}>Grave</option>
            </select>
          </div>
        </div>
        <label class="checkbox-pill" style="margin-top:4px;">
          <input type="checkbox" id="diva-remision" ${d.remision_parcial ? 'checked' : ''}>
          <span>En remisión parcial</span>
        </label>
      </div>
    `;
  }

  function render() {
    const app = document.getElementById('app');
    const sec = ctx.section;
    let bodyHtml = '';
    if (sec === 'p1') bodyHtml = ctx.def.parte1_inatencion.map(renderCriterionCard).join('');
    if (sec === 'p2') bodyHtml = ctx.def.parte2_hiperactividad.map(renderCriterionCard).join('');
    if (sec === 'p3') bodyHtml = renderPart3();
    if (sec === 'resumen') bodyHtml = renderSummary();

    app.innerHTML = `
      <header class="topbar">
        <div class="topbar-inner">
          <div>
            <h1 class="brand-title">${esc(ctx.def.titulo)}</h1>
            <p class="brand-sub">Paciente: <strong>${esc(ctx.displayName)}</strong> · Entrevista heteroadministrada en consulta</p>
          </div>
          <div class="topbar-actions">
            <input type="date" id="diva-fecha" class="input" style="width:155px;padding:5px 8px;" value="${esc(ctx.entrevista.fecha || new Date().toISOString().slice(0, 10))}">
            <button type="button" class="btn btn-sm" id="diva-save-draft">Guardar borrador</button>
            <button type="button" class="btn btn-sm btn-primary" id="diva-finish">Finalizar entrevista</button>
            <button type="button" class="btn btn-sm btn-ghost" id="diva-back">Volver</button>
          </div>
        </div>
      </header>

      <main class="container-wide">
        <div class="diva-sticky-bar">
          <div class="diva-counters" id="diva-live-counters"></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm ${sec === 'p1' ? 'btn-primary' : ''}" data-diva-sec="p1">Parte 1: Inatención (A1–A9)</button>
            <button type="button" class="btn btn-sm ${sec === 'p2' ? 'btn-primary' : ''}" data-diva-sec="p2">Parte 2: Hiperact./Imp. (H/I 1–9)</button>
            <button type="button" class="btn btn-sm ${sec === 'p3' ? 'btn-primary' : ''}" data-diva-sec="p3">Parte 3: Inicio y Disfunción</button>
            <button type="button" class="btn btn-sm ${sec === 'resumen' ? 'btn-primary' : ''}" data-diva-sec="resumen">Resumen DSM-5</button>
          </div>
        </div>

        <div class="alert-banner alert-info" style="font-size:0.84rem;">
          ${esc(ctx.def.instrucciones_previas)}
        </div>

        ${bodyHtml}
      </main>
    `;

    updateCountersDOM();
    bindEvents();
  }

  async function persistToServer(estado) {
    const r = window.AppScoring.scoreDiva5(ctx.entrevista.datos, ctx.def);
    if (!ctx.entrevista.datos.diagnostico_code) ctx.entrevista.datos.diagnostico_code = r.sugerido_code;
    const payload = {
      ...ctx.entrevista,
      estado,
      resumen: window.AppScoring.scoreDiva5(ctx.entrevista.datos, ctx.def)
    };
    const res = await window.AppAPI.clinicianSaveInterview(payload);
    ctx.entrevista = res.entrevista;
    await saveLocalCache();
    ctx.showToast(estado === 'Finalizada' ? 'Entrevista DIVA-5 guardada y finalizada.' : 'Borrador de DIVA-5 guardado en Google Sheets.');
    if (ctx.onSaved) ctx.onSaved(res.entrevista);
  }

  function bindEvents() {
    document.getElementById('diva-back').addEventListener('click', () => ctx.onClose());
    document.getElementById('diva-fecha').addEventListener('change', (e) => { ctx.entrevista.fecha = e.target.value; saveLocalCache(); });

    document.getElementById('diva-save-draft').addEventListener('click', async (ev) => {
      ev.target.disabled = true;
      try { await persistToServer('Borrador'); }
      catch (e) { ctx.showToast('Error al guardar: ' + e.message); }
      finally { ev.target.disabled = false; }
    });
    document.getElementById('diva-finish').addEventListener('click', async (ev) => {
      ev.target.disabled = true;
      try { await persistToServer('Finalizada'); ctx.onClose(); }
      catch (e) { ctx.showToast('Error al finalizar: ' + e.message); ev.target.disabled = false; }
    });

    document.querySelectorAll('[data-diva-sec]').forEach(btn => {
      btn.addEventListener('click', () => { ctx.section = btn.getAttribute('data-diva-sec'); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    });

    // Parte 1 y 2: checkboxes, otros, Sí/No
    document.querySelectorAll('[data-diva-ex]').forEach(cb => {
      cb.addEventListener('change', () => {
        const st = ensureCrit(cb.getAttribute('data-diva-ex'));
        const key = cb.getAttribute('data-stage');
        const idx = Number(cb.value);
        const arr = st[key] || [];
        if (cb.checked && arr.indexOf(idx) === -1) arr.push(idx);
        if (!cb.checked) st[key] = arr.filter(x => x !== idx);
        else st[key] = arr;
        saveLocalCache();
      });
    });
    document.querySelectorAll('[data-diva-other]').forEach(inp => {
      inp.addEventListener('input', () => {
        const st = ensureCrit(inp.getAttribute('data-diva-other'));
        st[inp.getAttribute('data-stage')] = inp.value;
        saveLocalCache();
      });
    });
    document.querySelectorAll('[data-diva-yn]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cid = btn.getAttribute('data-diva-yn');
        const key = btn.getAttribute('data-stage');
        const val = btn.getAttribute('data-val');
        const st = ensureCrit(cid);
        st[key] = st[key] === val ? '' : val;
        // Actualizar estado visual de ese grupo sin re-renderizar toda la página
        btn.parentElement.querySelectorAll('.yn-pill').forEach(p => p.classList.remove('active-yes', 'active-no'));
        if (st[key] === 'Sí') btn.classList.add('active-yes');
        if (st[key] === 'No') btn.classList.add('active-no');
        updateCountersDOM();
        saveLocalCache();
      });
    });

    // Parte 3
    document.querySelectorAll('[data-diva-cb]').forEach(btn => {
      btn.addEventListener('click', () => {
        ctx.entrevista.datos.criterio_b.desde_siempre = btn.getAttribute('data-diva-cb');
        saveLocalCache();
        render();
      });
    });
    const edIni = document.getElementById('diva-edad-inicio');
    if (edIni) edIni.addEventListener('input', () => { ctx.entrevista.datos.criterio_b.edad_inicio = edIni.value; saveLocalCache(); });

    document.querySelectorAll('[data-diva-disf]').forEach(cb => {
      cb.addEventListener('change', () => {
        const st = ensureDisf(cb.getAttribute('data-diva-disf'));
        const key = cb.getAttribute('data-stage');
        const idx = Number(cb.value);
        const arr = st[key] || [];
        if (cb.checked && arr.indexOf(idx) === -1) arr.push(idx);
        else if (!cb.checked) st[key] = arr.filter(x => x !== idx);
        saveLocalCache();
      });
    });
    document.querySelectorAll('[data-diva-disf-other]').forEach(inp => {
      inp.addEventListener('input', () => { ensureDisf(inp.getAttribute('data-diva-disf-other'))[inp.getAttribute('data-stage')] = inp.value; saveLocalCache(); });
    });
    document.querySelectorAll('[data-diva-ge2]').forEach(btn => {
      btn.addEventListener('click', () => {
        ctx.entrevista.datos[btn.getAttribute('data-diva-ge2')] = btn.getAttribute('data-val');
        saveLocalCache();
        render();
      });
    });
    const partic = document.getElementById('diva-partic');
    if (partic) partic.addEventListener('input', () => { ctx.entrevista.datos.particularidades = partic.value; saveLocalCache(); });

    // Resumen DSM-5
    document.querySelectorAll('[data-diva-ce]').forEach(btn => {
      btn.addEventListener('click', () => { ctx.entrevista.datos.criterio_e_descartado = btn.getAttribute('data-diva-ce'); saveLocalCache(); render(); });
    });
    const ceOtro = document.getElementById('diva-ce-otro');
    if (ceOtro) ceOtro.addEventListener('input', () => { ctx.entrevista.datos.criterio_e_otro = ceOtro.value; saveLocalCache(); });

    const bindVal = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('change', () => { fn(el); saveLocalCache(); }); };
    const bindInp = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('input', () => { fn(el); saveLocalCache(); }); };
    const h = ctx.entrevista.datos.hetero || (ctx.entrevista.datos.hetero = {});
    bindVal('diva-het-padres', el => { h.padres_apoyo = el.value; });
    bindInp('diva-het-padres-q', el => { h.padres_quien = el.value; });
    bindVal('diva-het-pareja', el => { h.pareja_apoyo = el.value; });
    bindInp('diva-het-pareja-q', el => { h.pareja_quien = el.value; });
    bindVal('diva-het-inf', el => { h.informes_apoyo = el.value; });
    bindInp('diva-het-exp', el => { h.explicacion = el.value; });
    bindVal('diva-diag', el => { ctx.entrevista.datos.diagnostico_code = el.value; });
    bindVal('diva-grav', el => { ctx.entrevista.datos.gravedad = el.value; });
    bindVal('diva-remision', el => { ctx.entrevista.datos.remision_parcial = el.checked; });
  }

  function open(options) {
    const existing = options.entrevista;
    const baseDatos = defaultDivaDatos();
    const datos = existing && existing.datos ? { ...baseDatos, ...existing.datos, hetero: { ...baseDatos.hetero, ...(existing.datos.hetero || {}) }, criterio_b: { ...baseDatos.criterio_b, ...(existing.datos.criterio_b || {}) } } : baseDatos;

    ctx = {
      patient: options.patient,
      displayName: options.displayName,
      def: options.def,
      entrevista: existing ? { ...existing, datos } : {
        entrevista_id: '',
        paciente_id: options.patient.paciente_id,
        instrumento_id: options.def.instrumento_id,
        version: options.def.version || '1.0',
        fecha: new Date().toISOString().slice(0, 10),
        estado: 'Borrador',
        datos
      },
      section: 'p1',
      onClose: options.onClose,
      onSaved: options.onSaved,
      showToast: options.showToast
    };
    render();
    window.scrollTo({ top: 0 });
  }

  return { open };
})();
