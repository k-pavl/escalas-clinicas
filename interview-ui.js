/**
 * Escalas Clínicas — Motor Unificado de Escalas Heteroadministradas en Consulta (v1.9.2)
 * Soporta: DIVA-5, C-SSRS, MADRS, YMRS, Bipolarity Index (BI), Y-BOCS y FAST.
 */
window.InterviewUI = (function () {
  'use strict';
  const esc = s => window.AppRegistry.esc(s);
  let ctx = null;

  function defaultDataFor(instId) {
    if (instId === 'diva5') return { criterios: {}, criterio_b: { desde_siempre: '', edad_inicio: '' }, disfuncion: {}, disfuncion_adulto_ge2: '', disfuncion_infancia_ge2: '', particularidades: '', criterio_e_descartado: '', criterio_e_otro: '', hetero: { padres_apoyo: 'no_procede', padres_quien: '', pareja_apoyo: 'no_procede', pareja_quien: '', informes_apoyo: 'no_procede', explicacion: '' }, diagnostico_code: '', remision_parcial: false, gravedad: '' };
    if (instId === 'cssrs') return { q1: '', q2: '', q3: '', q4: '', q5: '', q6_vida: '', q6_3m: '', notas: '' };
    if (instId === 'madrs' || instId === 'ymrs' || instId === 'ybocs' || instId === 'fast') return { items: {}, notas: '' };
    if (instId === 'bipolarity_index') return { episodio: null, inicio: null, curso: null, respuesta: null, familia: null, notas: '' };
    return { notas: '' };
  }

  function getDraftKey() { return ctx ? ('interview_draft_' + ctx.patient.paciente_id + '_' + ctx.def.instrumento_id + '_' + (ctx.entrevista.entrevista_id || 'new')) : ''; }
  function onBeforeUnload(ev) { if (ctx && ctx.dirty) { ev.preventDefault(); ev.returnValue = ''; } }
  async function saveLocalCache() { if (!ctx) return; ctx.dirty = true; await window.AppAPI.idbPut('kv', { key: getDraftKey(), entrevista: ctx.entrevista, updatedAt: new Date().toISOString() }); }
  async function clearLocalCache() { const k = getDraftKey(); if (k) await window.AppAPI.idbDelete('kv', k); if (ctx) ctx.dirty = false; }
  function closeInterview() { window.removeEventListener('beforeunload', onBeforeUnload); if (ctx && ctx.onClose) ctx.onClose(); }

  function ensureCrit(id) {
    if (!ctx.entrevista.datos.criterios) ctx.entrevista.datos.criterios = {};
    if (!ctx.entrevista.datos.criterios[id]) ctx.entrevista.datos.criterios[id] = { adulto_presente: '', infancia_presente: '', adulto_ejemplos: [], infancia_ejemplos: [], adulto_otros: '', infancia_otros: '' };
    return ctx.entrevista.datos.criterios[id];
  }
  function ensureDisf(id) {
    if (!ctx.entrevista.datos.disfuncion) ctx.entrevista.datos.disfuncion = {};
    if (!ctx.entrevista.datos.disfuncion[id]) ctx.entrevista.datos.disfuncion[id] = { adulto_ejemplos: [], infancia_ejemplos: [], adulto_otros: '', infancia_otros: '' };
    return ctx.entrevista.datos.disfuncion[id];
  }

  function renderLiveBadge() {
    const inst = ctx.def.instrumento_id, r = window.AppScoring.scoreInterview(inst, ctx.entrevista.datos, ctx.def);
    if (inst === 'diva5') return `<span class="badge ${r.adulto_a >= 5 ? 'badge-alert' : 'badge-primary'}">Adultez A: ${r.adulto_a}/9</span><span class="badge ${r.adulto_hi >= 5 ? 'badge-alert' : 'badge-primary'}">H/I: ${r.adulto_hi}/9</span><span class="badge ${r.infancia_a >= 3 ? 'badge-warn' : ''}">Inf. A: ${r.infancia_a}/9</span><span class="badge ${r.infancia_hi >= 3 ? 'badge-warn' : ''}">Inf. H/I: ${r.infancia_hi}/9</span>`;
    if (inst === 'cssrs') return `<span class="level-pill level-${r.level}">${esc(r.label)}</span>`;
    if (inst === 'madrs' || inst === 'ymrs' || inst === 'ybocs' || inst === 'fast') return `<span class="badge badge-primary">Total: ${r.total}/${r.max}</span><span class="level-pill level-${r.level}">${esc(r.label)}</span>`;
    if (inst === 'bipolarity_index') return `<span class="badge badge-primary">Total: ${r.total}/100</span><span class="level-pill level-${r.level}">${esc(r.label)}</span>`;
    return '';
  }
  function updateLiveBar() { const el = document.getElementById('int-live-counters'); if (el) el.innerHTML = renderLiveBadge(); }

  function renderCssrsBody() {
    const d = ctx.entrevista.datos, q2No = d.q2 === 'No', pc = ctx.def.pregunta_conducta;
    return `${ctx.def.preguntas_ideacion.map(q => {
      const sk = q2No && (q.num >= 3 && q.num <= 5);
      return `<div class="card" style="${sk ? 'opacity:0.55;' : ''}"><div class="card-header" style="margin-bottom:6px;"><div><h3 class="card-title">${q.num}. ${esc(q.titulo)}</h3><p class="card-desc">${esc(q.texto)}</p>${sk ? '<p class="small muted"><em>Salteada porque P2 fue «No».</em></p>' : ''}</div><div class="yn-toggle"><button type="button" class="yn-pill ${d[q.id] === 'Sí' ? 'active-yes' : ''}" data-cssrs="${esc(q.id)}" data-val="Sí" ${sk ? 'disabled' : ''}>Sí</button><button type="button" class="yn-pill ${d[q.id] === 'No' ? 'active-no' : ''}" data-cssrs="${esc(q.id)}" data-val="No" ${sk ? 'disabled' : ''}>No</button></div></div></div>`;
    }).join('')}
    <div class="card" style="border-left:4px solid var(--alert-text);">
      <div class="card-header" style="margin-bottom:8px;"><div><h3 class="card-title">6. ${esc(pc.titulo)}</h3><p class="card-desc">${esc(pc.texto_vida)}</p></div><div class="yn-toggle"><button type="button" class="yn-pill ${d[pc.id_vida] === 'Sí' ? 'active-yes' : ''}" data-cssrs="${esc(pc.id_vida)}" data-val="Sí">Sí</button><button type="button" class="yn-pill ${d[pc.id_vida] === 'No' ? 'active-no' : ''}" data-cssrs="${esc(pc.id_vida)}" data-val="No">No</button></div></div>
      ${d[pc.id_vida] === 'Sí' ? `<div class="card-subtle" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:0;"><span class="small"><strong>${esc(pc.texto_3m)}</strong></span><div class="yn-toggle"><button type="button" class="yn-pill ${d[pc.id_3m] === 'Sí' ? 'active-yes' : ''}" data-cssrs="${esc(pc.id_3m)}" data-val="Sí">Sí (≤3 m)</button><button type="button" class="yn-pill ${d[pc.id_3m] === 'No' ? 'active-no' : ''}" data-cssrs="${esc(pc.id_3m)}" data-val="No">No (>3 m)</button></div></div>` : ''}
    </div>
    <div class="card"><div class="field" style="margin-bottom:0;"><label>Notas clínicas, factores protectores y plan de seguridad</label><textarea id="int-notes" class="textarea" rows="3">${esc(d.notas || '')}</textarea></div></div>`;
  }

  function renderRubricBody() {
    const itemsMap = ctx.entrevista.datos.items || (ctx.entrevista.datos.items = {});
    return `${ctx.def.items.map(it => {
      const cur = itemsMap[it.id];
      const hasOpts = Array.isArray(it.opciones) && it.opciones.length > 0;
      const vals = hasOpts ? it.opciones.map(o => o.v) : Array.from({ length: (it.max || 4) + 1 }, (_, n) => n);
      const rawTitle = String(it.titulo || '');
      const cleanTitle = rawTitle.indexOf(it.num + '.') === 0 ? rawTitle : `${it.num}. ${rawTitle}`;
      const descText = it.desc || it.descripcion || '';
      const anchorsHtml = hasOpts
        ? it.opciones.map(o => `<div>${esc(o.l)}</div>`).join('')
        : Object.entries(it.anchors || {}).map(([k, txt]) => `<div><strong>${esc(k)}:</strong> ${esc(txt)}</div>`).join('');
      return `<div class="card"><h3 class="card-title">${esc(cleanTitle)}</h3>${descText ? `<p class="card-desc">${esc(descText)}</p>` : ''}
        <div class="rubric-opt-grid">${vals.map(v => `<button type="button" class="rubric-btn ${cur === v ? 'selected' : ''}" data-rubric-item="${esc(it.id)}" data-rubric-val="${v}">${v}</button>`).join('')}</div>
        <div class="rubric-anchors">${anchorsHtml}</div>
      </div>`;
    }).join('')}<div class="card"><div class="field" style="margin-bottom:0;"><label>Observaciones clínicas</label><textarea id="int-notes" class="textarea" rows="3">${esc(ctx.entrevista.datos.notas || '')}</textarea></div></div>`;
  }

  function renderBiBody() {
    const d = ctx.entrevista.datos;
    return `${ctx.def.dominios.map(dom => `<div class="card"><h3 class="card-title" style="margin-bottom:10px;">${esc(dom.titulo)}</h3><div style="display:grid;gap:7px;">${dom.opciones.map(op => `<button type="button" class="bi-option-btn ${d[dom.id] === op.v ? 'selected' : ''}" data-bi-dom="${esc(dom.id)}" data-bi-val="${op.v}">${esc(op.l)}</button>`).join('')}</div></div>`).join('')}
    <div class="card"><div class="field" style="margin-bottom:0;"><label>Comentarios clínicos</label><textarea id="int-notes" class="textarea" rows="3">${esc(d.notas || '')}</textarea></div></div>`;
  }

  function renderDivaCriterionCard(c) {
    const st = ensureCrit(c.id);
    const stage = (title, exs, pk, ek, ok) => `<div class="diva-stage-box"><div class="diva-stage-title"><span>${esc(title)}</span><span class="small muted">${(st[ek] || []).length} tildado(s)</span></div>
      <div class="diva-ex-list">${exs.map((txt, idx) => `<label class="diva-ex-item"><input type="checkbox" data-diva-ex="${esc(c.id)}" data-stage="${ek}" value="${idx}" ${(st[ek] || []).indexOf(idx) !== -1 ? 'checked' : ''}><span>${esc(txt)}</span></label>`).join('')}</div>
      <input type="text" class="input" style="padding:6px 9px;font-size:0.84rem;" data-diva-other="${esc(c.id)}" data-stage="${ok}" value="${esc(st[ok] || '')}" placeholder="Otros ejemplos...">
      <div class="diva-present-row"><strong class="small">Presente:</strong><div class="yn-toggle"><button type="button" class="yn-pill ${st[pk] === 'Sí' ? 'active-yes' : ''}" data-diva-yn="${esc(c.id)}" data-stage="${pk}" data-val="Sí">Sí</button><button type="button" class="yn-pill ${st[pk] === 'No' ? 'active-no' : ''}" data-diva-yn="${esc(c.id)}" data-stage="${pk}" data-val="No">No</button></div></div></div>`;
    return `<div class="diva-criterion-card"><p class="diva-criterion-q"><span class="badge badge-primary" style="margin-right:6px;">${esc(c.id)} · ${esc(c.dsm_code)}</span> ${esc(c.pregunta)}</p>${c.nota_pie ? `<p class="small muted" style="margin:-4px 0 8px;">${esc(c.nota_pie)}</p>` : ''}<div class="diva-2col">${stage('Edad adulta (6 m)', c.adulto, 'adulto_presente', 'adulto_ejemplos', 'adulto_otros')}${stage('Infancia (5–12 a)', c.infancia, 'infancia_presente', 'infancia_ejemplos', 'infancia_otros')}</div></div>`;
  }

  function renderDivaBody() {
    const sec = ctx.section, d = ctx.entrevista.datos;
    if (sec === 'p1') return ctx.def.parte1_inatencion.map(renderDivaCriterionCard).join('');
    if (sec === 'p2') return ctx.def.parte2_hiperactividad.map(renderDivaCriterionCard).join('');
    if (sec === 'p3') {
      const cb = d.criterio_b || { desde_siempre: '', edad_inicio: '' };
      return `<div class="card"><h3 class="card-title">Criterio B — Edad de inicio</h3><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:10px;"><div class="yn-toggle"><button type="button" class="yn-pill ${cb.desde_siempre === 'Sí' ? 'active-yes' : ''}" data-diva-cb="Sí">Sí (&lt;12 a)</button><button type="button" class="yn-pill ${cb.desde_siempre === 'No' ? 'active-no' : ''}" data-diva-cb="No">No</button></div><input type="number" id="diva-edad-inicio" class="input" style="width:110px;" value="${esc(cb.edad_inicio || '')}" placeholder="Edad (años)"></div></div>
        ${ctx.def.parte3_disfuncion.map(dom => { const st = ensureDisf(dom.id); return `<div class="diva-criterion-card"><div class="diva-2col"><div class="diva-stage-box"><div class="diva-stage-title"><span>Adultez — ${esc(dom.titulo_adulto)}</span></div><div class="diva-ex-list">${dom.adulto.map((t, i) => `<label class="diva-ex-item"><input type="checkbox" data-diva-disf="${esc(dom.id)}" data-stage="adulto_ejemplos" value="${i}" ${(st.adulto_ejemplos || []).indexOf(i) !== -1 ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></div><div class="diva-stage-box"><div class="diva-stage-title"><span>Infancia — ${esc(dom.titulo_infancia)}</span></div><div class="diva-ex-list">${dom.infancia.map((t, i) => `<label class="diva-ex-item"><input type="checkbox" data-diva-disf="${esc(dom.id)}" data-stage="infancia_ejemplos" value="${i}" ${(st.infancia_ejemplos || []).indexOf(i) !== -1 ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></div></div></div>`; }).join('')}
        <div class="card"><div class="form-grid"><div class="field"><label>Disfunción adulta ≥2 áreas</label><div class="yn-toggle"><button type="button" class="yn-pill ${d.disfuncion_adulto_ge2 === 'Sí' ? 'active-yes' : ''}" data-diva-ge2="disfuncion_adulto_ge2" data-val="Sí">Sí</button><button type="button" class="yn-pill ${d.disfuncion_adulto_ge2 === 'No' ? 'active-no' : ''}" data-diva-ge2="disfuncion_adulto_ge2" data-val="No">No</button></div></div><div class="field"><label>Disfunción infancia ≥2 áreas</label><div class="yn-toggle"><button type="button" class="yn-pill ${d.disfuncion_infancia_ge2 === 'Sí' ? 'active-yes' : ''}" data-diva-ge2="disfuncion_infancia_ge2" data-val="Sí">Sí</button><button type="button" class="yn-pill ${d.disfuncion_infancia_ge2 === 'No' ? 'active-no' : ''}" data-diva-ge2="disfuncion_infancia_ge2" data-val="No">No</button></div></div></div><div class="field" style="margin-bottom:0;"><label>Particularidades</label><textarea id="diva-partic" class="textarea">${esc(d.particularidades || '')}</textarea></div></div>`;
    }
    const r = window.AppScoring.scoreDiva5(d, ctx.def), chosenCode = d.diagnostico_code || r.sugerido_code;
    return `<div class="card"><h3 class="card-title">Resumen criterial DIVA-5 (DSM-5)</h3><div class="alert-banner alert-info" style="margin-top:10px;"><strong>Sugerencia automática:</strong> ${esc((ctx.def.diagnosticos_dsm5.find(x => x.code === r.sugerido_code) || {}).label || '—')}</div>
      <div class="form-grid"><div class="field"><label>Resultado criterial DIVA-5 (DSM-5)</label><select id="diva-diag" class="select">${ctx.def.diagnosticos_dsm5.map(dg => `<option value="${esc(dg.code)}" ${chosenCode === dg.code ? 'selected' : ''}>${esc(dg.label)}</option>`).join('')}</select></div><div class="field"><label>Gravedad</label><select id="diva-grav" class="select"><option value="">Sin especificar</option><option value="Leve" ${d.gravedad === 'Leve' ? 'selected' : ''}>Leve</option><option value="Moderada" ${d.gravedad === 'Moderada' ? 'selected' : ''}>Moderada</option><option value="Grave" ${d.gravedad === 'Grave' ? 'selected' : ''}>Grave</option></select></div></div>
      <label class="checkbox-pill"><input type="checkbox" id="diva-remision" ${d.remision_parcial ? 'checked' : ''}><span>En remisión parcial</span></label></div>`;
  }

  function render() {
    const inst = ctx.def.instrumento_id;
    let body = '';
    if (inst === 'diva5') body = renderDivaBody();
    else if (inst === 'cssrs') body = renderCssrsBody();
    else if (inst === 'madrs' || inst === 'ymrs' || inst === 'ybocs' || inst === 'fast') body = renderRubricBody();
    else if (inst === 'bipolarity_index') body = renderBiBody();

    document.getElementById('app').innerHTML = `
      <header class="topbar"><div class="topbar-inner">
        <div style="min-width:0;"><h1 class="brand-title">${esc(ctx.def.titulo_corto)} · ${esc(ctx.displayName)}</h1><p class="brand-sub">${esc(ctx.def.titulo)}</p></div>
        <div class="topbar-actions">
          <input type="date" id="int-fecha" class="input" style="width:132px;padding:5px 6px;font-size:0.8rem;" value="${esc(ctx.entrevista.fecha || window.AppRegistry.getLocalIsoDate())}">
          <button type="button" class="btn btn-sm" id="int-save-draft">Borrador</button>
          <button type="button" class="btn btn-sm btn-primary" id="int-finish">Finalizar</button>
          <button type="button" class="btn btn-sm btn-ghost" id="int-back">Volver</button>
        </div>
      </div></header>
      <main class="container-wide">
        <div class="diva-sticky-bar">
          <div class="diva-counters" id="int-live-counters">${renderLiveBadge()}</div>
          ${inst === 'diva5' ? `<div style="display:flex;gap:5px;flex-wrap:wrap;"><button type="button" class="btn btn-sm ${ctx.section === 'p1' ? 'btn-primary' : ''}" data-diva-sec="p1">P1: Inat.</button><button type="button" class="btn btn-sm ${ctx.section === 'p2' ? 'btn-primary' : ''}" data-diva-sec="p2">P2: H/I</button><button type="button" class="btn btn-sm ${ctx.section === 'p3' ? 'btn-primary' : ''}" data-diva-sec="p3">P3: Disf.</button><button type="button" class="btn btn-sm ${ctx.section === 'resumen' ? 'btn-primary' : ''}" data-diva-sec="resumen">DSM-5</button></div>` : ''}
        </div>
        ${ctx.pendingLocalDraft ? `<div class="alert-banner alert-warn" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;"><span>Se encontró un borrador local más reciente de esta entrevista (${window.AppScoring.formatDateAR(ctx.pendingLocalDraft.updatedAt)}).</span><div style="display:flex;gap:6px;"><button type="button" class="btn btn-sm btn-primary" id="int-restore-local">Restaurar borrador</button><button type="button" class="btn btn-sm" id="int-discard-local">Descartar</button></div></div>` : ''}
        <div class="alert-banner alert-info" style="font-size:0.84rem;">${esc(ctx.def.instrucciones_previas || '')}</div>
        ${body}
      </main>`;
    bindEvents();
  }

  async function persist(estado) {
    const inst = ctx.def.instrumento_id, resumen = window.AppScoring.scoreInterview(inst, ctx.entrevista.datos, ctx.def);
    if (inst === 'diva5' && !ctx.entrevista.datos.diagnostico_code) ctx.entrevista.datos.diagnostico_code = resumen.sugerido_code;
    const prevKey = getDraftKey();
    const res = await window.AppAPI.clinicianSaveInterview({ ...ctx.entrevista, estado, resumen });
    ctx.entrevista = res.entrevista;
    if (prevKey) await window.AppAPI.idbDelete('kv', prevKey);
    await clearLocalCache();
    ctx.pendingLocalDraft = null;
    ctx.showToast(estado === 'Finalizada' ? `${ctx.def.titulo_corto} finalizada.` : 'Borrador guardado en Google Sheets.');
    if (ctx.onSaved) ctx.onSaved(res.entrevista);
  }

  function bindEvents() {
    const bRest = document.getElementById('int-restore-local'), bDisc = document.getElementById('int-discard-local');
    if (bRest) bRest.addEventListener('click', () => { if (ctx.pendingLocalDraft && ctx.pendingLocalDraft.entrevista) { ctx.entrevista = { ...ctx.entrevista, ...ctx.pendingLocalDraft.entrevista }; ctx.dirty = true; } ctx.pendingLocalDraft = null; render(); ctx.showToast('Borrador local restaurado.'); });
    if (bDisc) bDisc.addEventListener('click', async () => { await clearLocalCache(); ctx.pendingLocalDraft = null; render(); });
    document.getElementById('int-back').addEventListener('click', () => { if (ctx.dirty && !confirm('Hay cambios sin guardar en el servidor (siguen respaldados en este dispositivo). ¿Salir de todos modos?')) return; closeInterview(); });
    document.getElementById('int-fecha').addEventListener('change', e => { ctx.entrevista.fecha = e.target.value; saveLocalCache(); });
    document.getElementById('int-save-draft').addEventListener('click', async ev => { ev.target.disabled = true; try { await persist('Borrador'); } catch (e) { ctx.showToast('Error: ' + e.message); } finally { ev.target.disabled = false; } });
    document.getElementById('int-finish').addEventListener('click', async ev => { ev.target.disabled = true; try { await persist('Finalizada'); closeInterview(); } catch (e) { ctx.showToast('Error: ' + e.message); } finally { ev.target.disabled = false; } });
    const nEl = document.getElementById('int-notes'); if (nEl) nEl.addEventListener('input', () => { ctx.entrevista.datos.notas = nEl.value; saveLocalCache(); });

    document.querySelectorAll('[data-cssrs]').forEach(btn => btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-cssrs'), v = btn.getAttribute('data-val'); ctx.entrevista.datos[k] = v;
      if (k === 'q2' && v === 'No') { ctx.entrevista.datos.q3 = ''; ctx.entrevista.datos.q4 = ''; ctx.entrevista.datos.q5 = ''; }
      if (k === 'q6_vida' && v === 'No') ctx.entrevista.datos.q6_3m = '';
      saveLocalCache(); render();
    }));
    document.querySelectorAll('[data-rubric-item]').forEach(btn => btn.addEventListener('click', () => {
      ctx.entrevista.datos.items[btn.getAttribute('data-rubric-item')] = Number(btn.getAttribute('data-rubric-val'));
      btn.parentElement.querySelectorAll('.rubric-btn').forEach(b => b.classList.remove('selected')); btn.classList.add('selected'); updateLiveBar(); saveLocalCache();
    }));
    document.querySelectorAll('[data-bi-dom]').forEach(btn => btn.addEventListener('click', () => {
      ctx.entrevista.datos[btn.getAttribute('data-bi-dom')] = Number(btn.getAttribute('data-bi-val'));
      btn.parentElement.querySelectorAll('.bi-option-btn').forEach(b => b.classList.remove('selected')); btn.classList.add('selected'); updateLiveBar(); saveLocalCache();
    }));
    document.querySelectorAll('[data-diva-sec]').forEach(b => b.addEventListener('click', () => { ctx.section = b.getAttribute('data-diva-sec'); render(); window.scrollTo({ top: 0 }); }));
    document.querySelectorAll('[data-diva-ex]').forEach(cb => cb.addEventListener('change', () => { const st = ensureCrit(cb.getAttribute('data-diva-ex')), k = cb.getAttribute('data-stage'), i = Number(cb.value), arr = st[k] || []; st[k] = cb.checked ? Array.from(new Set([...arr, i])) : arr.filter(x => x !== i); saveLocalCache(); }));
    document.querySelectorAll('[data-diva-other]').forEach(inp => inp.addEventListener('input', () => { ensureCrit(inp.getAttribute('data-diva-other'))[inp.getAttribute('data-stage')] = inp.value; saveLocalCache(); }));
    document.querySelectorAll('[data-diva-yn]').forEach(b => b.addEventListener('click', () => { const st = ensureCrit(b.getAttribute('data-diva-yn')), k = b.getAttribute('data-stage'), v = b.getAttribute('data-val'); st[k] = st[k] === v ? '' : v; b.parentElement.querySelectorAll('.yn-pill').forEach(p => p.classList.remove('active-yes', 'active-no')); if (st[k] === 'Sí') b.classList.add('active-yes'); if (st[k] === 'No') b.classList.add('active-no'); updateLiveBar(); saveLocalCache(); }));
    document.querySelectorAll('[data-diva-cb]').forEach(b => b.addEventListener('click', () => { ctx.entrevista.datos.criterio_b.desde_siempre = b.getAttribute('data-diva-cb'); saveLocalCache(); render(); }));
    const eI = document.getElementById('diva-edad-inicio'); if (eI) eI.addEventListener('input', () => { ctx.entrevista.datos.criterio_b.edad_inicio = eI.value; saveLocalCache(); });
    document.querySelectorAll('[data-diva-disf]').forEach(cb => cb.addEventListener('change', () => { const st = ensureDisf(cb.getAttribute('data-diva-disf')), k = cb.getAttribute('data-stage'), i = Number(cb.value), arr = st[k] || []; st[k] = cb.checked ? Array.from(new Set([...arr, i])) : arr.filter(x => x !== i); saveLocalCache(); }));
    document.querySelectorAll('[data-diva-ge2]').forEach(b => b.addEventListener('click', () => { ctx.entrevista.datos[b.getAttribute('data-diva-ge2')] = b.getAttribute('data-val'); saveLocalCache(); render(); }));
    const pT = document.getElementById('diva-partic'); if (pT) pT.addEventListener('input', () => { ctx.entrevista.datos.particularidades = pT.value; saveLocalCache(); });
    const dD = document.getElementById('diva-diag'); if (dD) dD.addEventListener('change', () => { ctx.entrevista.datos.diagnostico_code = dD.value; saveLocalCache(); });
    const dG = document.getElementById('diva-grav'); if (dG) dG.addEventListener('change', () => { ctx.entrevista.datos.gravedad = dG.value; saveLocalCache(); });
    const dR = document.getElementById('diva-remision'); if (dR) dR.addEventListener('change', () => { ctx.entrevista.datos.remision_parcial = dR.checked; saveLocalCache(); });
  }

  async function open(options) {
    const existing = options.entrevista, base = defaultDataFor(options.def.instrumento_id);
    const datos = existing && existing.datos ? { ...base, ...existing.datos } : base;
    ctx = {
      patient: options.patient, displayName: options.displayName, def: options.def,
      entrevista: existing ? { ...existing, datos } : { entrevista_id: '', paciente_id: options.patient.paciente_id, instrumento_id: options.def.instrumento_id, version: options.def.version || '1.0', fecha: window.AppRegistry.getLocalIsoDate(), estado: 'Borrador', datos },
      section: 'p1', dirty: false, pendingLocalDraft: null,
      onClose: options.onClose, onSaved: options.onSaved, showToast: options.showToast
    };
    window.removeEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('beforeunload', onBeforeUnload);
    try {
      const saved = await window.AppAPI.idbGet('kv', getDraftKey());
      const srvTs = Date.parse((existing && existing.actualizado_en) || '') || 0;
      const locTs = Date.parse((saved && saved.updatedAt) || '') || 0;
      if (saved && saved.entrevista && locTs > srvTs) ctx.pendingLocalDraft = saved;
    } catch (e) {}
    render(); window.scrollTo({ top: 0 });
  }
  return { open };
})();
