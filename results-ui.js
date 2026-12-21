/**
 * Escalas Clínicas — Pestaña Resultados y Gráficos (v1.5.0)
 * - Orden clínico jerárquico: entrevistas en consulta primero (DIVA-5, C-SSRS, MADRS,
 *   Bipolarity Index, YMRS, FAST, Y-BOCS) y luego autorreportes (tamizaje → infancia → adultez → impacto).
 * - Multi-informante: encabezado agrupado por nombres, pastilla individual y fecha por columna.
 * - Ventana temporal configurable (defecto ±30 días) con excepción para BAARS-IV Infancia.
 * - Dimensiones y subescalas presentadas una por línea para lectura visual rápida.
 * - Terminología clínica OMS estándar en ASRS v1.1.
 */
window.ResultsUI = (function () {
  'use strict';

  const LEVEL_RANK = { esperable: 1, subumbral: 2, significativo: 3, alerta: 4 };
  const LEVEL_NAMES = {
    esperable: 'Negativo / Sin hallazgos clínicos',
    subumbral: 'Subsindrómico / Leve',
    significativo: 'Clínicamente significativo',
    alerta: 'Alerta de riesgo suicida'
  };

  let interactiveCharts = {};
  let suppressExclusive = false;

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pStyleTag(idx) { const k = idx % 7; return `background:var(--p${k}-bg);color:var(--p${k}-fg);`; }
  function helpBtn(key) { return `<button type="button" class="help-btn" data-help-key="${esc(key)}" title="Ver puntos de corte y ficha técnica" aria-label="Ver puntos de corte">?</button>`; }
  function levelPill(level, label) { return `<span class="level-pill level-${level || 'esperable'}">${esc(label || '')}</span>`; }
  function worstLevel(levels) {
    let best = 'esperable';
    (levels || []).forEach(l => { if ((LEVEL_RANK[l] || 0) > (LEVEL_RANK[best] || 0)) best = l; });
    return best;
  }
  function wrapChartScroll(svgHtml, dense) {
    return dense ? `<div class="chart-scroll-wrap"><div class="chart-scroll-inner">${svgHtml}</div></div>` : svgHtml;
  }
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
  function metricCol(participantIdx, participantName, bigVal, detailLines, opts) {
    const o = opts || {};
    return `
      <div class="src-metric-col">
        <div class="src-col-top">
          <span class="src-participant-tag" style="${pStyleTag(participantIdx)}">${esc(participantName)}</span>
          ${o.dateLabel ? `<span class="src-date-meta">${esc(o.dateLabel)}</span>` : ''}
        </div>
        <div class="src-big-val">${esc(bigVal)}</div>
        ${o.indLevel ? `<div class="src-ind-pill">${levelPill(o.indLevel, o.indLabel)}</div>` : ''}
        <div class="src-detail-list">
          ${(detailLines || []).filter(Boolean).map(l => `<div class="src-detail-line">${l}</div>`).join('')}
        </div>
      </div>`;
  }
  function buildInteractiveMultiChart(chartId, allSeries, renderSvgFn, dense) {
    const enabledMap = {};
    allSeries.forEach(s => { enabledMap[s.key] = true; });
    interactiveCharts[chartId] = { allSeries, enabledMap, renderSvgFn, dense: !!dense };
    const initialSvg = wrapChartScroll(renderSvgFn(allSeries), dense);
    if (allSeries.length <= 1) return initialSvg;
    const chips = allSeries.map(s => `<button type="button" class="chart-toggle-chip" data-chart-id="${esc(chartId)}" data-series-key="${esc(s.key)}" aria-pressed="true"><span class="chip-dot" style="background:var(--ch-p${s.idx % 7});"></span><span>${esc(s.label)}</span></button>`).join('');
    return `<div class="chart-filter-bar"><span class="chart-filter-label">Mostrar:</span>${chips}</div><div id="chart-slot-${esc(chartId)}">${initialSvg}</div>`;
  }

  function renderInterviewUniformCard(ev) {
    const S = window.AppScoring, C = window.AppCharts, inst = ev.instrumento_id, r = S.scoreInterview(inst, ev.datos);
    const actions = `<div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="btn btn-sm" data-open-interview="${esc(ev.entrevista_id)}">Abrir / Editar</button><button type="button" class="btn btn-sm btn-danger" data-del-interview="${esc(ev.entrevista_id)}">Eliminar</button></div>`;
    if (inst === 'diva5') {
      const m = metricCol(0, 'Evaluación en consulta', `A: ${r.adulto_a}/9 · H/I: ${r.adulto_hi}/9`, [
        `Adultez — Inatención: <strong>${r.adulto_a}/9</strong>`,
        `Adultez — Hiperact./Imp.: <strong>${r.adulto_hi}/9</strong>`,
        `Infancia (5–12 a) — Inatención: <strong>${r.infancia_a}/9</strong>`,
        `Infancia (5–12 a) — Hiperact./Imp.: <strong>${r.infancia_hi}/9</strong>`,
        r.gravedad ? `Gravedad: <strong>${esc(r.gravedad)}</strong>${r.remision_parcial ? ' · Remisión parcial' : ''}` : ''
      ]);
      return renderUniformScaleCard({ title: `DIVA-5 · ${S.formatDateAR(ev.fecha)}`, subtitle: `Entrevista heteroadministrada (${ev.estado})`, level: r.level, levelLabel: r.diagnostico_label, helpKey: 'diva5', metricsHtml: m, footerHtml: `<span>DSM-5 adulto: ≥5/9 · Infancia: ≥3</span>${actions}` });
    }
    if (inst === 'cssrs') {
      const m = metricCol(0, 'Evaluación en consulta', r.riesgo, [
        `Q1 (deseo de muerte): ${r.q1 ? '<strong>Sí</strong>' : 'No'}`,
        `Q2 (ideación activa): ${r.q2 ? '<strong>Sí</strong>' : 'No'}`,
        `Q3 (método): ${r.q3 ? '<strong>Sí</strong>' : 'No'}`,
        `Q4 (intención): ${r.q4 ? '<strong>Sí</strong>' : 'No'}`,
        `Q5 (plan específico): ${r.q5 ? '<strong>Sí</strong>' : 'No'}`,
        `Conducta suicida (vida): ${r.q6v ? '<strong>Sí</strong>' : 'No'}${r.q6v ? ` · ≤3 meses: ${r.q6_3m ? '<strong>Sí</strong>' : 'No'}` : ''}`,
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
      const m = metricCol(0, 'Evaluación en consulta', `${r.total} / 60`, [`Ítems evaluados: ${r.answered}/11`, ev.datos && ev.datos.notas ? `<em>${esc(ev.datos.notas)}</em>` : '']);
      return renderUniformScaleCard({ title: `YMRS · ${S.formatDateAR(ev.fecha)}`, subtitle: 'Escala de Manía de Young', level: r.level, levelLabel: r.label, helpKey: 'ymrs', metricsHtml: m, footerHtml: `<span>0–12 remisión · 13–19 subsindrómico · 20–25 leve · 26–37 mod. · ≥38 grave</span>${actions}` });
    }
    if (inst === 'bipolarity_index') {
      const dm = r.domains || {};
      const m = metricCol(0, 'Evaluación en consulta', `${r.total} / 100`, [
        `Características del episodio: <strong>${dm.episodio ?? '—'}/20</strong>`,
        `Edad de inicio: <strong>${dm.inicio ?? '—'}/20</strong>`,
        `Curso evolutivo: <strong>${dm.curso ?? '—'}/20</strong>`,
        `Respuesta a tratamiento: <strong>${dm.respuesta ?? '—'}/20</strong>`,
        `Antecedentes familiares: <strong>${dm.familia ?? '—'}/20</strong>`,
        ev.datos && ev.datos.notas ? `<em>${esc(ev.datos.notas)}</em>` : ''
      ]);
      const chart = C.svgHorizontalBars([
        { label: 'Características episodio', value: dm.episodio, color: 'var(--ch-p0)' },
        { label: 'Edad de inicio', value: dm.inicio, color: 'var(--ch-p1)' },
        { label: 'Curso evolutivo', value: dm.curso, color: 'var(--ch-p0)' },
        { label: 'Respuesta a tratamiento', value: dm.respuesta, color: 'var(--ch-p1)' },
        { label: 'Antecedentes familiares', value: dm.familia, color: 'var(--ch-p0)' }
      ], 20, { cutoffs: [{ value: 10, label: 'Ref. 10', color: 'warn' }] });
      return renderUniformScaleCard({ title: `Bipolarity Index · ${S.formatDateAR(ev.fecha)}`, subtitle: 'Índice de Bipolaridad de Sachs (5 dominios)', level: r.level, levelLabel: r.label, helpKey: 'bipolarity_index', metricsHtml: m, chartHtml: chart, footerHtml: `<span>&lt;30 baja · 30–49 intermedia · ≥50 alta probabilidad bipolar</span>${actions}` });
    }
    if (inst === 'ybocs') {
      const m = metricCol(0, 'Evaluación en consulta', `${r.total} / 40`, [`Obsesiones: <strong>${r.obs}/20</strong>`, `Compulsiones: <strong>${r.comp}/20</strong>`, ev.datos && ev.datos.notas ? `<em>${esc(ev.datos.notas)}</em>` : '']);
      const chart = C.svgVerticalBars([
        { label: 'Obsesiones\n(0–20)', v1: r.obs, valLabel1: `${r.obs}/20`, color: r.obs >= 12 ? 'alert' : (r.obs >= 8 ? 'warn' : 'var(--ch-p0)') },
        { label: 'Compulsiones\n(0–20)', v1: r.comp, valLabel1: `${r.comp}/20`, color: r.comp >= 12 ? 'alert' : (r.comp >= 8 ? 'warn' : 'var(--ch-p1)') }
      ], { maxVal: 20, height: 195, cutoffs: [{ value: 8, label: 'Mod. subesc. (8)', color: 'warn' }] });
      return renderUniformScaleCard({ title: `Y-BOCS · ${S.formatDateAR(ev.fecha)}`, subtitle: 'Escala de Obsesiones y Compulsiones de Yale-Brown', level: r.level, levelLabel: r.label, helpKey: 'ybocs', metricsHtml: m, chartHtml: chart, footerHtml: `<span>0–7 subclínico · 8–15 leve · 16–23 moderado · 24–31 grave · ≥32 extremo</span>${actions}` });
    }
    if (inst === 'fast') {
      const m = metricCol(0, 'Evaluación en consulta', `${r.total} / 72`, [...r.domains.map(d => `${esc(d.label)}: <strong>${d.sum}/${d.max}</strong>`), ev.datos && ev.datos.notas ? `<em>${esc(ev.datos.notas)}</em>` : '']);
      const chart = C.svgHorizontalBars(r.domains.map(d => ({ label: d.label, value: Math.round((d.sum / d.max) * 100), valLabel: `${d.sum}/${d.max}`, color: (d.sum / d.max) >= 0.5 ? 'alert' : ((d.sum / d.max) >= 0.25 ? 'warn' : 'ok') })), 100, { cutoffs: [{ value: 30, label: 'Ref. 30%', color: 'warn' }] });
      return renderUniformScaleCard({ title: `FAST · ${S.formatDateAR(ev.fecha)}`, subtitle: 'Funcionamiento Global en Trastornos del Ánimo (6 dominios)', level: r.level, levelLabel: r.label, helpKey: 'fast', metricsHtml: m, chartHtml: chart, footerHtml: `<span>0–11 sin deterioro · 12–20 leve · 21–40 moderado · &gt;40 grave</span>${actions}` });
    }
    return '';
  }

  function render(ctx) {
    const { pacSubs, infSubs, ents, state, safetyAlerts } = ctx;
    const S = window.AppScoring, C = window.AppCharts;
    interactiveCharts = {};
    if (!pacSubs.length && !infSubs.length && !ents.length) {
      return `<div class="card" style="text-align:center;padding:30px;"><p class="muted">Todavía no hay resultados registrados para este paciente.</p><p class="small muted">Usá <strong>+ Asignar escalas</strong> o <strong>+ Evaluar en consulta</strong>.</p></div>`;
    }
    const selPac = pacSubs.find(s => s.token === state.selectedPacSubToken) || pacSubs[0] || null;
    if (selPac) state.selectedPacSubToken = selPac.token;
    const pSc = selPac ? S.scoreSubmission(selPac) : {};
    const pacDateStr = selPac ? S.formatDateAR(selPac.fecha_envio) : '';
    const prefs = window.AppAPI.getPrefs();
    const windowDays = Number(prefs.windowDays) > 0 ? Number(prefs.windowDays) : 30;
    const includeAll = !!state.includeAllDates;

    const allInfSorted = S.sortInformantSubmissions(infSubs);
    const allInfList = allInfSorted.map((sub, idx) => ({ idx: idx + 1, sub, label: (sub.vinculo && String(sub.vinculo).trim()) || `Allegado ${idx + 1}`, dateStr: S.formatDateAR(sub.fecha_envio), sc: S.scoreSubmission(sub) }));
    const winRes = S.filterInformantsByWindow(infSubs, selPac ? selPac.fecha_envio : '', windowDays, includeAll);
    const winTokens = new Set(winRes.included.map(s => s.sub_token || s.token));
    const winInfList = allInfList.filter(x => winTokens.has(x.sub.sub_token || x.sub.token));
    const excludedCount = winRes.excluded.length;

    // 1. TDAH: DIVA-5 → ASRS v1.1 → WURS-25 → BAARS Infancia → BAARS Actual → ACI → BDEFS-LF → BFIS-LF
    const tdahCards = [], tdahLevels = [];
    ents.filter(e => e.instrumento_id === 'diva5').forEach(ev => { tdahLevels.push(S.scoreInterview('diva5', ev.datos).level); tdahCards.push(renderInterviewUniformCard(ev)); });
    if (pSc.asrs_v11) {
      const a = pSc.asrs_v11; tdahLevels.push(a.level);
      const m = metricCol(0, 'Paciente', `${a.partAShaded} / 6`, [
        `Parte A (ítems sobre umbral OMS): <strong>${a.partAShaded}/6</strong>`,
        `Parte A (puntaje bruto): ${a.partA.sum}/24`,
        `Parte B (ítems sobre umbral): ${a.partBShaded}/12 (bruto ${a.partB.sum}/48)`,
        `Puntaje total: ${a.total.sum}/72`
      ], { dateLabel: pacDateStr });
      const chart = C.svgVerticalBars([
        { label: 'Parte A\n(ítems pos.)', v1: a.partAShaded, valLabel1: `${a.partAShaded}/6`, color: a.partAShaded >= 4 ? 'alert' : 'var(--ch-p0)' },
        { label: 'Parte B\n(pos./2)', v1: Math.min(6, Number((a.partBShaded / 2).toFixed(1))), valLabel1: `${a.partBShaded}/12`, color: 'var(--ch-p1)' }
      ], { maxVal: 6, height: 190, cutoffs: [{ value: 4, label: 'Corte Parte A (≥4)', color: 'alert' }] });
      tdahCards.push(renderUniformScaleCard({ title: 'ASRS v1.1 — Tamizaje TDAH Adultos (OMS)', subtitle: 'Últimos 6 meses · 18 ítems', level: a.level, levelLabel: a.levelLabel, helpKey: 'asrs_v11', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(a.cutoffText)}</span>` }));
    }
    if (pSc.wurs25) {
      const w = pSc.wurs25; tdahLevels.push(w.level);
      const m = metricCol(0, 'Paciente', `${w.sum} / 100`, [`Ítems respondidos: ${w.answered}/25`, w.proratedSum ? `Prorrateado orientativo: ${w.proratedSum}` : ''], { dateLabel: pacDateStr });
      const chart = C.svgHorizontalBars([{ label: 'Puntaje WURS-25', value: w.sum, valLabel: `${w.sum}/100`, color: w.sum >= 46 ? 'alert' : (w.sum >= 36 ? 'warn' : 'ok') }], 100, { cutoffs: [{ value: 36, label: 'Sens. (36)', color: 'warn' }, { value: 46, label: 'Espec. (46)', color: 'alert' }] });
      tdahCards.push(renderUniformScaleCard({ title: 'WURS-25 — Escala Retrospectiva de Wender Utah', subtitle: 'Síntomas y regulación afectiva en la infancia', level: w.level, levelLabel: w.levelLabel, helpKey: 'wurs25', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(w.cutoffText)}</span>` }));
    }

    const biInf = allInfList.filter(x => x.sc.baars_infancia_allegado);
    if (pSc.baars_infancia || biInf.length) {
      const cols = [], entries = [], allSeries = [];
      if (pSc.baars_infancia) {
        const bi = pSc.baars_infancia, sl = S.shortLevelLabel('baars_infancia', bi);
        entries.push({ name: 'Paciente', level: bi.level, shortLabel: sl });
        cols.push(metricCol(0, 'Paciente', `A: ${bi.inat.count3}/9 · H/I: ${bi.hi.count3}/9`, [`Inatención: <strong>${bi.inat.count3}/9</strong> (bruto ${bi.inat.sum}/36)`, `Hiperact./Imp.: <strong>${bi.hi.count3}/9</strong> (bruto ${bi.hi.sum}/36)`, bi.ambitos ? `Ámbitos: ${esc(bi.ambitos)}` : ''], { dateLabel: pacDateStr, indLevel: bi.level, indLabel: sl }));
        allSeries.push({ key: 'pac', idx: 0, label: 'Paciente', values: [bi.inat.count3, bi.hi.count3], valLabels: [`${bi.inat.count3}/9`, `${bi.hi.count3}/9`] });
      }
      biInf.forEach(x => {
        const bi = x.sc.baars_infancia_allegado, sl = S.shortLevelLabel('baars_infancia_allegado', bi);
        entries.push({ name: x.label, level: bi.level, shortLabel: sl });
        cols.push(metricCol(x.idx, x.label, `A: ${bi.inat.count3}/9 · H/I: ${bi.hi.count3}/9`, [`Inatención: <strong>${bi.inat.count3}/9</strong> (bruto ${bi.inat.sum}/36)`, `Hiperact./Imp.: <strong>${bi.hi.count3}/9</strong> (bruto ${bi.hi.sum}/36)`, bi.ambitos ? `Ámbitos: ${esc(bi.ambitos)}` : ''], { dateLabel: x.dateStr, indLevel: bi.level, indLabel: sl }));
        allSeries.push({ key: 'inf_' + x.idx, idx: x.idx, label: x.label, values: [bi.inat.count3, bi.hi.count3], valLabels: [`${bi.inat.count3}/9`, `${bi.hi.count3}/9`] });
      });
      const sumObj = S.buildMultiInformantSummary(entries); tdahLevels.push(sumObj.level);
      const cats = [{ label: 'Inatención infancia\n(ítems ≥3)' }, { label: 'Hiperact./Imp. infancia\n(ítems ≥3)' }];
      const chartHtml = buildInteractiveMultiChart('baars_infancia', allSeries, (active) => C.svgGroupedVerticalBars(cats, active, { maxVal: 9, height: 220, cutoffs: [{ value: 3, label: 'Criterio B (<12 a: ≥3)', color: 'warn' }, { value: 6, label: 'Umbral infantil (≥6)', color: 'alert' }] }), allSeries.length >= 3);
      tdahCards.push(renderUniformScaleCard({ title: 'BAARS-IV Infancia (5 a 12 años)', subtitle: 'Inicio en el neurodesarrollo · Todos los allegados con datos de infancia', level: sumObj.level, levelLabel: sumObj.label, helpKey: 'baars_infancia', metricsHtml: cols.join(''), chartHtml, footerHtml: `<span>Criterio B: ≥3 síntomas (&lt;12 a) · Umbral infantil completo: ≥6/9</span>` }));
    }

    const baInf = winInfList.filter(x => x.sc.baars_actual_allegado);
    if (pSc.baars_actual || baInf.length) {
      const cols = [], entries = [], allSeries = [];
      if (pSc.baars_actual) {
        const ba = pSc.baars_actual, sl = S.shortLevelLabel('baars_actual', ba);
        entries.push({ name: 'Paciente', level: ba.level, shortLabel: sl });
        cols.push(metricCol(0, 'Paciente', `A: ${ba.inat.count3}/9 · H/I: ${ba.hi.count3}/9`, [`Inatención: <strong>${ba.inat.count3}/9</strong> (bruto ${ba.inat.sum})`, `Hiperact./Imp.: <strong>${ba.hi.count3}/9</strong> (Hip ${ba.hip.count3}/5 · Imp ${ba.imp.count3}/4)`, `SCT / CDS: <strong>${ba.sct.count3}/9</strong> (bruto ${ba.sct.sum})`, ba.edad_inicio ? `Edad de inicio: ${esc(ba.edad_inicio)}` : '', ba.ambitos ? `Ámbitos: ${esc(ba.ambitos)}` : ''], { dateLabel: pacDateStr, indLevel: ba.level, indLabel: sl }));
        allSeries.push({ key: 'pac', idx: 0, label: 'Paciente', values: [ba.inat.count3, ba.hi.count3, ba.sct.count3], valLabels: [`${ba.inat.count3}/9`, `${ba.hi.count3}/9`, `${ba.sct.count3}/9`] });
      }
      baInf.forEach(x => {
        const ba = x.sc.baars_actual_allegado, sl = S.shortLevelLabel('baars_actual_allegado', ba);
        entries.push({ name: x.label, level: ba.level, shortLabel: sl });
        cols.push(metricCol(x.idx, x.label, `A: ${ba.inat.count3}/9 · H/I: ${ba.hi.count3}/9`, [`Inatención: <strong>${ba.inat.count3}/9</strong> (bruto ${ba.inat.sum})`, `Hiperact./Imp.: <strong>${ba.hi.count3}/9</strong>`, `SCT / CDS: <strong>${ba.sct.count3}/9</strong>`, `Inicio ref.: ${esc(ba.edad_inicio || 's/d')}`, ba.ambitos ? `Ámbitos: ${esc(ba.ambitos)}` : ''], { dateLabel: x.dateStr, indLevel: ba.level, indLabel: sl }));
        allSeries.push({ key: 'inf_' + x.idx, idx: x.idx, label: x.label, values: [ba.inat.count3, ba.hi.count3, ba.sct.count3], valLabels: [`${ba.inat.count3}/9`, `${ba.hi.count3}/9`, `${ba.sct.count3}/9`] });
      });
      const sumObj = S.buildMultiInformantSummary(entries); tdahLevels.push(sumObj.level);
      const cats = [{ label: 'Inatención\n(ítems ≥3)' }, { label: 'Hiperact./Imp.\n(ítems ≥3)' }, { label: 'SCT / CDS\n(ítems ≥3)' }];
      const chartHtml = buildInteractiveMultiChart('baars_actual', allSeries, (active) => C.svgGroupedVerticalBars(cats, active, { maxVal: 9, height: 220, cutoffs: [{ value: 5, label: 'Corte adulto DSM-5-TR (≥5)', color: 'alert' }] }), allSeries.length >= 3);
      tdahCards.push(renderUniformScaleCard({ title: 'BAARS-IV Actual + SCT (últimos 6 meses)', subtitle: `Síntomas frecuentes (ítems 3 o 4) · Ventana ±${windowDays} días${includeAll ? ' (incluyendo otras fechas)' : ''}`, level: sumObj.level, levelLabel: sumObj.label, helpKey: 'baars_actual', metricsHtml: cols.join(''), chartHtml, footerHtml: `<span>Corte DSM-5-TR adulto: ≥5/9 síntomas</span>` }));
    }

    if (pSc.aci_cds) {
      const aci = pSc.aci_cds; tdahLevels.push(aci.level);
      const m = metricCol(0, 'Paciente', `${aci.core10.sum} / 30`, [`Núcleo discriminante (10 ítems): <strong>${aci.core10.sum}/30</strong> (media ${S.formatNum(aci.core10.mean, 2)}/3)`, `Total completo (16 ítems): ${aci.total.sum}/48`], { dateLabel: pacDateStr });
      const chart = C.svgHorizontalBars([{ label: 'Núcleo CDS (10 ítems)', value: aci.core10.sum, valLabel: `${aci.core10.sum}/30`, color: aci.core10.sum >= 20 ? 'alert' : (aci.core10.sum >= 15 ? 'warn' : 'ok') }], 30, { cutoffs: [{ value: 15, label: 'Mod. (15)', color: 'warn' }, { value: 20, label: 'Marc. (20)', color: 'alert' }] });
      tdahCards.push(renderUniformScaleCard({ title: 'ACI — Inventario de Concentración del Adulto (CDS)', subtitle: 'Cognitive Disengagement Syndrome', level: aci.level, levelLabel: aci.levelLabel, helpKey: 'aci_cds', metricsHtml: m, chartHtml: chart, footerHtml: `<span>${esc(aci.cutoffText)}</span>` }));
    }

    const bdInf = winInfList.filter(x => x.sc.bdefs_lf_allegado);
    if (pSc.bdefs_lf || bdInf.length) {
      const cols = [], entries = [], allSeries = [];
      if (pSc.bdefs_lf) {
        const bd = pSc.bdefs_lf, sl = S.shortLevelLabel('bdefs_lf', bd);
        entries.push({ name: 'Paciente', level: bd.level, shortLabel: sl });
        cols.push(metricCol(0, 'Paciente', `${bd.total.sum} / 356`, [`Media global: <strong>${S.formatNum(bd.total.mean, 2)}/4</strong> · Ítems ≥3: ${bd.total.count3}/89`, ...bd.dimensions.map(d => `${esc(d.label)}: <strong>${S.formatNum(d.mean, 2)}</strong>`)], { dateLabel: pacDateStr, indLevel: bd.level, indLabel: sl }));
        allSeries.push({ key: 'pac', idx: 0, label: 'Paciente', values: bd.dimensions.map(d => d.mean !== null ? Number(d.mean.toFixed(2)) : null), valLabels: bd.dimensions.map(d => S.formatNum(d.mean, 2)) });
      }
      bdInf.forEach(x => {
        const bd = x.sc.bdefs_lf_allegado, sl = S.shortLevelLabel('bdefs_lf_allegado', bd);
        entries.push({ name: x.label, level: bd.level, shortLabel: sl });
        cols.push(metricCol(x.idx, x.label, `${bd.total.sum} / 356`, [`Media global: <strong>${S.formatNum(bd.total.mean, 2)}/4</strong> · Ítems ≥3: ${bd.total.count3}/89`, ...bd.dimensions.map(d => `${esc(d.label)}: <strong>${S.formatNum(d.mean, 2)}</strong>`)], { dateLabel: x.dateStr, indLevel: bd.level, indLabel: sl }));
        allSeries.push({ key: 'inf_' + x.idx, idx: x.idx, label: x.label, values: bd.dimensions.map(d => d.mean !== null ? Number(d.mean.toFixed(2)) : null), valLabels: bd.dimensions.map(d => S.formatNum(d.mean, 2)) });
      });
      const sumObj = S.buildMultiInformantSummary(entries); tdahLevels.push(sumObj.level);
      const primaryBd = pSc.bdefs_lf || bdInf[0].sc.bdefs_lf_allegado;
      const cats = primaryBd.dimensions.map(d => ({ label: d.label.replace(' y Prob.', '\ny Prob.').replace(' Emocional', '\nEmoc.').replace(' del ', '\n') }));
      const chartHtml = buildInteractiveMultiChart('bdefs_lf', allSeries, (active) => C.svgGroupedVerticalBars(cats, active, { maxVal: 4, height: 235, cutoffs: [{ value: 2.0, label: 'Moderado (2,0)', color: 'warn' }, { value: 2.5, label: 'Marcado (2,5)', color: 'alert' }] }), true);
      tdahCards.push(renderUniformScaleCard({ title: 'BDEFS-LF — Funciones Ejecutivas en la Vida Cotidiana', subtitle: `89 ítems · Media por dimensión (1–4) · Ventana ±${windowDays} días${includeAll ? ' (otras fechas incluidas)' : ''}`, level: sumObj.level, levelLabel: sumObj.label, helpKey: 'bdefs_lf', metricsHtml: cols.join(''), chartHtml, footerHtml: `<span>${esc(primaryBd.cutoffText)}</span>` }));
    }

    const bfInf = winInfList.filter(x => x.sc.bfis_lf_allegado);
    if (pSc.bfis_lf || bfInf.length) {
      const cols = [], entries = [], allSeries = [];
      if (pSc.bfis_lf) {
        const bf = pSc.bfis_lf, sl = S.shortLevelLabel('bfis_lf', bf);
        entries.push({ name: 'Paciente', level: bf.level, shortLabel: sl });
        cols.push(metricCol(0, 'Paciente', `${S.formatNum(bf.mean, 2)} / 9`, [`Áreas moderadas (≥5): <strong>${bf.relCount}</strong>`, `Áreas graves (≥7): <strong>${bf.severeCount}</strong>`, `No corresponde (NO): ${bf.noCount}`], { dateLabel: pacDateStr, indLevel: bf.level, indLabel: sl }));
        allSeries.push({ key: 'pac', idx: 0, label: 'Paciente', values: bf.domains.map(d => d.value), isNo: bf.domains.map(d => d.isNo) });
      }
      bfInf.forEach(x => {
        const bf = x.sc.bfis_lf_allegado, sl = S.shortLevelLabel('bfis_lf_allegado', bf);
        entries.push({ name: x.label, level: bf.level, shortLabel: sl });
        cols.push(metricCol(x.idx, x.label, `${S.formatNum(bf.mean, 2)} / 9`, [`Áreas moderadas (≥5): <strong>${bf.relCount}</strong>`, `Áreas graves (≥7): <strong>${bf.severeCount}</strong>`, `No corresponde (NO): ${bf.noCount}`], { dateLabel: x.dateStr, indLevel: bf.level, indLabel: sl }));
        allSeries.push({ key: 'inf_' + x.idx, idx: x.idx, label: x.label, values: bf.domains.map(d => d.value), isNo: bf.domains.map(d => d.isNo) });
      });
      const sumObj = S.buildMultiInformantSummary(entries); tdahLevels.push(sumObj.level);
      const primaryBf = pSc.bfis_lf || bfInf[0].sc.bfis_lf_allegado;
      const cats = primaryBf.domains.map(d => ({ label: d.name }));
      const chartHtml = buildInteractiveMultiChart('bfis_lf', allSeries, (active) => C.svgGroupedHorizontalBars(cats, active, 9, { cutoffs: [{ value: 5, label: 'Mod. (5)', color: 'warn' }, { value: 7, label: 'Grave (7)', color: 'alert' }] }), true);
      tdahCards.push(renderUniformScaleCard({ title: 'BFIS-LF — Deterioro Funcional (15 áreas)', subtitle: `Escala 0–9 · Ventana ±${windowDays} días${includeAll ? ' (otras fechas incluidas)' : ''}`, level: sumObj.level, levelLabel: sumObj.label, helpKey: 'bfis_lf', metricsHtml: cols.join(''), chartHtml, footerHtml: `<span>${esc(primaryBf.cutoffText)}</span>` }));
    }

    // 2. TEA / CEA
    const teaCards = [], teaLevels = [];
    if (pSc.raads14) { const r = pSc.raads14; teaLevels.push(r.level); teaCards.push(renderUniformScaleCard({ title: 'RAADS-14 Screen — Tamizaje de Autismo en Adultos', subtitle: '14 ítems · 3 subescalas', level: r.level, levelLabel: r.levelLabel, helpKey: 'raads14', metricsHtml: metricCol(0, 'Paciente', `${r.sum} / 42`, r.subscales.map(s => `${esc(s.label)}: <strong>${s.sum}/${s.max}</strong>`), { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Total RAADS-14', value: r.sum, valLabel: `${r.sum}/42`, color: r.sum >= 14 ? 'alert' : (r.sum >= 10 ? 'warn' : 'ok') }, ...r.subscales.map(s => ({ label: s.label, value: Math.round((s.sum / s.max) * 42), valLabel: `${s.sum}/${s.max}`, color: 'var(--ch-p0)' }))], 42, { cutoffs: [{ value: 14, label: 'Corte TEA (14)', color: 'alert' }] }), footerHtml: `<span>${esc(r.cutoffText)}</span>` })); }
    if (pSc.aq50) { const a = pSc.aq50; teaLevels.push(a.level); teaCards.push(renderUniformScaleCard({ title: 'AQ-50 — Cociente del Espectro Autista', subtitle: '50 ítems · 5 dominios (0–10 c/u)', level: a.level, levelLabel: a.levelLabel, helpKey: 'aq50', metricsHtml: metricCol(0, 'Paciente', `${a.sum} / 50`, [`Respondidos: ${a.answered}/50`, ...a.subscales.map(s => `${esc(s.label)}: <strong>${s.sum}/10</strong>`)], { dateLabel: pacDateStr }), chartHtml: wrapChartScroll(C.svgVerticalBars(a.subscales.map(s => ({ label: s.label.replace(' ', '\n'), v1: s.sum, valLabel1: `${s.sum}/10`, color: s.sum >= 6 ? 'alert' : 'var(--ch-p0)' })), { maxVal: 10, height: 215, cutoffs: [{ value: 6, label: 'Ref. dominio (6)', color: 'warn' }] }), true), footerHtml: `<span>${esc(a.cutoffText)}</span>` })); }
    if (pSc.raads_r) { const r = pSc.raads_r; teaLevels.push(r.level); teaCards.push(renderUniformScaleCard({ title: 'RAADS-R — Escala Diagnóstica de Autismo Revisada', subtitle: '80 ítems · 4 dominios', level: r.level, levelLabel: r.levelLabel, helpKey: 'raads_r', metricsHtml: metricCol(0, 'Paciente', `${r.sum} / 240`, r.subscales.map(s => `${esc(s.label)}: <strong>${s.sum}/${s.max}</strong> (corte ≥${s.cut})`), { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars(r.subscales.map(s => ({ label: s.label, value: s.pct, valLabel: `${s.sum}/${s.max}`, color: s.sum >= s.cut ? 'alert' : 'ok' })), 100, { cutoffs: [{ value: 30, label: 'Ref. ~30%', color: 'warn' }] }), footerHtml: `<span>${esc(r.cutoffText)}</span>` })); }
    if (pSc.cat_q) { const c = pSc.cat_q; teaLevels.push(c.level); teaCards.push(renderUniformScaleCard({ title: 'CAT-Q — Rasgos de Camuflaje Autista', subtitle: '25 ítems · Compensación, Enmascaramiento y Asimilación', level: c.level, levelLabel: c.levelLabel, helpKey: 'cat_q', metricsHtml: metricCol(0, 'Paciente', `${c.sum} / 175`, c.subscales.map(s => `${esc(s.label)}: <strong>${s.sum}/${s.max}</strong>`), { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Total CAT-Q', value: c.sum, valLabel: `${c.sum}/175`, color: c.sum >= 125 ? 'alert' : (c.sum >= 100 ? 'warn' : 'ok') }], 175, { cutoffs: [{ value: 100, label: 'Elevado (100)', color: 'warn' }, { value: 125, label: 'Muy elev. (125)', color: 'alert' }] }), footerHtml: `<span>${esc(c.cutoffText)}</span>` })); }
    if (pSc.gsq) { const g = pSc.gsq; teaLevels.push(g.level); teaCards.push(renderUniformScaleCard({ title: 'GSQ — Cuestionario Sensorial de Glasgow', subtitle: '42 ítems · Hiper vs. Hiposensibilidad en 7 modalidades', level: g.level, levelLabel: g.levelLabel, helpKey: 'gsq', metricsHtml: metricCol(0, 'Paciente', `${g.sum} / 168`, [`Hipersensibilidad: <strong>${g.hyperSum}/${g.hyperMax}</strong>`, `Hiposensibilidad: <strong>${g.hypoSum}/${g.hypoMax}</strong>`, ...g.modalities.map(md => `${esc(md.label)}: <strong>${md.sum}/24</strong> (Hiper ${md.hyper} · Hipo ${md.hypo})`)], { dateLabel: pacDateStr }), chartHtml: wrapChartScroll(C.svgGroupedVerticalBars(g.modalities.map(md => ({ label: md.label.slice(0, 6) + '.' })), [{ idx: 0, label: 'Hiper', values: g.modalities.map(md => md.hyper), valLabels: g.modalities.map(md => String(md.hyper)) }, { idx: 1, label: 'Hipo', values: g.modalities.map(md => md.hypo), valLabels: g.modalities.map(md => String(md.hypo)) }], { maxVal: 12, height: 215, showLegend: true, cutoffs: [{ value: 7, label: 'Ref. elevada (7/12)', color: 'warn' }] }), true), footerHtml: `<span>${esc(g.cutoffText)}</span>` })); }

    // 3. Bipolar: Bipolarity Index → YMRS → FAST → MDQ → HCL-32 → BSDS
    const bipCards = [], bipLevels = [];
    ['bipolarity_index', 'ymrs', 'fast'].forEach(iid => ents.filter(e => e.instrumento_id === iid).forEach(ev => { bipLevels.push(S.scoreInterview(ev.instrumento_id, ev.datos).level); bipCards.push(renderInterviewUniformCard(ev)); }));
    if (pSc.mdq) { const mdq = pSc.mdq; bipLevels.push(mdq.level); bipCards.push(renderUniformScaleCard({ title: 'MDQ — Cuestionario de Trastornos del Ánimo', subtitle: 'Tamizaje bipolar clásico', level: mdq.level, levelLabel: mdq.resultado, helpKey: 'mdq', metricsHtml: metricCol(0, 'Paciente', `${mdq.yesCount} / 13 Sí`, [`Concurrencia (P2): <strong>${esc(mdq.p2 || '—')}</strong>`, `Impacto (P3): <strong>${esc(mdq.p3 || '—')}</strong>`, `Activación positiva: ${mdq.actPos}/5`, `Activación negativa / irritable: ${mdq.actNeg}/5`, `Antecedentes familiares (P4): ${esc(mdq.p4 || '—')}`], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Síntomas MDQ (P1)', value: mdq.yesCount, valLabel: `${mdq.yesCount}/13`, color: mdq.positiveFull ? 'alert' : (mdq.yesCount >= 7 ? 'warn' : 'ok') }], 13, { cutoffs: [{ value: 7, label: 'Corte (7)', color: 'warn' }] }), footerHtml: `<span>${esc(mdq.cutoffText)}</span>` })); }
    if (pSc.hcl32) { const h = pSc.hcl32; bipLevels.push(h.level); bipCards.push(renderUniformScaleCard({ title: 'HCL-32 — Lista de Comprobación de Hipomanía', subtitle: 'Alta sensibilidad para hipomanía pasada / TB-II', level: h.level, levelLabel: h.levelLabel, helpKey: 'hcl32', metricsHtml: metricCol(0, 'Paciente', `${h.yesCount} / 32 Sí`, [`Factor 1 (Activo / Eufórico): <strong>${h.f1Activo}/${h.f1Max}</strong>`, `Factor 2 (Irritable / Riesgo): <strong>${h.f2Irritable}/${h.f2Max}</strong>`, h.duracion ? `Duración habitual: ${esc(h.duracion)}` : '', h.impacto_global ? `Impacto global: ${esc(h.impacto_global)}` : ''], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Total HCL-32 (Sí)', value: h.yesCount, valLabel: `${h.yesCount}/32`, color: h.yesCount >= 14 ? 'alert' : (h.yesCount >= 11 ? 'warn' : 'ok') }], 32, { cutoffs: [{ value: 14, label: 'Corte (14)', color: 'alert' }] }), footerHtml: `<span>${esc(h.cutoffText)}</span>` })); }
    if (pSc.bsds) { const b = pSc.bsds; bipLevels.push(b.level); bipCards.push(renderUniformScaleCard({ title: 'BSDS — Escala Diagnóstica del Espectro Bipolar', subtitle: 'Validación argentina · Patrón bifásico', level: b.level, levelLabel: b.levelLabel, helpKey: 'bsds', metricsHtml: metricCol(0, 'Paciente', `${b.sum} / 25`, [`Frases marcadas: ${b.checked}/19`, `Ajuste global: +${b.adjPts}`, b.item6Flag ? `<strong style="color:var(--alert-text);">Marcó frase 6 (desesperanza / suicidio en fases bajas).</strong>` : ''], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Puntaje BSDS', value: b.sum, valLabel: `${b.sum}/25`, color: b.sum >= 20 ? 'alert' : (b.sum >= 13 ? 'warn' : 'ok') }], 25, { cutoffs: [{ value: 13, label: 'Pos. (13)', color: 'warn' }, { value: 20, label: 'Alta (20)', color: 'alert' }] }), footerHtml: `<span>${esc(b.cutoffText)}</span>` })); }

    // 4. Depresión: C-SSRS → MADRS → PHQ-9
    const depCards = [], depLevels = [];
    ['cssrs', 'madrs'].forEach(iid => ents.filter(e => e.instrumento_id === iid).forEach(ev => { depLevels.push(S.scoreInterview(ev.instrumento_id, ev.datos).level); depCards.push(renderInterviewUniformCard(ev)); }));
    if (pSc.phq9) { const ph = pSc.phq9; depLevels.push(ph.level); depCards.push(renderUniformScaleCard({ title: 'PHQ-9 — Cuestionario de Salud del Paciente', subtitle: 'Últimas 2 semanas', level: ph.level, levelLabel: ph.levelLabel, helpKey: 'phq9', metricsHtml: metricCol(0, 'Paciente', `${ph.sum} / 27`, [`Ítem 9 (riesgo): <strong>${ph.item9}/3</strong>`, `Impacto funcional: ${esc(ph.impacto || '—')}`, ph.missingTotal ? `${ph.missingTotal} ítem(s) sin dato` : ''], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Puntaje PHQ-9', value: ph.sum, valLabel: `${ph.sum}/27`, color: ph.sum >= 10 || ph.alertSafety ? 'alert' : (ph.sum >= 5 ? 'warn' : 'ok') }], 27, { cutoffs: [{ value: 10, label: 'Corte (10)', color: 'warn' }, { value: 15, label: 'Mod-G (15)', color: 'alert' }] }), footerHtml: `<span>${esc(ph.cutoffText)}</span>` })); }

    // 5. Ansiedad: GAD-7 → SPIN → PDSS-SR
    const anxCards = [], anxLevels = [];
    if (pSc.gad7) { const g = pSc.gad7; anxLevels.push(g.level); anxCards.push(renderUniformScaleCard({ title: 'GAD-7 — Ansiedad Generalizada', subtitle: 'Últimas 2 semanas', level: g.level, levelLabel: g.band, helpKey: 'gad7', metricsHtml: metricCol(0, 'Paciente', `${g.sum} / 21`, [`Severidad: <strong>${esc(g.band)}</strong>`, g.missingTotal ? `${g.missingTotal} ítem(s) sin dato${g.proratedSum ? ' · prorrateado ' + g.proratedSum : ''}` : ''], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Puntaje GAD-7', value: g.sum, valLabel: `${g.sum}/21`, color: g.sum >= 10 ? 'alert' : (g.sum >= 5 ? 'warn' : 'ok') }], 21, { cutoffs: [{ value: 10, label: 'Corte (10)', color: 'warn' }, { value: 15, label: 'Grave (15)', color: 'alert' }] }), footerHtml: `<span>${esc(g.cutoffText)}</span>` })); }
    if (pSc.spin) { const sp = pSc.spin; anxLevels.push(sp.level); anxCards.push(renderUniformScaleCard({ title: 'SPIN — Inventario de Fobia Social', subtitle: 'Última semana · Miedo, Evitación y Síntomas físicos', level: sp.level, levelLabel: sp.levelLabel, helpKey: 'spin', metricsHtml: metricCol(0, 'Paciente', `${sp.sum} / 68`, sp.subscales.map(s => `${esc(s.label)}: <strong>${s.sum}/${s.max}</strong>`), { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Total SPIN', value: sp.sum, valLabel: `${sp.sum}/68`, color: sp.sum >= 31 ? 'alert' : (sp.sum >= 19 ? 'warn' : 'ok') }, ...sp.subscales.map(s => ({ label: s.label, value: Math.round((s.sum / s.max) * 68), valLabel: `${s.sum}/${s.max}`, color: 'var(--ch-p0)' }))], 68, { cutoffs: [{ value: 19, label: 'Tamiz. (19)', color: 'warn' }, { value: 31, label: 'Mod. (31)', color: 'alert' }] }), footerHtml: `<span>${esc(sp.cutoffText)}</span>` })); }
    if (pSc.pdss_sr) { const pd = pSc.pdss_sr; anxLevels.push(pd.level); anxCards.push(renderUniformScaleCard({ title: 'PDSS-SR — Trastorno de Pánico y Agorafobia', subtitle: 'Última semana · 7 dimensiones', level: pd.level, levelLabel: pd.levelLabel, helpKey: 'pdss_sr', metricsHtml: metricCol(0, 'Paciente', `${pd.sum} / 28`, [`Categoría: <strong>${esc(pd.band)}</strong>`], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Puntaje PDSS-SR', value: pd.sum, valLabel: `${pd.sum}/28`, color: pd.sum >= 6 ? 'alert' : (pd.sum >= 2 ? 'warn' : 'ok') }], 28, { cutoffs: [{ value: 6, label: 'Clín. (6)', color: 'warn' }, { value: 16, label: 'Grave (16)', color: 'alert' }] }), footerHtml: `<span>${esc(pd.cutoffText)}</span>` })); }

    // 6. TOC: Y-BOCS → OCI-R
    const tocCards = [], tocLevels = [];
    ents.filter(e => e.instrumento_id === 'ybocs').forEach(ev => { tocLevels.push(S.scoreInterview('ybocs', ev.datos).level); tocCards.push(renderInterviewUniformCard(ev)); });
    if (pSc.ocir) { const oc = pSc.ocir; tocLevels.push(oc.level); tocCards.push(renderUniformScaleCard({ title: 'OCI-R — Inventario Obsesivo-Compulsivo Revisado', subtitle: 'Último mes · 6 dimensiones (corte total ≥21)', level: oc.level, levelLabel: oc.levelLabel, helpKey: 'ocir', metricsHtml: metricCol(0, 'Paciente', `${oc.sum} / 72`, oc.subscales.map(s => `${esc(s.label)}: <strong>${s.sum}/12</strong>`), { dateLabel: pacDateStr }), chartHtml: wrapChartScroll(C.svgVerticalBars(oc.subscales.map(s => ({ label: s.label.replace(' / ', '\n'), v1: s.sum, valLabel1: `${s.sum}/12`, color: s.sum >= 6 ? 'alert' : (s.sum >= 4 ? 'warn' : 'var(--ch-p0)') })), { maxVal: 12, height: 210, cutoffs: [{ value: 6, label: 'Subesc. elevada (6)', color: 'warn' }] }), true), footerHtml: `<span>${esc(oc.cutoffText)}</span>` })); }

    // 7. Sueño: ISI → rMEQ → ESS
    const sueCards = [], sueLevels = [];
    if (pSc.isi) { const is = pSc.isi; sueLevels.push(is.level); sueCards.push(renderUniformScaleCard({ title: 'ISI — Índice de Gravedad del Insomnio', subtitle: 'Últimas 2 semanas', level: is.level, levelLabel: is.band, helpKey: 'isi', metricsHtml: metricCol(0, 'Paciente', `${is.sum} / 28`, [`Categoría: <strong>${esc(is.band)}</strong>`], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Puntaje ISI', value: is.sum, valLabel: `${is.sum}/28`, color: is.sum >= 15 ? 'alert' : (is.sum >= 8 ? 'warn' : 'ok') }], 28, { cutoffs: [{ value: 8, label: 'Sub. (8)', color: 'warn' }, { value: 15, label: 'Clín. (15)', color: 'alert' }] }), footerHtml: `<span>${esc(is.cutoffText)}</span>` })); }
    if (pSc.rmeq) { const rm = pSc.rmeq; sueLevels.push(rm.level); sueCards.push(renderUniformScaleCard({ title: 'rMEQ — Cronotipo (Matutinidad-Vespertinidad)', subtitle: 'Puntajes bajos indican mayor vespertinidad / retraso de fase', level: rm.level, levelLabel: rm.levelLabel, helpKey: 'rmeq', metricsHtml: metricCol(0, 'Paciente', `${rm.sum} / 25`, [`Cronotipo: <strong>${esc(rm.category)}</strong>`], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Puntaje rMEQ', value: rm.sum, valLabel: `${rm.sum}/25`, color: rm.sum <= 7 ? 'alert' : (rm.sum <= 11 ? 'warn' : 'var(--ch-p1)') }], 25, { cutoffs: [{ value: 8, label: 'Vesp. (≤7)', color: 'alert' }, { value: 12, label: 'Int. (12–17)', color: 'warn' }, { value: 18, label: 'Mat. (≥18)', color: 'ok' }] }), footerHtml: `<span>${esc(rm.cutoffText)}</span>` })); }
    if (pSc.ess) { const es = pSc.ess; sueLevels.push(es.level); sueCards.push(renderUniformScaleCard({ title: 'Epworth (ESS) — Somnolencia Diurna', subtitle: '8 situaciones cotidianas', level: es.level, levelLabel: es.levelLabel, helpKey: 'ess', metricsHtml: metricCol(0, 'Paciente', `${es.sum} / 24`, [`Categoría: <strong>${esc(es.band)}</strong>`], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Somnolencia (ESS)', value: es.sum, valLabel: `${es.sum}/24`, color: es.sum >= 13 ? 'alert' : (es.sum >= 11 ? 'warn' : 'ok') }], 24, { cutoffs: [{ value: 11, label: 'Leve (11)', color: 'warn' }, { value: 16, label: 'Grave (16)', color: 'alert' }] }), footerHtml: `<span>${esc(es.cutoffText)}</span>` })); }

    // 8. Trauma: PCL-5 → ITQ → DERS-SF
    const traCards = [], traLevels = [];
    if (pSc.pcl5) { const pc = pSc.pcl5; traLevels.push(pc.level); traCards.push(renderUniformScaleCard({ title: 'PCL-5 — Lista de Verificación de TEPT (DSM-5)', subtitle: 'Último mes · 20 ítems en 4 clusters', level: pc.level, levelLabel: pc.levelLabel, helpKey: 'pcl5', metricsHtml: metricCol(0, 'Paciente', `${pc.sum} / 80`, [`Regla clusters DSM-5: <strong>${pc.meetsClusters ? 'Cumple (B, C, D y E)' : 'No cumple todos los clusters'}</strong>`, ...pc.clusters.map(c => `${esc(c.label)}: <strong>${c.sum}/${c.max}</strong> (${c.count}/${c.req} req.)`)], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Total PCL-5', value: pc.sum, valLabel: `${pc.sum}/80`, color: pc.sum >= 33 ? 'alert' : (pc.sum >= 20 ? 'warn' : 'ok') }, ...pc.clusters.map(c => ({ label: c.label, value: Math.round((c.sum / c.max) * 80), valLabel: `${c.sum}/${c.max}`, color: c.count >= c.req ? 'var(--ch-p0)' : 'muted' }))], 80, { cutoffs: [{ value: 33, label: 'Corte TEPT (33)', color: 'alert' }] }), footerHtml: `<span>${esc(pc.cutoffText)}</span>` })); }
    if (pSc.itq) { const it = pSc.itq; traLevels.push(it.level); traCards.push(renderUniformScaleCard({ title: 'ITQ — Cuestionario Internacional de Trauma (CIE-11)', subtitle: 'Diferencia TEPT clásico de TEPT Complejo (DSO)', level: it.level, levelLabel: it.levelLabel, helpKey: 'itq', metricsHtml: metricCol(0, 'Paciente', `TEPT: ${it.ptsdSym}/24 · DSO: ${it.dsoSym}/24`, [`TEPT (CIE-11): <strong>${it.ptsdMet ? 'Positivo' : 'Negativo'}</strong>`, `DSO (autoorganización): <strong>${it.dsoMet ? 'Positivo' : 'Negativo'}</strong>`, `TEPT Complejo: <strong>${it.cptsdMet ? 'Positivo' : 'Negativo'}</strong>`], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars(it.clusters.map(c => ({ label: c.label, value: c.sum, valLabel: `${c.sum}/8${c.met ? ' ✓' : ''}`, color: c.met ? 'alert' : 'ok' })), 8, { cutoffs: [{ value: 2, label: 'Umbral ít. ≥2', color: 'warn' }] }), footerHtml: `<span>${esc(it.cutoffText)}</span>` })); }
    if (pSc.ders_sf) { const dr = pSc.ders_sf; traLevels.push(dr.level); traCards.push(renderUniformScaleCard({ title: 'DERS-SF — Dificultades en la Regulación Emocional', subtitle: '18 ítems · 6 dimensiones (escala 1–5)', level: dr.level, levelLabel: dr.levelLabel, helpKey: 'ders_sf', metricsHtml: metricCol(0, 'Paciente', `${dr.sum} / 90`, [`Media global: <strong>${S.formatNum(dr.mean, 2)}/5</strong>`, ...dr.subscales.map(s => `${esc(s.label)}: <strong>${s.sum}/15</strong>`)], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars(dr.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/15`, color: s.sum >= 10 ? 'alert' : (s.sum >= 8 ? 'warn' : 'var(--ch-p0)') })), 15, { cutoffs: [{ value: 9, label: 'Elevado (9)', color: 'warn' }] }), footerHtml: `<span>${esc(dr.cutoffText)}</span>` })); }

    // 9. Tamizajes: MSI-BPD → AUDIT → DAST-10 → BES
    const tamCards = [], tamLevels = [];
    if (pSc.msi_bpd) { const mb = pSc.msi_bpd; tamLevels.push(mb.level); tamCards.push(renderUniformScaleCard({ title: 'MSI-BPD — Tamizaje McLean para TLP', subtitle: '10 ítems Sí/No · Criterios DSM-5', level: mb.level, levelLabel: mb.levelLabel, helpKey: 'msi_bpd', metricsHtml: metricCol(0, 'Paciente', `${mb.yesCount} / 10 Sí`, [mb.item2Flag ? `<strong style="color:var(--alert-text);">Ítem 2 positivo: autolesiones o intento suicida.</strong>` : 'Ítem 2 (autolesiones/suicidio): No'], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Puntaje MSI-BPD', value: mb.yesCount, valLabel: `${mb.yesCount}/10`, color: mb.yesCount >= 7 || mb.alertSafety ? 'alert' : (mb.yesCount >= 5 ? 'warn' : 'ok') }], 10, { cutoffs: [{ value: 7, label: 'Corte TLP (7)', color: 'alert' }] }), footerHtml: `<span>${esc(mb.cutoffText)}</span>` })); }
    if (pSc.audit) { const au = pSc.audit; tamLevels.push(au.level); tamCards.push(renderUniformScaleCard({ title: 'AUDIT — Consumo de Alcohol (OMS)', subtitle: 'Último año · 10 ítems', level: au.level, levelLabel: au.levelLabel, helpKey: 'audit', metricsHtml: metricCol(0, 'Paciente', `${au.sum} / 40`, [`Subíndice breve AUDIT-C (ítems 1–3): <strong>${au.auditC}/12</strong>`], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Puntaje AUDIT', value: au.sum, valLabel: `${au.sum}/40`, color: au.sum >= 16 ? 'alert' : (au.sum >= 8 ? 'warn' : 'ok') }], 40, { cutoffs: [{ value: 8, label: 'Riesgo (8)', color: 'warn' }, { value: 16, label: 'Perj. (16)', color: 'alert' }, { value: 20, label: 'Dep. (20)', color: 'alert' }] }), footerHtml: `<span>${esc(au.cutoffText)}</span>` })); }
    if (pSc.dast10) { const da = pSc.dast10; tamLevels.push(da.level); tamCards.push(renderUniformScaleCard({ title: 'DAST-10 — Consumo de Sustancias (No Alcohol)', subtitle: 'Últimos 12 meses · 10 ítems Sí/No', level: da.level, levelLabel: da.levelLabel, helpKey: 'dast10', metricsHtml: metricCol(0, 'Paciente', `${da.sum} / 10`, [`Nivel: <strong>${esc(da.band)}</strong>`], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Puntaje DAST-10', value: da.sum, valLabel: `${da.sum}/10`, color: da.sum >= 3 ? 'alert' : (da.sum >= 1 ? 'warn' : 'ok') }], 10, { cutoffs: [{ value: 3, label: 'Mod. (3)', color: 'warn' }, { value: 6, label: 'Sust. (6)', color: 'alert' }] }), footerHtml: `<span>${esc(da.cutoffText)}</span>` })); }
    if (pSc.bes) { const be = pSc.bes; tamLevels.push(be.level); tamCards.push(renderUniformScaleCard({ title: 'BES — Escala de Atracones Alimentarios', subtitle: '16 bloques ponderados (0–46)', level: be.level, levelLabel: be.levelLabel, helpKey: 'bes', metricsHtml: metricCol(0, 'Paciente', `${be.sum} / 46`, [`Categoría: <strong>${esc(be.band)}</strong>`], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Puntaje BES', value: be.sum, valLabel: `${be.sum}/46`, color: be.sum >= 27 ? 'alert' : (be.sum >= 18 ? 'warn' : 'ok') }], 46, { cutoffs: [{ value: 18, label: 'Mod. (18)', color: 'warn' }, { value: 27, label: 'Grave (27)', color: 'alert' }] }), footerHtml: `<span>${esc(be.cutoffText)}</span>` })); }

    // 10. Seguimiento: WHO-5 → FIBSER → SALSEX
    const segCards = [], segLevels = [];
    if (pSc.who5) { const wh = pSc.who5; segLevels.push(wh.level); segCards.push(renderUniformScaleCard({ title: 'WHO-5 — Índice de Bienestar de la OMS', subtitle: 'Últimas 2 semanas · Mayor puntaje indica mayor bienestar', level: wh.level, levelLabel: wh.levelLabel, helpKey: 'who5', metricsHtml: metricCol(0, 'Paciente', `${wh.pct}%`, [`Puntaje bruto: ${wh.raw}/25`, `Categoría: <strong>${esc(wh.band)}</strong>`], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Bienestar WHO-5', value: wh.pct, valLabel: `${wh.pct}%`, color: wh.pct <= 28 ? 'alert' : (wh.pct <= 50 ? 'warn' : 'ok') }], 100, { cutoffs: [{ value: 28, label: 'Bajo (28%)', color: 'alert' }, { value: 50, label: 'Umbral (50%)', color: 'warn' }] }), footerHtml: `<span>${esc(wh.cutoffText)}</span>` })); }
    if (pSc.fibser) { const fb = pSc.fibser; segLevels.push(fb.level); segCards.push(renderUniformScaleCard({ title: 'FIBSER — Carga Global de Efectos Adversos', subtitle: 'Última semana · 3 dimensiones (0–6)', level: fb.level, levelLabel: fb.levelLabel, helpKey: 'fibser', metricsHtml: metricCol(0, 'Paciente', `Carga: ${fb.burden} / 6`, [`Frecuencia: <strong>${fb.freq}/6</strong>`, `Intensidad: <strong>${fb.inten}/6</strong>`, `Interferencia: <strong>${fb.burden}/6</strong>`], { dateLabel: pacDateStr }), chartHtml: C.svgVerticalBars([{ label: 'Frecuencia', v1: fb.freq, valLabel1: `${fb.freq}/6`, color: fb.freq >= 4 ? 'warn' : 'var(--ch-p0)' }, { label: 'Intensidad', v1: fb.inten, valLabel1: `${fb.inten}/6`, color: fb.inten >= 4 ? 'warn' : 'var(--ch-p0)' }, { label: 'Interferencia', v1: fb.burden, valLabel1: `${fb.burden}/6`, color: fb.burden >= 5 ? 'alert' : (fb.burden >= 3 ? 'warn' : 'ok') }], { maxVal: 6, height: 190, cutoffs: [{ value: 3, label: 'Revisar (3)', color: 'warn' }, { value: 5, label: 'Ajustar (5)', color: 'alert' }] }), footerHtml: `<span>${esc(fb.cutoffText)}</span>` })); }
    if (pSc.salsex) { const sx = pSc.salsex; segLevels.push(sx.level); segCards.push(renderUniformScaleCard({ title: 'PRSexDQ-SALSEX — Disfunción Sexual por Psicofármacos', subtitle: '7 ítems · Intensidad y tolerabilidad', level: sx.level, levelLabel: sx.levelLabel, helpKey: 'salsex', metricsHtml: metricCol(0, 'Paciente', `${sx.sum} / 15`, [`Libido: <strong>${sx.libido ?? '—'}/3</strong>`, `Retraso orgásmico: <strong>${sx.retraso ?? '—'}/3</strong>`, `Anorgasmia: <strong>${sx.anorgasmia ?? '—'}/3</strong>`, `Excitación: <strong>${sx.excitacion ?? '—'}/3</strong>`, sx.adherenceRisk ? `<strong style="color:var(--alert-text);">Tolerabilidad (Ítem 7 = ${sx.item7}/3): valorar impacto en adherencia.</strong>` : `Tolerabilidad (Ítem 7): ${sx.item7}/3`], { dateLabel: pacDateStr }), chartHtml: C.svgHorizontalBars([{ label: 'Total SALSEX (3–7)', value: sx.sum, valLabel: `${sx.sum}/15`, color: sx.sum >= 6 || sx.adherenceRisk ? 'alert' : (sx.sum >= 1 ? 'warn' : 'ok') }], 15, { cutoffs: [{ value: 6, label: 'Mod. (6)', color: 'warn' }, { value: 11, label: 'Grave (11)', color: 'alert' }] }), footerHtml: `<span>${esc(sx.cutoffText)}</span>` })); }

    const totalInfInTdah = new Set([...biInf.map(x => x.idx), ...baInf.map(x => x.idx), ...bdInf.map(x => x.idx), ...bfInf.map(x => x.idx)]).size;
    const sections = [
      { id: 'tdah', title: 'TDAH y Desconexión Cognitiva', cards: tdahCards, level: worstLevel(tdahLevels), meta: `${tdahCards.length} instrumento(s)${totalInfInTdah ? ' · incluye ' + totalInfInTdah + ' allegado(s)' : ''}` },
      { id: 'tea',  title: 'Espectro autista (TEA / CEA)', cards: teaCards, level: worstLevel(teaLevels), meta: `${teaCards.length} instrumento(s)` },
      { id: 'bip',  title: 'Trastorno bipolar', cards: bipCards, level: worstLevel(bipLevels), meta: `${bipCards.length} instrumento(s)` },
      { id: 'dep',  title: 'Depresión y riesgo', cards: depCards, level: worstLevel(depLevels), meta: `${depCards.length} instrumento(s)` },
      { id: 'anx',  title: 'Ansiedad', cards: anxCards, level: worstLevel(anxLevels), meta: `${anxCards.length} instrumento(s)` },
      { id: 'toc',  title: 'TOC (Obsesiones y compulsiones)', cards: tocCards, level: worstLevel(tocLevels), meta: `${tocCards.length} instrumento(s)` },
      { id: 'sue',  title: 'Sueño y cronotipo', cards: sueCards, level: worstLevel(sueLevels), meta: `${sueCards.length} instrumento(s)` },
      { id: 'tra',  title: 'Trauma y regulación emocional', cards: traCards, level: worstLevel(traLevels), meta: `${traCards.length} instrumento(s)` },
      { id: 'tam',  title: 'Tamizajes diferenciales y alimentación', cards: tamCards, level: worstLevel(tamLevels), meta: `${tamCards.length} instrumento(s)` },
      { id: 'seg',  title: 'Seguimiento psicofarmacológico y bienestar', cards: segCards, level: worstLevel(segLevels), meta: `${segCards.length} instrumento(s)` }
    ].filter(s => s.cards.length > 0);

    let firstAlertOpened = false;
    return `
      ${safetyAlerts.length ? `<div class="alert-banner alert-danger"><strong>ALERTA DE RIESGO SUICIDA / AUTOLESIVO:</strong><ul style="margin:6px 0 0;padding-left:18px;">${safetyAlerts.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
      <div class="card toolbar-card" style="padding:12px 16px;">
        <div class="results-toolbar-row">
          <div class="results-toolbar-left">
            ${pacSubs.length ? `<label class="small muted" for="sel-sub-view"><strong>Toma paciente:</strong></label><select id="sel-sub-view" class="select toolbar-select">${pacSubs.map(s => `<option value="${esc(s.token)}" ${selPac && s.token === selPac.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)} (${Object.keys(s.respuestas || {}).length} escalas)</option>`).join('')}</select>` : '<span class="small muted">Sin toma de autorreporte (mostrando allegados/consulta)</span>'}
          </div>
          <div class="results-toolbar-right">
            <button type="button" class="btn btn-sm" id="btn-toggle-all-acc">Abrir / Cerrar todo</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-export-report">Exportar</button>
          </div>
        </div>
        ${(excludedCount > 0 || includeAll) && infSubs.length ? `<div class="window-filter-bar"><label class="window-toggle-label"><input type="checkbox" id="chk-include-all-dates" ${includeAll ? 'checked' : ''}><span>Incluir allegados de otras fechas${excludedCount ? ` (${excludedCount} fuera de ±${windowDays} días)` : ''}</span></label><span class="small muted">BAARS-IV Infancia siempre muestra todos los allegados con datos de niñez.</span></div>` : ''}
      </div>
      ${sections.map(sec => {
        const shouldOpen = sec.level === 'alerta' && !firstAlertOpened;
        if (shouldOpen) firstAlertOpened = true;
        return `<details class="disorder-accordion" ${shouldOpen ? 'open' : ''}><summary><div class="disorder-sum-left"><div class="disorder-sum-title">${esc(sec.title)}</div><div class="disorder-sum-meta">${esc(sec.meta)}</div></div><div class="disorder-sum-right">${levelPill(sec.level, LEVEL_NAMES[sec.level])}<span class="disorder-chevron">▼</span></div></summary><div class="disorder-body">${sec.cards.join('')}</div></details>`;
      }).join('')}`;
  }

  function bindEvents() {
    const accs = Array.from(document.querySelectorAll('.disorder-accordion'));
    accs.forEach(acc => acc.addEventListener('toggle', () => {
      if (suppressExclusive || !acc.open) return;
      suppressExclusive = true; accs.forEach(other => { if (other !== acc && other.open) other.open = false; }); suppressExclusive = false;
    }));
    const btnToggleAcc = document.getElementById('btn-toggle-all-acc');
    if (btnToggleAcc) btnToggleAcc.addEventListener('click', () => {
      const anyClosed = accs.some(a => !a.open);
      suppressExclusive = true; accs.forEach(a => { a.open = anyClosed; }); suppressExclusive = false;
    });
    document.querySelectorAll('.chart-toggle-chip').forEach(btn => btn.addEventListener('click', () => {
      const cid = btn.getAttribute('data-chart-id'), skey = btn.getAttribute('data-series-key'), entry = interactiveCharts[cid];
      if (!entry) return;
      entry.enabledMap[skey] = !entry.enabledMap[skey];
      const isOn = !!entry.enabledMap[skey];
      btn.classList.toggle('off', !isOn); btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      const slot = document.getElementById('chart-slot-' + cid);
      if (slot) slot.innerHTML = wrapChartScroll(entry.renderSvgFn(entry.allSeries.filter(s => entry.enabledMap[s.key])), entry.dense);
    }));
  }

  return { render, bindEvents, LEVEL_NAMES, LEVEL_RANK };
})();
