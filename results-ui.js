/**
 * Escalas Clínicas — Pestaña Resultados y Gráficos (v1.8.0)
 * - Acordeones independientes que arrancan siempre colapsados al abrir un paciente.
 * - Mapa rápido clickable de dominios alterados arriba + fila desplegable para escalas negativas.
 * - Cero redundancia: sin subtítulos de período, sin subescalas repetidas arriba del gráfico ni
 *   pies con puntos de corte duplicados; oculta omisiones/alertas en cero.
 * - Contraste multi-informante en tabla compacta de una fila por participante + indicador de concordancia.
 * - BDEFS-LF en gráfico horizontal; barras HTML nativas en escalas de un puntaje para lectura nítida en celular.
 * - Botón "Generar informe" e insignia discreta "En consulta" para entrevistas heteroadministradas.
 */
window.ResultsUI = (function () {
  'use strict';

  const LEVEL_RANK = { esperable: 1, subumbral: 2, significativo: 3, alerta: 4 };
  const LEVEL_NAMES = {
    esperable: 'Negativo / Sin hallazgos',
    subumbral: 'Subsindrómico / Leve',
    significativo: 'Clínicamente significativo',
    alerta: 'Alerta de riesgo suicida'
  };

  let interactiveCharts = {};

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

  function buildConcordancePill(entries) {
    if (!entries || !entries.length) return { level: 'esperable', label: '' };
    const rank = { esperable: 1, subumbral: 2, significativo: 3, alerta: 4 };
    let worst = 'esperable';
    let posCount = 0;
    entries.forEach(e => {
      if ((rank[e.level] || 0) > (rank[worst] || 0)) worst = e.level;
      if (e.level === 'significativo' || e.level === 'alerta') posCount++;
    });
    if (entries.length === 1) {
      return { level: worst, label: entries[0].shortLabel || LEVEL_NAMES[worst] };
    }
    const allPos = posCount === entries.length;
    const allNeg = entries.every(e => e.level === 'esperable');
    const allSame = entries.every(e => e.level === entries[0].level);
    if (allPos) return { level: worst, label: 'Concordante · Positivo' };
    if (allNeg) return { level: 'esperable', label: 'Concordante · Negativo' };
    if (allSame) return { level: worst, label: `Concordante · ${entries[0].shortLabel || 'Subsindrómico'}` };
    if (posCount > 0) return { level: worst, label: `Discrepante (${posCount} de ${entries.length} pos.)` };
    const subCnt = entries.filter(e => e.level === 'subumbral').length;
    return { level: worst, label: `Discrepante (${subCnt} de ${entries.length} subumbral)` };
  }

  function renderMultiTable(rows) {
    if (!rows || !rows.length) return '';
    return `
      <div class="multi-cmp-wrap">
        <table class="multi-cmp-table">
          <thead>
            <tr><th>Participante</th><th>Fecha</th><th>Resultado</th><th>Estado</th></tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td><span class="src-participant-tag" style="${pStyleTag(r.idx)}">${esc(r.name)}</span>${r.isNew ? ' <span class="badge badge-accent" style="padding:1px 6px;font-size:0.68rem;">Nueva</span>' : ''}</td>
                <td class="multi-cmp-date">${esc(r.date || '—')}</td>
                <td class="multi-cmp-val">
                  <strong>${esc(r.result)}</strong>
                  ${r.notes && r.notes.length ? `<div class="multi-cmp-notes">${r.notes.filter(Boolean).join(' · ')}</div>` : ''}
                </td>
                <td>${levelPill(r.level, r.stateLabel)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function renderCompactMetric(bigVal, dateLabel, extraNotes) {
    const notes = (extraNotes || []).filter(Boolean);
    return `
      <div class="src-compact-metric">
        <div class="src-cm-main">
          <span class="src-big-val">${esc(bigVal)}</span>
          ${dateLabel ? `<span class="src-date-meta">${esc(dateLabel)}</span>` : ''}
        </div>
        ${notes.length ? `<div class="src-detail-list">${notes.map(n => `<div class="src-detail-line">${n}</div>`).join('')}</div>` : ''}
      </div>`;
  }

  function renderUniformScaleCard(opts) {
    return `
      <article class="scale-result-card">
        <div class="src-head">
          <div class="src-title-wrap">
            <h4 class="src-title">
              <span>${esc(opts.title)}</span>
              ${opts.isConsult ? '<span class="badge-consult">En consulta</span>' : ''}
            </h4>
            ${opts.subtitle ? `<span class="src-subtitle">${esc(opts.subtitle)}</span>` : ''}
          </div>
          <div class="src-head-right">
            ${levelPill(opts.level, opts.levelLabel)}
            ${opts.helpKey ? helpBtn(opts.helpKey) : ''}
          </div>
        </div>
        ${opts.metricsHtml ? `<div class="src-metrics-block">${opts.metricsHtml}</div>` : ''}
        ${opts.chartHtml ? `<div class="src-chart-wrap">${opts.chartHtml}</div>` : ''}
        ${opts.footerHtml ? `<div class="src-footer">${opts.footerHtml}</div>` : ''}
      </article>`;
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

  function renderInterviewCardObj(ev) {
    const S = window.AppScoring, C = window.AppCharts, inst = ev.instrumento_id, r = S.scoreInterview(inst, ev.datos);
    const actions = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-left:auto;"><button type="button" class="btn btn-sm" data-open-interview="${esc(ev.entrevista_id)}">Abrir / Editar</button><button type="button" class="btn btn-sm btn-danger" data-del-interview="${esc(ev.entrevista_id)}">Eliminar</button></div>`;
    const subDraft = ev.estado && ev.estado !== 'Finalizada' ? `Estado: ${ev.estado}` : '';
    const dateStr = S.formatDateAR(ev.fecha);
    const noteLine = ev.datos && ev.datos.notas ? `<em>${esc(ev.datos.notas)}</em>` : '';

    if (inst === 'diva5') {
      const m = renderCompactMetric(`Adultez A: ${r.adulto_a}/9 · H/I: ${r.adulto_hi}/9`, dateStr, [
        `Infancia (5–12 a) — Inatención: <strong>${r.infancia_a}/9</strong> · H/I: <strong>${r.infancia_hi}/9</strong>`,
        r.gravedad ? `Gravedad: <strong>${esc(r.gravedad)}</strong>${r.remision_parcial ? ' · Remisión parcial' : ''}` : ''
      ]);
      return {
        level: r.level, shortSummary: `DIVA-5 (A:${r.adulto_a}/9 · H/I:${r.adulto_hi}/9)`,
        html: renderUniformScaleCard({ title: 'DIVA-5', isConsult: true, subtitle: subDraft, level: r.level, levelLabel: r.diagnostico_label, helpKey: 'diva5', metricsHtml: m, footerHtml: actions })
      };
    }
    if (inst === 'cssrs') {
      const posItems = [];
      if (r.q1) posItems.push('Q1 deseo de muerte');
      if (r.q2) posItems.push('Q2 ideación activa');
      if (r.q3) posItems.push('Q3 método');
      if (r.q4) posItems.push('Q4 intención');
      if (r.q5) posItems.push('Q5 plan específico');
      if (r.q6v) posItems.push(`Conducta suicida (vida${r.q6_3m ? ' y ≤3 meses' : ''})`);
      const m = renderCompactMetric(r.riesgo, dateStr, [
        posItems.length ? `Ítems positivos: <strong>${posItems.join(' · ')}</strong>` : 'Sin ítems positivos',
        noteLine
      ]);
      return {
        level: r.level, shortSummary: `C-SSRS (${r.riesgo})`,
        html: renderUniformScaleCard({ title: 'C-SSRS (Screener)', isConsult: true, subtitle: subDraft, level: r.level, levelLabel: r.label, helpKey: 'cssrs', metricsHtml: m, footerHtml: actions })
      };
    }
    if (inst === 'madrs') {
      const m = renderCompactMetric(`${r.total} / 60`, dateStr, [
        r.item10 > 0 ? `<strong style="color:var(--alert-text);">Ítem 10 (pensamientos suicidas): ${r.item10}/6</strong>` : '',
        noteLine
      ]);
      const chart = C.htmlSingleBar({ label: 'Puntaje MADRS', value: r.total, valLabel: `${r.total}/60`, color: r.total >= 20 ? 'alert' : (r.total >= 7 ? 'warn' : 'muted') }, 60, {
        cutoffs: [{ value: 7, label: 'Leve (7)', color: 'warn' }, { value: 20, label: 'Mod. (20)', color: 'alert' }, { value: 35, label: 'Grave (35)', color: 'alert' }]
      });
      return {
        level: r.level, shortSummary: `MADRS (${r.total}/60)`,
        html: renderUniformScaleCard({ title: 'MADRS', isConsult: true, subtitle: subDraft, level: r.level, levelLabel: r.label, helpKey: 'madrs', metricsHtml: m, chartHtml: chart, footerHtml: actions })
      };
    }
    if (inst === 'ymrs') {
      const m = renderCompactMetric(`${r.total} / 60`, dateStr, [r.answered < 11 ? `Ítems evaluados: ${r.answered}/11` : '', noteLine]);
      const chart = C.htmlSingleBar({ label: 'Puntaje YMRS', value: r.total, valLabel: `${r.total}/60`, color: r.total >= 20 ? 'alert' : (r.total >= 13 ? 'warn' : 'muted') }, 60, {
        cutoffs: [{ value: 13, label: 'Hipo. (13)', color: 'warn' }, { value: 20, label: 'Manía (20)', color: 'alert' }]
      });
      return {
        level: r.level, shortSummary: `YMRS (${r.total}/60)`,
        html: renderUniformScaleCard({ title: 'YMRS', isConsult: true, subtitle: subDraft, level: r.level, levelLabel: r.label, helpKey: 'ymrs', metricsHtml: m, chartHtml: chart, footerHtml: actions })
      };
    }
    if (inst === 'bipolarity_index') {
      const dm = r.domains || {};
      const m = renderCompactMetric(`${r.total} / 100`, dateStr, [noteLine]);
      const chart = wrapChartScroll(C.svgHorizontalBars([
        { label: 'Características episodio', value: dm.episodio, valLabel: `${dm.episodio ?? '—'}/20`, color: 'var(--ch-p0)' },
        { label: 'Edad de inicio', value: dm.inicio, valLabel: `${dm.inicio ?? '—'}/20`, color: 'var(--ch-p1)' },
        { label: 'Curso evolutivo', value: dm.curso, valLabel: `${dm.curso ?? '—'}/20`, color: 'var(--ch-p0)' },
        { label: 'Respuesta a tratamiento', value: dm.respuesta, valLabel: `${dm.respuesta ?? '—'}/20`, color: 'var(--ch-p1)' },
        { label: 'Antecedentes familiares', value: dm.familia, valLabel: `${dm.familia ?? '—'}/20`, color: 'var(--ch-p0)' }
      ], 20, { cutoffs: [{ value: 10, label: 'Ref. (10)', color: 'warn' }] }), true);
      return {
        level: r.level, shortSummary: `Bipolarity Index (${r.total}/100)`,
        html: renderUniformScaleCard({ title: 'Bipolarity Index', isConsult: true, subtitle: subDraft, level: r.level, levelLabel: r.label, helpKey: 'bipolarity_index', metricsHtml: m, chartHtml: chart, footerHtml: actions })
      };
    }
    if (inst === 'ybocs') {
      const m = renderCompactMetric(`${r.total} / 40`, dateStr, [noteLine]);
      const chart = wrapChartScroll(C.svgHorizontalBars([
        { label: 'Obsesiones', value: r.obs, valLabel: `${r.obs}/20`, color: r.obs >= 12 ? 'alert' : (r.obs >= 8 ? 'warn' : 'var(--ch-p0)') },
        { label: 'Compulsiones', value: r.comp, valLabel: `${r.comp}/20`, color: r.comp >= 12 ? 'alert' : (r.comp >= 8 ? 'warn' : 'var(--ch-p1)') }
      ], 20, { cutoffs: [{ value: 8, label: 'Mod. (8)', color: 'warn' }] }), false);
      return {
        level: r.level, shortSummary: `Y-BOCS (${r.total}/40)`,
        html: renderUniformScaleCard({ title: 'Y-BOCS', isConsult: true, subtitle: subDraft, level: r.level, levelLabel: r.label, helpKey: 'ybocs', metricsHtml: m, chartHtml: chart, footerHtml: actions })
      };
    }
    if (inst === 'fast') {
      const m = renderCompactMetric(`${r.total} / 72`, dateStr, [noteLine]);
      const chart = wrapChartScroll(C.svgHorizontalBars(r.domains.map(d => ({ label: d.label, value: Math.round((d.sum / d.max) * 100), valLabel: `${d.sum}/${d.max}`, color: (d.sum / d.max) >= 0.5 ? 'alert' : ((d.sum / d.max) >= 0.25 ? 'warn' : 'muted') })), 100, { cutoffs: [{ value: 30, label: 'Ref. 30%', color: 'warn' }] }), true);
      return {
        level: r.level, shortSummary: `FAST (${r.total}/72)`,
        html: renderUniformScaleCard({ title: 'FAST', isConsult: true, subtitle: subDraft, level: r.level, levelLabel: r.label, helpKey: 'fast', metricsHtml: m, chartHtml: chart, footerHtml: actions })
      };
    }
    return null;
  }

  function splitDomainCards(cardObjs) {
    const altered = cardObjs.filter(c => c.level !== 'esperable');
    const negative = cardObjs.filter(c => c.level === 'esperable');
    if (altered.length && negative.length) {
      const summaryNames = negative.map(n => n.shortSummary).join(' · ');
      return `
        ${altered.map(c => c.html).join('')}
        <details class="neg-scales-drawer">
          <summary>
            <span><strong>Sin hallazgos (${negative.length}):</strong> ${esc(summaryNames)}</span>
            <span class="small muted">Desplegar</span>
          </summary>
          <div class="neg-scales-body">${negative.map(c => c.html).join('')}</div>
        </details>`;
    }
    return cardObjs.map(c => c.html).join('');
  }

  function render(ctx) {
    const { pacSubs, infSubs, ents, state, safetyAlerts } = ctx;
    const S = window.AppScoring, C = window.AppCharts;
    interactiveCharts = {};
    if (!pacSubs.length && !infSubs.length && !ents.length) {
      return `<div class="card" style="text-align:center;padding:30px;"><p class="muted">Todavía no hay resultados registrados para este paciente.</p><p class="small muted">Usá <strong>Asignar escalas</strong> o <strong>Evaluar en consulta</strong>.</p></div>`;
    }
    const selPac = pacSubs.find(s => s.token === state.selectedPacSubToken) || pacSubs[0] || null;
    if (selPac) state.selectedPacSubToken = selPac.token;
    const pSc = selPac ? S.scoreSubmission(selPac) : {};
    const pacDateStr = selPac ? S.formatDateAR(selPac.fecha_envio) : '';
    const prefs = window.AppAPI.getPrefs();
    const windowDays = Number(prefs.windowDays) > 0 ? Number(prefs.windowDays) : 30;
    const includeAll = !!state.includeAllDates;
    const winNote = includeAll ? 'Incluye allegados de otras fechas' : '';

    const allInfSorted = S.sortInformantSubmissions(infSubs);
    const pacIsNew = !!(selPac && selPac.fecha_envio && !String(selPac.revisado_en || '').trim());
    const allInfList = allInfSorted.map((sub, idx) => ({ idx: idx + 1, sub, isNew: !!(sub.fecha_envio && !String(sub.revisado_en || '').trim()), label: (sub.vinculo && String(sub.vinculo).trim()) || `Allegado ${idx + 1}`, dateStr: S.formatDateAR(sub.fecha_envio), sc: S.scoreSubmission(sub) }));
    const winRes = S.filterInformantsByWindow(infSubs, selPac ? selPac.fecha_envio : '', windowDays, includeAll);
    const winTokens = new Set(winRes.included.map(s => s.sub_token || s.token));
    const winInfList = allInfList.filter(x => winTokens.has(x.sub.sub_token || x.sub.token));
    const excludedCount = winRes.excluded.length;

    // 1. TDAH
    const tdahCards = [], tdahLevels = [];
    ents.filter(e => e.instrumento_id === 'diva5').forEach(ev => {
      const c = renderInterviewCardObj(ev); if (c) { tdahLevels.push(c.level); tdahCards.push(c); }
    });
    if (pSc.asrs_v11) {
      const a = pSc.asrs_v11; tdahLevels.push(a.level);
      const m = renderCompactMetric(`Parte A: ${a.partAShaded} / 6`, pacDateStr, [
        `Parte B: ${a.partBShaded}/12 sobre umbral · Total: ${a.total.sum}/72`
      ]);
      const chart = C.htmlSingleBar({ label: 'Parte A — Ítems sobre umbral OMS', value: a.partAShaded, valLabel: `${a.partAShaded}/6`, color: a.partAShaded >= 4 ? 'alert' : (a.partAShaded === 3 ? 'warn' : 'muted') }, 6, {
        cutoffs: [{ value: 4, label: 'Corte (≥4)', color: 'alert' }]
      });
      tdahCards.push({ level: a.level, shortSummary: `ASRS v1.1 (${a.partAShaded}/6)`, html: renderUniformScaleCard({ title: 'ASRS v1.1 — Tamizaje TDAH Adultos', level: a.level, levelLabel: a.levelLabel, helpKey: 'asrs_v11', metricsHtml: m, chartHtml: chart }) });
    }
    if (pSc.wurs25) {
      const w = pSc.wurs25; tdahLevels.push(w.level);
      const m = renderCompactMetric(`${w.sum} / 100`, pacDateStr, [
        w.answered < 25 ? `Respondidos: ${w.answered}/25${w.proratedSum ? ` · prorrateado: ${w.proratedSum}` : ''}` : ''
      ]);
      const chart = C.htmlSingleBar({ label: 'Puntaje WURS-25', value: w.sum, valLabel: `${w.sum}/100`, color: w.sum >= 46 ? 'alert' : (w.sum >= 36 ? 'warn' : 'muted') }, 100, {
        cutoffs: [{ value: 36, label: 'Sens. (36)', color: 'warn' }, { value: 46, label: 'Espec. (46)', color: 'alert' }]
      });
      tdahCards.push({ level: w.level, shortSummary: `WURS-25 (${w.sum}/100)`, html: renderUniformScaleCard({ title: 'WURS-25 — Retrospectiva de Wender Utah', level: w.level, levelLabel: w.levelLabel, helpKey: 'wurs25', metricsHtml: m, chartHtml: chart }) });
    }

    const biInf = allInfList.filter(x => x.sc.baars_infancia_allegado);
    if (pSc.baars_infancia || biInf.length) {
      const rows = [], entries = [], allSeries = [];
      if (pSc.baars_infancia) {
        const bi = pSc.baars_infancia, sl = S.shortLevelLabel('baars_infancia', bi);
        entries.push({ name: 'Paciente', level: bi.level, shortLabel: sl });
        rows.push({ idx: 0, name: 'Paciente', isNew: pacIsNew, date: pacDateStr, result: `Inat. ${bi.inat.count3}/9 · H/I ${bi.hi.count3}/9`, notes: [bi.ambitos ? `Ámbitos: ${esc(bi.ambitos)}` : ''], level: bi.level, stateLabel: sl });
        allSeries.push({ key: 'pac', idx: 0, label: 'Paciente', values: [bi.inat.count3, bi.hi.count3], valLabels: [`${bi.inat.count3}/9`, `${bi.hi.count3}/9`] });
      }
      biInf.forEach(x => {
        const bi = x.sc.baars_infancia_allegado, sl = S.shortLevelLabel('baars_infancia_allegado', bi);
        entries.push({ name: x.label, level: bi.level, shortLabel: sl });
        rows.push({ idx: x.idx, name: x.label, isNew: x.isNew, date: x.dateStr, result: `Inat. ${bi.inat.count3}/9 · H/I ${bi.hi.count3}/9`, notes: [bi.ambitos ? `Ámbitos: ${esc(bi.ambitos)}` : ''], level: bi.level, stateLabel: sl });
        allSeries.push({ key: 'inf_' + x.idx, idx: x.idx, label: x.label, values: [bi.inat.count3, bi.hi.count3], valLabels: [`${bi.inat.count3}/9`, `${bi.hi.count3}/9`] });
      });
      const conc = buildConcordancePill(entries); tdahLevels.push(conc.level);
      const cats = [{ label: 'Inatención infancia' }, { label: 'Hiperact./Imp. infancia' }];
      const chartHtml = buildInteractiveMultiChart('baars_infancia', allSeries, (active) => C.svgGroupedVerticalBars(cats, active, { maxVal: 9, height: 225, cutoffs: [{ value: 3, label: 'Criterio B (≥3)', color: 'warn' }, { value: 6, label: 'Infantil (≥6)', color: 'alert' }] }), allSeries.length >= 2);
      tdahCards.push({ level: conc.level, shortSummary: `BAARS-IV Infancia`, html: renderUniformScaleCard({ title: 'BAARS-IV Infancia (5 a 12 años)', level: conc.level, levelLabel: conc.label, helpKey: 'baars_infancia', metricsHtml: renderMultiTable(rows), chartHtml }) });
    }

    const baInf = winInfList.filter(x => x.sc.baars_actual_allegado);
    if (pSc.baars_actual || baInf.length) {
      const rows = [], entries = [], allSeries = [];
      if (pSc.baars_actual) {
        const ba = pSc.baars_actual, sl = S.shortLevelLabel('baars_actual', ba);
        entries.push({ name: 'Paciente', level: ba.level, shortLabel: sl });
        rows.push({ idx: 0, name: 'Paciente', isNew: pacIsNew, date: pacDateStr, result: `Inat. ${ba.inat.count3}/9 · H/I ${ba.hi.count3}/9 · SCT ${ba.sct.count3}/9`, notes: [ba.edad_inicio ? `Inicio: ${esc(ba.edad_inicio)}` : '', ba.ambitos ? `Ámbitos: ${esc(ba.ambitos)}` : ''], level: ba.level, stateLabel: sl });
        allSeries.push({ key: 'pac', idx: 0, label: 'Paciente', values: [ba.inat.count3, ba.hi.count3, ba.sct.count3], valLabels: [`${ba.inat.count3}/9`, `${ba.hi.count3}/9`, `${ba.sct.count3}/9`] });
      }
      baInf.forEach(x => {
        const ba = x.sc.baars_actual_allegado, sl = S.shortLevelLabel('baars_actual_allegado', ba);
        entries.push({ name: x.label, level: ba.level, shortLabel: sl });
        rows.push({ idx: x.idx, name: x.label, isNew: x.isNew, date: x.dateStr, result: `Inat. ${ba.inat.count3}/9 · H/I ${ba.hi.count3}/9 · SCT ${ba.sct.count3}/9`, notes: [ba.edad_inicio ? `Inicio: ${esc(ba.edad_inicio)}` : '', ba.ambitos ? `Ámbitos: ${esc(ba.ambitos)}` : ''], level: ba.level, stateLabel: sl });
        allSeries.push({ key: 'inf_' + x.idx, idx: x.idx, label: x.label, values: [ba.inat.count3, ba.hi.count3, ba.sct.count3], valLabels: [`${ba.inat.count3}/9`, `${ba.hi.count3}/9`, `${ba.sct.count3}/9`] });
      });
      const conc = buildConcordancePill(entries); tdahLevels.push(conc.level);
      const cats = [{ label: 'Inatención' }, { label: 'Hiperact./Imp.' }, { label: 'SCT / CDS' }];
      const chartHtml = buildInteractiveMultiChart('baars_actual', allSeries, (active) => C.svgGroupedVerticalBars(cats, active, { maxVal: 9, height: 225, cutoffs: [{ value: 5, label: 'Corte adulto (≥5)', color: 'alert' }] }), allSeries.length >= 2);
      tdahCards.push({ level: conc.level, shortSummary: `BAARS-IV Actual`, html: renderUniformScaleCard({ title: 'BAARS-IV Actual + SCT', subtitle: winNote, level: conc.level, levelLabel: conc.label, helpKey: 'baars_actual', metricsHtml: renderMultiTable(rows), chartHtml }) });
    }

    if (pSc.aci_cds) {
      const aci = pSc.aci_cds; tdahLevels.push(aci.level);
      const m = renderCompactMetric(`${aci.core10.sum} / 30`, pacDateStr, [`Total 16 ítems: ${aci.total.sum}/48`]);
      const chart = C.htmlSingleBar({ label: 'Núcleo discriminante CDS (10 ítems)', value: aci.core10.sum, valLabel: `${aci.core10.sum}/30`, color: aci.core10.sum >= 20 ? 'alert' : (aci.core10.sum >= 15 ? 'warn' : 'muted') }, 30, {
        cutoffs: [{ value: 15, label: 'Mod. (15)', color: 'warn' }, { value: 20, label: 'Marc. (20)', color: 'alert' }]
      });
      tdahCards.push({ level: aci.level, shortSummary: `ACI (${aci.core10.sum}/30)`, html: renderUniformScaleCard({ title: 'ACI — Desconexión Cognitiva (CDS)', level: aci.level, levelLabel: aci.levelLabel, helpKey: 'aci_cds', metricsHtml: m, chartHtml: chart }) });
    }

    // BDEFS-LF en GRÁFICO HORIZONTAL (v1.8.0)
    const bdInf = winInfList.filter(x => x.sc.bdefs_lf_allegado);
    if (pSc.bdefs_lf || bdInf.length) {
      const rows = [], entries = [], allSeries = [];
      if (pSc.bdefs_lf) {
        const bd = pSc.bdefs_lf, sl = S.shortLevelLabel('bdefs_lf', bd);
        entries.push({ name: 'Paciente', level: bd.level, shortLabel: sl });
        rows.push({ idx: 0, name: 'Paciente', isNew: pacIsNew, date: pacDateStr, result: `${bd.total.sum}/356 (media ${S.formatNum(bd.total.mean, 2)})`, notes: [`${bd.total.count3}/89 ítems ≥3`], level: bd.level, stateLabel: sl });
        allSeries.push({ key: 'pac', idx: 0, label: 'Paciente', values: bd.dimensions.map(d => d.mean !== null ? Number(d.mean.toFixed(2)) : null), valLabels: bd.dimensions.map(d => S.formatNum(d.mean, 2)) });
      }
      bdInf.forEach(x => {
        const bd = x.sc.bdefs_lf_allegado, sl = S.shortLevelLabel('bdefs_lf_allegado', bd);
        entries.push({ name: x.label, level: bd.level, shortLabel: sl });
        rows.push({ idx: x.idx, name: x.label, isNew: x.isNew, date: x.dateStr, result: `${bd.total.sum}/356 (media ${S.formatNum(bd.total.mean, 2)})`, notes: [`${bd.total.count3}/89 ítems ≥3`], level: bd.level, stateLabel: sl });
        allSeries.push({ key: 'inf_' + x.idx, idx: x.idx, label: x.label, values: bd.dimensions.map(d => d.mean !== null ? Number(d.mean.toFixed(2)) : null), valLabels: bd.dimensions.map(d => S.formatNum(d.mean, 2)) });
      });
      const conc = buildConcordancePill(entries); tdahLevels.push(conc.level);
      const primaryBd = pSc.bdefs_lf || bdInf[0].sc.bdefs_lf_allegado;
      const cats = primaryBd.dimensions.map(d => ({ label: d.label }));
      const chartHtml = buildInteractiveMultiChart('bdefs_lf', allSeries, (active) => C.svgGroupedHorizontalBars(cats, active, 4, {
        padL: 210, warnCut: 2.0, alertCut: 2.5,
        cutoffs: [{ value: 2.0, label: 'Mod. (2,0)', color: 'warn' }, { value: 2.5, label: 'Marc. (2,5)', color: 'alert' }]
      }), true);
      tdahCards.push({ level: conc.level, shortSummary: `BDEFS-LF`, html: renderUniformScaleCard({ title: 'BDEFS-LF — Funciones Ejecutivas', subtitle: winNote, level: conc.level, levelLabel: conc.label, helpKey: 'bdefs_lf', metricsHtml: renderMultiTable(rows), chartHtml }) });
    }

    const bfInf = winInfList.filter(x => x.sc.bfis_lf_allegado);
    if (pSc.bfis_lf || bfInf.length) {
      const rows = [], entries = [], allSeries = [];
      if (pSc.bfis_lf) {
        const bf = pSc.bfis_lf, sl = S.shortLevelLabel('bfis_lf', bf);
        entries.push({ name: 'Paciente', level: bf.level, shortLabel: sl });
        rows.push({ idx: 0, name: 'Paciente', isNew: pacIsNew, date: pacDateStr, result: `Media ${S.formatNum(bf.mean, 2)} / 9`, notes: [bf.relCount ? `${bf.relCount} áreas ≥5` : '', bf.severeCount ? `${bf.severeCount} graves ≥7` : '', bf.noCount ? `${bf.noCount} NO` : ''], level: bf.level, stateLabel: sl });
        allSeries.push({ key: 'pac', idx: 0, label: 'Paciente', values: bf.domains.map(d => d.value), isNo: bf.domains.map(d => d.isNo) });
      }
      bfInf.forEach(x => {
        const bf = x.sc.bfis_lf_allegado, sl = S.shortLevelLabel('bfis_lf_allegado', bf);
        entries.push({ name: x.label, level: bf.level, shortLabel: sl });
        rows.push({ idx: x.idx, name: x.label, isNew: x.isNew, date: x.dateStr, result: `Media ${S.formatNum(bf.mean, 2)} / 9`, notes: [bf.relCount ? `${bf.relCount} áreas ≥5` : '', bf.severeCount ? `${bf.severeCount} graves ≥7` : '', bf.noCount ? `${bf.noCount} NO` : ''], level: bf.level, stateLabel: sl });
        allSeries.push({ key: 'inf_' + x.idx, idx: x.idx, label: x.label, values: bf.domains.map(d => d.value), isNo: bf.domains.map(d => d.isNo) });
      });
      const conc = buildConcordancePill(entries); tdahLevels.push(conc.level);
      const primaryBf = pSc.bfis_lf || bfInf[0].sc.bfis_lf_allegado;
      const cats = primaryBf.domains.map(d => ({ label: d.name }));
      const chartHtml = buildInteractiveMultiChart('bfis_lf', allSeries, (active) => C.svgGroupedHorizontalBars(cats, active, 9, {
        cutoffs: [{ value: 5, label: 'Mod. (5)', color: 'warn' }, { value: 7, label: 'Grave (7)', color: 'alert' }]
      }), true);
      tdahCards.push({ level: conc.level, shortSummary: `BFIS-LF`, html: renderUniformScaleCard({ title: 'BFIS-LF — Deterioro Funcional', subtitle: winNote, level: conc.level, levelLabel: conc.label, helpKey: 'bfis_lf', metricsHtml: renderMultiTable(rows), chartHtml }) });
    }

    // 2. TEA / CEA
    const teaCards = [], teaLevels = [];
    if (pSc.raads14) {
      const r = pSc.raads14; teaLevels.push(r.level);
      teaCards.push({ level: r.level, shortSummary: `RAADS-14 (${r.sum}/42)`, html: renderUniformScaleCard({
        title: 'RAADS-14 Screen', level: r.level, levelLabel: r.levelLabel, helpKey: 'raads14',
        metricsHtml: renderCompactMetric(`${r.sum} / 42`, pacDateStr, []),
        chartHtml: wrapChartScroll(C.svgHorizontalBars([{ label: 'Total RAADS-14', value: r.sum, valLabel: `${r.sum}/42`, color: r.sum >= 14 ? 'alert' : (r.sum >= 10 ? 'warn' : 'muted') }, ...r.subscales.map(s => ({ label: s.label, value: Math.round((s.sum / s.max) * 42), valLabel: `${s.sum}/${s.max}`, color: 'var(--ch-p0)' }))], 42, { cutoffs: [{ value: 14, label: 'Corte (14)', color: 'alert' }] }), true)
      }) });
    }
    if (pSc.aq50) {
      const a = pSc.aq50; teaLevels.push(a.level);
      teaCards.push({ level: a.level, shortSummary: `AQ-50 (${a.sum}/50)`, html: renderUniformScaleCard({
        title: 'AQ-50 — Cociente del Espectro Autista', level: a.level, levelLabel: a.levelLabel, helpKey: 'aq50',
        metricsHtml: renderCompactMetric(`${a.sum} / 50`, pacDateStr, [a.answered < 50 ? `Respondidos: ${a.answered}/50` : '']),
        chartHtml: wrapChartScroll(C.svgHorizontalBars(a.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/10`, color: s.sum >= 6 ? 'alert' : 'var(--ch-p0)' })), 10, { cutoffs: [{ value: 6, label: 'Ref. (6)', color: 'warn' }] }), true)
      }) });
    }
    if (pSc.raads_r) {
      const r = pSc.raads_r; teaLevels.push(r.level);
      teaCards.push({ level: r.level, shortSummary: `RAADS-R (${r.sum}/240)`, html: renderUniformScaleCard({
        title: 'RAADS-R — Escala Diagnóstica Revisada', level: r.level, levelLabel: r.levelLabel, helpKey: 'raads_r',
        metricsHtml: renderCompactMetric(`${r.sum} / 240`, pacDateStr, []),
        chartHtml: wrapChartScroll(C.svgHorizontalBars(r.subscales.map(s => ({ label: s.label, value: s.pct, valLabel: `${s.sum}/${s.max}`, color: s.sum >= s.cut ? 'alert' : 'muted' })), 100, { cutoffs: [{ value: 30, label: 'Ref. ~30%', color: 'warn' }] }), true)
      }) });
    }
    if (pSc.cat_q) {
      const c = pSc.cat_q; teaLevels.push(c.level);
      teaCards.push({ level: c.level, shortSummary: `CAT-Q (${c.sum}/175)`, html: renderUniformScaleCard({
        title: 'CAT-Q — Camuflaje Autista', level: c.level, levelLabel: c.levelLabel, helpKey: 'cat_q',
        metricsHtml: renderCompactMetric(`${c.sum} / 175`, pacDateStr, c.subscales.map(s => `${esc(s.label)}: <strong>${s.sum}/${s.max}</strong>`)),
        chartHtml: C.htmlSingleBar({ label: 'Total CAT-Q', value: c.sum, valLabel: `${c.sum}/175`, color: c.sum >= 125 ? 'alert' : (c.sum >= 100 ? 'warn' : 'muted') }, 175, { cutoffs: [{ value: 100, label: 'Elev. (100)', color: 'warn' }, { value: 125, label: 'Muy elev. (125)', color: 'alert' }] })
      }) });
    }
    if (pSc.gsq) {
      const g = pSc.gsq; teaLevels.push(g.level);
      teaCards.push({ level: g.level, shortSummary: `GSQ (${g.sum}/168)`, html: renderUniformScaleCard({
        title: 'GSQ — Perfil Sensorial de Glasgow', level: g.level, levelLabel: g.levelLabel, helpKey: 'gsq',
        metricsHtml: renderCompactMetric(`${g.sum} / 168`, pacDateStr, [`Hipersensibilidad: <strong>${g.hyperSum}/${g.hyperMax}</strong> · Hiposensibilidad: <strong>${g.hypoSum}/${g.hypoMax}</strong>`]),
        chartHtml: wrapChartScroll(C.svgGroupedVerticalBars(g.modalities.map(md => ({ label: md.label.slice(0, 6) + '.' })), [{ idx: 0, label: 'Hiper', values: g.modalities.map(md => md.hyper), valLabels: g.modalities.map(md => String(md.hyper)) }, { idx: 1, label: 'Hipo', values: g.modalities.map(md => md.hypo), valLabels: g.modalities.map(md => String(md.hypo)) }], { maxVal: 12, height: 225, showLegend: true, cutoffs: [{ value: 7, label: 'Elev. (7/12)', color: 'warn' }] }), true)
      }) });
    }

    // 3. Trastorno bipolar
    const bipCards = [], bipLevels = [];
    ['bipolarity_index', 'ymrs', 'fast'].forEach(iid => ents.filter(e => e.instrumento_id === iid).forEach(ev => {
      const c = renderInterviewCardObj(ev); if (c) { bipLevels.push(c.level); bipCards.push(c); }
    }));
    if (pSc.mdq) {
      const mdq = pSc.mdq; bipLevels.push(mdq.level);
      bipCards.push({ level: mdq.level, shortSummary: `MDQ (${mdq.yesCount}/13)`, html: renderUniformScaleCard({
        title: 'MDQ — Trastornos del Ánimo', level: mdq.level, levelLabel: mdq.resultado, helpKey: 'mdq',
        metricsHtml: renderCompactMetric(`${mdq.yesCount} / 13 Sí`, pacDateStr, [
          `Concurrencia: <strong>${esc(mdq.p2 || '—')}</strong> · Impacto: <strong>${esc(mdq.p3 || '—')}</strong>`,
          mdq.p4 && /^s[ií]/i.test(mdq.p4) ? `Antecedentes familiares: <strong>${esc(mdq.p4)}</strong>` : ''
        ]),
        chartHtml: C.htmlSingleBar({ label: 'Síntomas MDQ (P1)', value: mdq.yesCount, valLabel: `${mdq.yesCount}/13`, color: mdq.positiveFull ? 'alert' : (mdq.yesCount >= 7 ? 'warn' : 'muted') }, 13, { cutoffs: [{ value: 7, label: 'Corte (7)', color: 'warn' }] })
      }) });
    }
    if (pSc.hcl32) {
      const h = pSc.hcl32; bipLevels.push(h.level);
      bipCards.push({ level: h.level, shortSummary: `HCL-32 (${h.yesCount}/32)`, html: renderUniformScaleCard({
        title: 'HCL-32 — Lista de Hipomanía', level: h.level, levelLabel: h.levelLabel, helpKey: 'hcl32',
        metricsHtml: renderCompactMetric(`${h.yesCount} / 32 Sí`, pacDateStr, [
          `F1 Activo: <strong>${h.f1Activo}/${h.f1Max}</strong> · F2 Irritable: <strong>${h.f2Irritable}/${h.f2Max}</strong>`,
          h.duracion ? `Duración: ${esc(h.duracion)}` : ''
        ]),
        chartHtml: C.htmlSingleBar({ label: 'Total HCL-32', value: h.yesCount, valLabel: `${h.yesCount}/32`, color: h.yesCount >= 14 ? 'alert' : (h.yesCount >= 11 ? 'warn' : 'muted') }, 32, { cutoffs: [{ value: 14, label: 'Corte (14)', color: 'alert' }] })
      }) });
    }
    if (pSc.bsds) {
      const b = pSc.bsds; bipLevels.push(b.level);
      bipCards.push({ level: b.level, shortSummary: `BSDS (${b.sum}/25)`, html: renderUniformScaleCard({
        title: 'BSDS — Espectro Bipolar', level: b.level, levelLabel: b.levelLabel, helpKey: 'bsds',
        metricsHtml: renderCompactMetric(`${b.sum} / 25`, pacDateStr, [
          `Frases: ${b.checked}/19 · Ajuste global: +${b.adjPts}`,
          b.item6Flag ? `<strong style="color:var(--alert-text);">Marcó frase 6 (desesperanza / suicidio).</strong>` : ''
        ]),
        chartHtml: C.htmlSingleBar({ label: 'Puntaje BSDS', value: b.sum, valLabel: `${b.sum}/25`, color: b.sum >= 20 ? 'alert' : (b.sum >= 13 ? 'warn' : 'muted') }, 25, { cutoffs: [{ value: 13, label: 'Pos. (13)', color: 'warn' }, { value: 20, label: 'Alta (20)', color: 'alert' }] })
      }) });
    }

    // 4. Depresión y riesgo
    const depCards = [], depLevels = [];
    ['cssrs', 'madrs'].forEach(iid => ents.filter(e => e.instrumento_id === iid).forEach(ev => {
      const c = renderInterviewCardObj(ev); if (c) { depLevels.push(c.level); depCards.push(c); }
    }));
    if (pSc.phq9) {
      const ph = pSc.phq9; depLevels.push(ph.level);
      depCards.push({ level: ph.level, shortSummary: `PHQ-9 (${ph.sum}/27)`, html: renderUniformScaleCard({
        title: 'PHQ-9 — Depresión', level: ph.level, levelLabel: ph.levelLabel, helpKey: 'phq9',
        metricsHtml: renderCompactMetric(`${ph.sum} / 27`, pacDateStr, [
          ph.item9 > 0 ? `<strong style="color:var(--alert-text);">Ítem 9 (riesgo): ${ph.item9}/3</strong>` : '',
          ph.impacto && ph.impacto !== 'Nada difícil' ? `Impacto funcional: ${esc(ph.impacto)}` : '',
          ph.missingTotal ? `${ph.missingTotal} ítem(s) omitido(s)` : ''
        ]),
        chartHtml: C.htmlSingleBar({ label: 'Puntaje PHQ-9', value: ph.sum, valLabel: `${ph.sum}/27`, color: ph.sum >= 10 || ph.alertSafety ? 'alert' : (ph.sum >= 5 ? 'warn' : 'muted') }, 27, { cutoffs: [{ value: 10, label: 'Corte (10)', color: 'warn' }, { value: 15, label: 'Mod-G (15)', color: 'alert' }] })
      }) });
    }

    // 5. Ansiedad
    const anxCards = [], anxLevels = [];
    if (pSc.gad7) {
      const g = pSc.gad7; anxLevels.push(g.level);
      anxCards.push({ level: g.level, shortSummary: `GAD-7 (${g.sum}/21)`, html: renderUniformScaleCard({
        title: 'GAD-7 — Ansiedad Generalizada', level: g.level, levelLabel: g.band, helpKey: 'gad7',
        metricsHtml: renderCompactMetric(`${g.sum} / 21`, pacDateStr, [g.missingTotal ? `${g.missingTotal} omitido(s)${g.proratedSum ? ' · prorrat. ' + g.proratedSum : ''}` : '']),
        chartHtml: C.htmlSingleBar({ label: 'Puntaje GAD-7', value: g.sum, valLabel: `${g.sum}/21`, color: g.sum >= 10 ? 'alert' : (g.sum >= 5 ? 'warn' : 'muted') }, 21, { cutoffs: [{ value: 10, label: 'Corte (10)', color: 'warn' }, { value: 15, label: 'Grave (15)', color: 'alert' }] })
      }) });
    }
    if (pSc.spin) {
      const sp = pSc.spin; anxLevels.push(sp.level);
      anxCards.push({ level: sp.level, shortSummary: `SPIN (${sp.sum}/68)`, html: renderUniformScaleCard({
        title: 'SPIN — Ansiedad Social', level: sp.level, levelLabel: sp.levelLabel, helpKey: 'spin',
        metricsHtml: renderCompactMetric(`${sp.sum} / 68`, pacDateStr, []),
        chartHtml: wrapChartScroll(C.svgHorizontalBars([{ label: 'Total SPIN', value: sp.sum, valLabel: `${sp.sum}/68`, color: sp.sum >= 31 ? 'alert' : (sp.sum >= 19 ? 'warn' : 'muted') }, ...sp.subscales.map(s => ({ label: s.label, value: Math.round((s.sum / s.max) * 68), valLabel: `${s.sum}/${s.max}`, color: 'var(--ch-p0)' }))], 68, { cutoffs: [{ value: 19, label: 'Tamiz. (19)', color: 'warn' }, { value: 31, label: 'Mod. (31)', color: 'alert' }] }), true)
      }) });
    }
    if (pSc.pdss_sr) {
      const pd = pSc.pdss_sr; anxLevels.push(pd.level);
      anxCards.push({ level: pd.level, shortSummary: `PDSS-SR (${pd.sum}/28)`, html: renderUniformScaleCard({
        title: 'PDSS-SR — Pánico y Agorafobia', level: pd.level, levelLabel: pd.levelLabel, helpKey: 'pdss_sr',
        metricsHtml: renderCompactMetric(`${pd.sum} / 28`, pacDateStr, []),
        chartHtml: C.htmlSingleBar({ label: 'Puntaje PDSS-SR', value: pd.sum, valLabel: `${pd.sum}/28`, color: pd.sum >= 6 ? 'alert' : (pd.sum >= 2 ? 'warn' : 'muted') }, 28, { cutoffs: [{ value: 6, label: 'Clín. (6)', color: 'warn' }, { value: 16, label: 'Grave (16)', color: 'alert' }] })
      }) });
    }

    // 6. TOC
    const tocCards = [], tocLevels = [];
    ents.filter(e => e.instrumento_id === 'ybocs').forEach(ev => {
      const c = renderInterviewCardObj(ev); if (c) { tocLevels.push(c.level); tocCards.push(c); }
    });
    if (pSc.ocir) {
      const oc = pSc.ocir; tocLevels.push(oc.level);
      tocCards.push({ level: oc.level, shortSummary: `OCI-R (${oc.sum}/72)`, html: renderUniformScaleCard({
        title: 'OCI-R — Obsesivo-Compulsivo', level: oc.level, levelLabel: oc.levelLabel, helpKey: 'ocir',
        metricsHtml: renderCompactMetric(`${oc.sum} / 72`, pacDateStr, []),
        chartHtml: wrapChartScroll(C.svgHorizontalBars(oc.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/12`, color: s.sum >= 6 ? 'alert' : (s.sum >= 4 ? 'warn' : 'var(--ch-p0)') })), 12, { cutoffs: [{ value: 6, label: 'Elev. (6)', color: 'warn' }] }), true)
      }) });
    }

    // 7. Sueño
    const sueCards = [], sueLevels = [];
    if (pSc.isi) {
      const is = pSc.isi; sueLevels.push(is.level);
      sueCards.push({ level: is.level, shortSummary: `ISI (${is.sum}/28)`, html: renderUniformScaleCard({
        title: 'ISI — Gravedad del Insomnio', level: is.level, levelLabel: is.band, helpKey: 'isi',
        metricsHtml: renderCompactMetric(`${is.sum} / 28`, pacDateStr, []),
        chartHtml: C.htmlSingleBar({ label: 'Puntaje ISI', value: is.sum, valLabel: `${is.sum}/28`, color: is.sum >= 15 ? 'alert' : (is.sum >= 8 ? 'warn' : 'muted') }, 28, { cutoffs: [{ value: 8, label: 'Sub. (8)', color: 'warn' }, { value: 15, label: 'Clín. (15)', color: 'alert' }] })
      }) });
    }
    if (pSc.ess) {
      const es = pSc.ess; sueLevels.push(es.level);
      sueCards.push({ level: es.level, shortSummary: `ESS (${es.sum}/24)`, html: renderUniformScaleCard({
        title: 'Epworth (ESS) — Somnolencia Diurna', level: es.level, levelLabel: es.levelLabel, helpKey: 'ess',
        metricsHtml: renderCompactMetric(`${es.sum} / 24`, pacDateStr, []),
        chartHtml: C.htmlSingleBar({ label: 'Puntaje ESS', value: es.sum, valLabel: `${es.sum}/24`, color: es.sum >= 13 ? 'alert' : (es.sum >= 11 ? 'warn' : 'muted') }, 24, { cutoffs: [{ value: 11, label: 'Leve (11)', color: 'warn' }, { value: 16, label: 'Grave (16)', color: 'alert' }] })
      }) });
    }

    if (pSc.rmeq) {
      const rm = pSc.rmeq; sueLevels.push(rm.level);
      sueCards.push({ level: rm.level, shortSummary: `rMEQ (${rm.sum}/25)`, html: renderUniformScaleCard({
        title: 'rMEQ — Cronotipo', level: rm.level, levelLabel: rm.levelLabel, helpKey: 'rmeq',
        metricsHtml: renderCompactMetric(`${rm.sum} / 25`, pacDateStr, []),
        chartHtml: C.htmlSingleBar({ label: 'Puntaje rMEQ (bajo = vespertino)', value: rm.sum, valLabel: `${rm.sum}/25`, color: rm.sum <= 7 ? 'alert' : (rm.sum <= 11 ? 'warn' : 'var(--ch-p1)') }, 25, { cutoffs: [{ value: 8, label: 'Vesp. (≤7)', color: 'alert' }, { value: 18, label: 'Mat. (≥18)', color: 'ok' }] })
      }) });
    }
    // 8. Trauma
    const traCards = [], traLevels = [];
    if (pSc.pcl5) {
      const pc = pSc.pcl5; traLevels.push(pc.level);
      traCards.push({ level: pc.level, shortSummary: `PCL-5 (${pc.sum}/80)`, html: renderUniformScaleCard({
        title: 'PCL-5 — TEPT (DSM-5)', level: pc.level, levelLabel: pc.levelLabel, helpKey: 'pcl5',
        metricsHtml: renderCompactMetric(`${pc.sum} / 80`, pacDateStr, [pc.meetsClusters ? 'Cumple criterios clusters B–E' : '']),
        chartHtml: wrapChartScroll(C.svgHorizontalBars([{ label: 'Total PCL-5', value: pc.sum, valLabel: `${pc.sum}/80`, color: pc.sum >= 33 ? 'alert' : (pc.sum >= 20 ? 'warn' : 'muted') }, ...pc.clusters.map(c => ({ label: c.label, value: Math.round((c.sum / c.max) * 80), valLabel: `${c.sum}/${c.max}`, color: c.count >= c.req ? 'var(--ch-p0)' : 'muted' }))], 80, { cutoffs: [{ value: 33, label: 'Corte (33)', color: 'alert' }] }), true)
      }) });
    }
    if (pSc.itq) {
      const it = pSc.itq; traLevels.push(it.level);
      traCards.push({ level: it.level, shortSummary: `ITQ (TEPT ${it.ptsdSym} · DSO ${it.dsoSym})`, html: renderUniformScaleCard({
        title: 'ITQ — Trauma (CIE-11)', level: it.level, levelLabel: it.levelLabel, helpKey: 'itq',
        metricsHtml: renderCompactMetric(`TEPT: ${it.ptsdSym}/24 · DSO: ${it.dsoSym}/24`, pacDateStr, []),
        chartHtml: wrapChartScroll(C.svgHorizontalBars(it.clusters.map(c => ({ label: c.label, value: c.sum, valLabel: `${c.sum}/8${c.met ? ' ✓' : ''}`, color: c.met ? 'alert' : 'muted' })), 8, { cutoffs: [{ value: 2, label: 'Umbral (2)', color: 'warn' }] }), true)
      }) });
    }
    if (pSc.ders_sf) {
      const dr = pSc.ders_sf; traLevels.push(dr.level);
      traCards.push({ level: dr.level, shortSummary: `DERS-SF (${dr.sum}/90)`, html: renderUniformScaleCard({
        title: 'DERS-SF — Regulación Emocional', level: dr.level, levelLabel: dr.levelLabel, helpKey: 'ders_sf',
        metricsHtml: renderCompactMetric(`${dr.sum} / 90`, pacDateStr, [`Media: ${S.formatNum(dr.mean, 2)}/5`]),
        chartHtml: wrapChartScroll(C.svgHorizontalBars(dr.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/15`, color: s.sum >= 10 ? 'alert' : (s.sum >= 8 ? 'warn' : 'var(--ch-p0)') })), 15, { cutoffs: [{ value: 9, label: 'Elev. (9)', color: 'warn' }] }), true)
      }) });
    }

    // 9. Tamizajes diferenciales
    const tamCards = [], tamLevels = [];
    if (pSc.audit) {
      const au = pSc.audit; tamLevels.push(au.level);
      tamCards.push({ level: au.level, shortSummary: `AUDIT (${au.sum}/40)`, html: renderUniformScaleCard({
        title: 'AUDIT — Consumo de Alcohol', level: au.level, levelLabel: au.levelLabel, helpKey: 'audit',
        metricsHtml: renderCompactMetric(`${au.sum} / 40`, pacDateStr, [`AUDIT-C: ${au.auditC}/12`]),
        chartHtml: C.htmlSingleBar({ label: 'Puntaje AUDIT', value: au.sum, valLabel: `${au.sum}/40`, color: au.sum >= 16 ? 'alert' : (au.sum >= 8 ? 'warn' : 'muted') }, 40, { cutoffs: [{ value: 8, label: 'Riesgo (8)', color: 'warn' }, { value: 16, label: 'Perj. (16)', color: 'alert' }] })
      }) });
    }
    if (pSc.dast10) {
      const da = pSc.dast10; tamLevels.push(da.level);
      tamCards.push({ level: da.level, shortSummary: `DAST-10 (${da.sum}/10)`, html: renderUniformScaleCard({
        title: 'DAST-10 — Sustancias (No Alcohol)', level: da.level, levelLabel: da.levelLabel, helpKey: 'dast10',
        metricsHtml: renderCompactMetric(`${da.sum} / 10`, pacDateStr, []),
        chartHtml: C.htmlSingleBar({ label: 'Puntaje DAST-10', value: da.sum, valLabel: `${da.sum}/10`, color: da.sum >= 3 ? 'alert' : (da.sum >= 1 ? 'warn' : 'muted') }, 10, { cutoffs: [{ value: 3, label: 'Mod. (3)', color: 'warn' }, { value: 6, label: 'Sust. (6)', color: 'alert' }] })
      }) });
    }
    if (pSc.msi_bpd) {
      const mb = pSc.msi_bpd; tamLevels.push(mb.level);
      tamCards.push({ level: mb.level, shortSummary: `MSI-BPD (${mb.yesCount}/10)`, html: renderUniformScaleCard({
        title: 'MSI-BPD — Tamizaje TLP', level: mb.level, levelLabel: mb.levelLabel, helpKey: 'msi_bpd',
        metricsHtml: renderCompactMetric(`${mb.yesCount} / 10 Sí`, pacDateStr, [mb.item2Flag ? `<strong style="color:var(--alert-text);">Ítem 2 positivo: autolesiones o intento suicida.</strong>` : '']),
        chartHtml: C.htmlSingleBar({ label: 'Puntaje MSI-BPD', value: mb.yesCount, valLabel: `${mb.yesCount}/10`, color: mb.yesCount >= 7 || mb.alertSafety ? 'alert' : (mb.yesCount >= 5 ? 'warn' : 'muted') }, 10, { cutoffs: [{ value: 7, label: 'Corte (7)', color: 'alert' }] })
      }) });
    }
    if (pSc.bes) {
      const be = pSc.bes; tamLevels.push(be.level);
      tamCards.push({ level: be.level, shortSummary: `BES (${be.sum}/46)`, html: renderUniformScaleCard({
        title: 'BES — Atracones Alimentarios', level: be.level, levelLabel: be.levelLabel, helpKey: 'bes',
        metricsHtml: renderCompactMetric(`${be.sum} / 46`, pacDateStr, []),
        chartHtml: C.htmlSingleBar({ label: 'Puntaje BES', value: be.sum, valLabel: `${be.sum}/46`, color: be.sum >= 27 ? 'alert' : (be.sum >= 18 ? 'warn' : 'muted') }, 46, { cutoffs: [{ value: 18, label: 'Mod. (18)', color: 'warn' }, { value: 27, label: 'Grave (27)', color: 'alert' }] })
      }) });
    }

    // 10. Seguimiento
    const segCards = [], segLevels = [];
    if (pSc.who5) {
      const wh = pSc.who5; segLevels.push(wh.level);
      segCards.push({ level: wh.level, shortSummary: `WHO-5 (${wh.pct}%)`, html: renderUniformScaleCard({
        title: 'WHO-5 — Bienestar OMS', level: wh.level, levelLabel: wh.levelLabel, helpKey: 'who5',
        metricsHtml: renderCompactMetric(`${wh.pct}%`, pacDateStr, []),
        chartHtml: C.htmlSingleBar({ label: 'Índice de bienestar (mayor = mejor)', value: wh.pct, valLabel: `${wh.pct}%`, color: wh.pct <= 28 ? 'alert' : (wh.pct <= 50 ? 'warn' : 'ok') }, 100, { cutoffs: [{ value: 28, label: 'Bajo (28%)', color: 'alert' }, { value: 50, label: 'Umbral (50%)', color: 'warn' }] })
      }) });
    }
    if (pSc.fibser) {
      const fb = pSc.fibser; segLevels.push(fb.level);
      segCards.push({ level: fb.level, shortSummary: `FIBSER (Carga ${fb.burden}/6)`, html: renderUniformScaleCard({
        title: 'FIBSER — Efectos Adversos', level: fb.level, levelLabel: fb.levelLabel, helpKey: 'fibser',
        metricsHtml: renderCompactMetric(`Carga: ${fb.burden} / 6`, pacDateStr, []),
        chartHtml: wrapChartScroll(C.svgHorizontalBars([
          { label: 'Frecuencia', value: fb.freq, valLabel: `${fb.freq}/6`, color: fb.freq >= 4 ? 'warn' : 'var(--ch-p0)' },
          { label: 'Intensidad', value: fb.inten, valLabel: `${fb.inten}/6`, color: fb.inten >= 4 ? 'warn' : 'var(--ch-p0)' },
          { label: 'Interferencia', value: fb.burden, valLabel: `${fb.burden}/6`, color: fb.burden >= 5 ? 'alert' : (fb.burden >= 3 ? 'warn' : 'muted') }
        ], 6, { cutoffs: [{ value: 3, label: 'Revisar (3)', color: 'warn' }, { value: 5, label: 'Ajustar (5)', color: 'alert' }] }), false)
      }) });
    }
    if (pSc.salsex) {
      const sx = pSc.salsex; segLevels.push(sx.level);
      segCards.push({ level: sx.level, shortSummary: `SALSEX (${sx.sum}/15)`, html: renderUniformScaleCard({
        title: 'PRSexDQ-SALSEX — Esfera Sexual', level: sx.level, levelLabel: sx.levelLabel, helpKey: 'salsex',
        metricsHtml: renderCompactMetric(`${sx.sum} / 15`, pacDateStr, [
          sx.adherenceRisk ? `<strong style="color:var(--alert-text);">Tolerabilidad (Ítem 7 = ${sx.item7}/3): riesgo para adherencia.</strong>` : ''
        ]),
        chartHtml: C.htmlSingleBar({ label: 'Total SALSEX (ítems 3–7)', value: sx.sum, valLabel: `${sx.sum}/15`, color: sx.sum >= 6 || sx.adherenceRisk ? 'alert' : (sx.sum >= 1 ? 'warn' : 'muted') }, 15, { cutoffs: [{ value: 6, label: 'Mod. (6)', color: 'warn' }, { value: 11, label: 'Grave (11)', color: 'alert' }] })
      }) });
    }

    const totalInfInTdah = new Set([...biInf.map(x => x.idx), ...baInf.map(x => x.idx), ...bdInf.map(x => x.idx), ...bfInf.map(x => x.idx)]).size;
    const sections = [
      { id: 'bip',  short: 'TB',         title: 'Trastorno bipolar',            cards: bipCards,  level: worstLevel(bipLevels),  meta: `${bipCards.length} instrumento(s)` },
      { id: 'dep',  short: 'Depresión',  title: 'Depresión y riesgo',           cards: depCards,  level: worstLevel(depLevels),  meta: `${depCards.length} instrumento(s)` },
      { id: 'sue',  short: 'Sueño',      title: 'Sueño y cronotipo',            cards: sueCards,  level: worstLevel(sueLevels),  meta: `${sueCards.length} instrumento(s)` },
      { id: 'anx',  short: 'Ansiedad',   title: 'Ansiedad',                     cards: anxCards,  level: worstLevel(anxLevels),  meta: `${anxCards.length} instrumento(s)` },
      { id: 'toc',  short: 'TOC',        title: 'TOC (Obsesiones y compulsiones)', cards: tocCards, level: worstLevel(tocLevels), meta: `${tocCards.length} instrumento(s)` },
      { id: 'tra',  short: 'Trauma',     title: 'Trauma y regulación emocional', cards: traCards, level: worstLevel(traLevels),  meta: `${traCards.length} instrumento(s)` },
      { id: 'tea',  short: 'TEA / CEA',  title: 'Espectro autista (TEA / CEA)', cards: teaCards,  level: worstLevel(teaLevels),  meta: `${teaCards.length} instrumento(s)` },
      { id: 'tdah', short: 'TDAH',       title: 'TDAH y Desconexión Cognitiva', cards: tdahCards, level: worstLevel(tdahLevels), meta: `${tdahCards.length} instrumento(s)${totalInfInTdah ? ' · ' + totalInfInTdah + ' allegado(s)' : ''}` },
      { id: 'tam',  short: 'Diferenc.',  title: 'Tamizajes diferenciales y alimentación', cards: tamCards, level: worstLevel(tamLevels), meta: `${tamCards.length} instrumento(s)` },
      { id: 'seg',  short: 'Seguim.',    title: 'Seguimiento psicofarmacológico y bienestar', cards: segCards, level: worstLevel(segLevels), meta: `${segCards.length} instrumento(s)` }
    ].filter(s => s.cards.length > 0);

    const alteredSecs = sections.filter(s => s.level !== 'esperable');
    const quickMapHtml = alteredSecs.length ? `
      <div class="quick-domain-map">
        <span class="quick-map-label">Hallazgos:</span>
        ${alteredSecs.map(s => `<button type="button" class="quick-map-chip level-${s.level}" data-jump-domain="${esc(s.id)}">${esc(s.short)} · ${esc(s.level === 'alerta' ? 'Alerta' : (s.level === 'significativo' ? 'Signif.' : 'Leve'))}</button>`).join('')}
      </div>` : '';

    return `
      ${safetyAlerts.length ? `<div class="alert-banner alert-danger"><strong>ALERTA DE RIESGO SUICIDA / AUTOLESIVO:</strong><ul style="margin:6px 0 0;padding-left:18px;">${safetyAlerts.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
      <div class="card toolbar-card" style="padding:12px 16px;">
        <div class="results-toolbar-row">
          <div class="results-toolbar-left">
            ${pacSubs.length ? `<label class="small muted" for="sel-sub-view"><strong>Toma paciente:</strong></label><select id="sel-sub-view" class="select toolbar-select">${pacSubs.map(s => `<option value="${esc(s.token)}" ${selPac && s.token === selPac.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)} (${Object.keys(s.respuestas || {}).length} escalas)${!String(s.revisado_en || '').trim() ? ' · Nueva' : ''}</option>`).join('')}</select>` : '<span class="small muted">Sin toma de autorreporte (mostrando allegados/consulta)</span>'}
          </div>
          <div class="results-toolbar-right">
            <button type="button" class="btn btn-primary btn-sm" id="btn-export-report">Generar informe</button>
          </div>
        </div>
        ${(excludedCount > 0 || includeAll) && infSubs.length ? `<div class="window-filter-bar"><label class="window-toggle-label"><input type="checkbox" id="chk-include-all-dates" ${includeAll ? 'checked' : ''}><span>Incluir allegados de otras fechas${excludedCount ? ` (${excludedCount} fuera de ±${windowDays} días)` : ''}</span></label><span class="small muted">BAARS-IV Infancia siempre muestra todos los allegados de infancia.</span></div>` : ''}
      </div>
      ${quickMapHtml}
      ${sections.map(sec => `
        <details class="disorder-accordion" data-domain-acc="${esc(sec.id)}">
          <summary>
            <div class="disorder-sum-left">
              <div class="disorder-sum-title">${esc(sec.title)}</div>
              <div class="disorder-sum-meta">${esc(sec.meta)}</div>
            </div>
            <div class="disorder-sum-right">${levelPill(sec.level, LEVEL_NAMES[sec.level])}<span class="disorder-chevron">▼</span></div>
          </summary>
          <div class="disorder-body">${splitDomainCards(sec.cards)}</div>
        </details>`).join('')}`;
  }

  function bindEvents() {
    // Acordeones independientes: abrir uno NO cierra los demás; arrancan todos cerrados
    document.querySelectorAll('[data-jump-domain]').forEach(btn => btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-jump-domain');
      const acc = document.querySelector(`[data-domain-acc="${id}"]`);
      if (acc) {
        acc.open = true;
        acc.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }));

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
