/**
 * Escalas Clínicas — Pestaña Unificada «Resultados y evolución» (v1.9.1)
 */
window.ResultsUI = (function () {
  'use strict';

  const esc = s => window.AppRegistry.esc(s);
  const LEVEL_NAMES = { alerta: 'Prioritario', significativo: 'Significativo', subumbral: 'Subsindrómico', esperable: 'Esperable' };
  const LEVEL_RANK  = { alerta: 4, significativo: 3, subumbral: 2, esperable: 1 };
  const RMEQ_ZONES = [
    { from: 4, to: 7.5,  label: 'Definitivamente vespertino', fill: 'rgba(194, 65, 12, 0.28)' },
    { from: 7.5, to: 11.5, label: 'Moderadamente vespertino', fill: 'rgba(217, 119, 6, 0.24)' },
    { from: 11.5, to: 17.5, label: 'Tipo intermedio',         fill: 'rgba(30, 58, 95, 0.16)' },
    { from: 17.5, to: 21.5, label: 'Moderadamente matutino',  fill: 'rgba(13, 148, 136, 0.22)' },
    { from: 21.5, to: 25,   label: 'Definitivamente matutino',fill: 'rgba(15, 118, 110, 0.30)' }
  ];
  const chartStateMap = {};

  function pStyleTag(idx) {
    const col = window.AppCharts.getParticipantColor(idx);
    return `background:color-mix(in srgb, ${col} 16%, transparent);color:${col};border-color:color-mix(in srgb, ${col} 42%, transparent);`;
  }
  function worstLevel(levels) {
    let w = 'esperable';
    (levels || []).forEach(lv => { if ((LEVEL_RANK[lv] || 1) > (LEVEL_RANK[w] || 1)) w = lv; });
    return w;
  }
  function sevPill(level, customText) {
    const cls = level === 'alerta' ? 'sev-alerta' : (level === 'significativo' ? 'sev-significativo' : (level === 'subumbral' ? 'sev-subumbral' : 'sev-esperable'));
    return `<span class="sev-pill ${cls}">${esc(customText || LEVEL_NAMES[level] || 'Esperable')}</span>`;
  }
  function levelToBarColor(level) {
    if (level === 'alerta' || level === 'significativo') return 'alert';
    if (level === 'subumbral') return 'warn';
    return 'var(--ch-p0)';
  }
  function helpBtn(key) {
    return `<button type="button" class="help-btn" data-help-key="${esc(key)}" title="Puntos de corte, autoría y referencia">?</button>`;
  }

  function renderMultiTable(rows, columns) {
    return `
      <div class="src-table-wrap">
        <table class="src-multi-table">
          <thead><tr><th>Participante</th><th>Fecha</th>${columns.map(c => `<th>${esc(c.label)}</th>`).join('')}<th>Interpretación</th></tr></thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td><span class="src-participant-tag" style="${pStyleTag(r.idx)}">${esc(r.name)}</span>${r.isNew ? ' <span class="badge badge-accent" style="padding:1px 6px;font-size:0.68rem;">Nueva</span>' : ''}</td>
                <td class="small muted">${esc(r.date)}</td>
                ${columns.map(c => `<td><strong>${esc(r.vals[c.key] !== undefined ? r.vals[c.key] : '—')}</strong></td>`).join('')}
                <td>${sevPill(r.level, r.levelLabel)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function renderInteractiveChartBox(chartId, participants, renderFn) {
    chartStateMap[chartId] = { participants, enabled: participants.map(() => true), renderFn };
    const chipsHtml = participants.length > 1 ? `
      <div class="chart-toggle-bar" data-chart-toggles="${esc(chartId)}">
        <span class="small muted" style="font-weight:700;margin-right:2px;">Mostrar:</span>
        ${participants.map((p, i) => `<button type="button" class="chart-toggle-chip is-on" data-chart-id="${esc(chartId)}" data-p-idx="${i}" style="--chip-col:${window.AppCharts.getParticipantColor(p.idx)};"><span class="chart-toggle-dot"></span>${esc(p.label)}</button>`).join('')}
      </div>` : '';
    return `<div class="src-chart-slot">${chipsHtml}<div class="chart-scroll-x"><div class="chart-scroll-inner" id="chart-slot-${esc(chartId)}">${renderFn(participants.map(() => true))}</div></div></div>`;
  }

  function renderEvolutionBlock(evo) {
    if (!evo) return '';
    const histRows = (evo.history || []).map(h => {
      if (h.entrevistaId) {
        return `<div class="evo-hist-row">
          <span><strong>${esc(h.dateStr)}</strong> · ${esc(h.scoreText)}</span>
          <div style="display:flex;align-items:center;gap:6px;">
            ${sevPill(h.level, h.levelLabel)}
            <button type="button" class="btn btn-sm" data-open-interview="${esc(h.entrevistaId)}">Abrir</button>
          </div>
        </div>`;
      }
      if (h.pacToken) {
        return `<button type="button" class="evo-hist-row is-clickable" data-jump-pac-date="${esc(h.pacToken)}" title="Ver corte completo del ${esc(h.dateStr)}">
          <span><strong>${esc(h.dateStr)}</strong> · ${esc(h.scoreText)}</span>
          <div style="display:flex;align-items:center;gap:6px;">
            ${sevPill(h.level, h.levelLabel)}
            <span class="small muted">Ver fecha →</span>
          </div>
        </button>`;
      }
      return `<div class="evo-hist-row"><span><strong>${esc(h.dateStr)}</strong> · ${esc(h.scoreText)}</span>${sevPill(h.level, h.levelLabel)}</div>`;
    }).join('');
    return `
      <div class="evo-panel-inner">
        ${evo.svg ? `<div class="chart-scroll-x"><div class="chart-scroll-inner">${evo.svg}</div></div>` : ''}
        ${histRows ? `<div class="evo-hist-list">${histRows}</div>` : ''}
      </div>`;
  }

  function renderUniformScaleCard(opts) {
    const level = opts.level || 'esperable';
    const hasEvo = !!(opts.evolution && opts.evolution.count >= 2);
    const defaultEvo = !!(hasEvo && opts.defaultToEvolution);
    const cardId = opts.cardId || ('sc_' + Math.random().toString(36).slice(2, 9));
    return `
      <div class="scale-result-card level-${level}" data-scale-card="${esc(cardId)}">
        <div class="src-head">
          <div style="min-width:0;">
            <div class="src-title">${esc(opts.title)}</div>
            ${opts.subtitle ? `<div class="src-sub">${esc(opts.subtitle)}</div>` : ''}
          </div>
          <div class="src-head-right">
            ${hasEvo && opts.evolution.summary ? `<span class="badge badge-primary evo-delta-pill">${esc(opts.evolution.summary)}</span>` : ''}
            ${opts.isConsult ? '<span class="badge-consult">En consulta</span>' : ''}
            ${sevPill(level, opts.levelLabel)}
            ${opts.extraBtnHtml || ''}
            ${opts.helpKey ? helpBtn(opts.helpKey) : ''}
          </div>
        </div>
        ${hasEvo ? `
          <div class="card-mode-tabs" role="tablist">
            <button type="button" class="card-mode-btn ${!defaultEvo ? 'active' : ''}" data-card-mode-btn="${esc(cardId)}" data-card-mode="cut">Corte actual</button>
            <button type="button" class="card-mode-btn ${defaultEvo ? 'active' : ''}" data-card-mode-btn="${esc(cardId)}" data-card-mode="evo">Evolución (${opts.evolution.count} fechas)</button>
          </div>` : ''}
        <div class="card-pane-cut ${defaultEvo ? 'hidden' : ''}" data-card-pane="${esc(cardId)}" data-pane-kind="cut">
          ${opts.bodyHtml || ''}
          ${opts.chartHtml || ''}
          ${opts.noteHtml || ''}
        </div>
        ${hasEvo ? `<div class="card-pane-evo ${defaultEvo ? '' : 'hidden'}" data-card-pane="${esc(cardId)}" data-pane-kind="evo">${renderEvolutionBlock(opts.evolution)}</div>` : ''}
      </div>`;
  }

  function renderDomainAccordion(sec, forceOpen) {
    const posCards = sec.cards.filter(c => c.level !== 'esperable');
    const negCards = sec.cards.filter(c => c.level === 'esperable');
    const allNeg = posCards.length === 0;
    return `
      <details class="disorder-accordion" data-domain-acc="${esc(sec.id)}" ${forceOpen ? 'open' : ''}>
        <summary>
          <div class="disorder-sum-left">
            <div class="disorder-sum-title">${esc(sec.title)}</div>
            <div class="disorder-sum-meta">${esc(sec.meta)}</div>
          </div>
          <div class="disorder-sum-right">
            ${sec.evoCount > 0 ? `<span class="badge badge-primary" style="font-size:0.72rem;">Con evolución (${sec.evoCount})</span>` : ''}
            ${sevPill(sec.level)}
            <span class="disorder-chevron">▼</span>
          </div>
        </summary>
        <div class="disorder-body">
          ${posCards.map(c => c.html).join('')}
          ${negCards.length ? (allNeg
            ? negCards.map(c => c.html).join('')
            : `<details class="neg-scales-toggle">
                <summary><span>Ver ${negCards.length} escala(s) dentro de rango esperable</span><span class="small muted">▼</span></summary>
                <div class="neg-scales-body">${negCards.map(c => c.html).join('')}</div>
              </details>`) : ''}
        </div>
      </details>`;
  }

  function renderCgiAccordion(p, cgis, onlyEvo) {
    const S = window.AppScoring, C = window.AppCharts;
    const sortedAsc = (cgis || []).slice().sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
    const sortedDesc = sortedAsc.slice().reverse();
    const pts = sortedAsc.filter(c => c.cgi_s).map(c => ({ label: S.formatDateAR(c.fecha), value: Number(c.cgi_s) }));
    const hasEvo = pts.length >= 2;
    if (onlyEvo && !hasEvo) return '';
    const latest = sortedDesc[0] || null;
    const latestMeta = latest
      ? `Último registro: ${S.formatDateAR(latest.fecha)}${latest.cgi_s ? ` · CGI-S ${latest.cgi_s}/7 (${S.CGI_S_LABELS[latest.cgi_s] || ''})` : ''}${latest.cgi_i ? ` · CGI-I ${latest.cgi_i}/7` : ''}`
      : 'Sin registros cargados';
    return `
      <details class="disorder-accordion" data-domain-acc="cgi" ${onlyEvo && hasEvo ? 'open' : ''}>
        <summary>
          <div class="disorder-sum-left">
            <div class="disorder-sum-title">Impresión Clínica Global (CGI)</div>
            <div class="disorder-sum-meta">${esc(latestMeta)}</div>
          </div>
          <div class="disorder-sum-right">
            ${hasEvo ? `<span class="badge badge-primary" style="font-size:0.72rem;">Con evolución (${pts.length})</span>` : ''}
            <span class="badge-consult">En consulta</span>
            <span class="disorder-chevron">▼</span>
          </div>
        </summary>
        <div class="disorder-body">
          ${hasEvo ? `<div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgLineChart(pts, 7, '/7', null)}</div></div>` : ''}
          ${sortedDesc.length ? `
            <div class="evo-hist-list">
              ${sortedDesc.map(c => `
                <div class="evo-hist-row">
                  <div>
                    <strong>${S.formatDateAR(c.fecha)}</strong>
                    ${c.cgi_s ? ` · CGI-S ${esc(c.cgi_s)}/7 (${esc(S.CGI_S_LABELS[c.cgi_s] || '')})` : ''}
                    ${c.cgi_i ? ` · CGI-I ${esc(c.cgi_i)}/7 (${esc(S.CGI_I_LABELS[c.cgi_i] || '')})` : ''}
                    ${c.notas ? `<div class="small muted" style="margin-top:2px;">${esc(c.notas)}</div>` : ''}
                  </div>
                  <button type="button" class="btn btn-sm btn-danger" data-del-cgi="${esc(c.eval_id)}">Eliminar</button>
                </div>`).join('')}
            </div>` : '<p class="small muted" style="margin:0;">Todavía no registraste evaluaciones CGI para este paciente.</p>'}
          <details class="neg-scales-toggle" style="margin-top:4px;">
            <summary><span>Registrar nueva evaluación CGI-S / CGI-I</span><span class="small muted">▼</span></summary>
            <div style="padding:12px;">
              <div class="form-grid-3">
                <div class="field"><label>Fecha</label><input type="date" id="cgi-fecha" class="input" value="${window.AppRegistry.getLocalIsoDate()}"></div>
                <div class="field"><label>CGI-S (Gravedad)</label><select id="cgi-s" class="select"><option value="">Sin indicar</option>${Object.keys(S.CGI_S_LABELS).map(k => `<option value="${k}">${k} — ${esc(S.CGI_S_LABELS[k])}</option>`).join('')}</select></div>
                <div class="field"><label>CGI-I (Mejoría)</label><select id="cgi-i" class="select"><option value="">Sin indicar</option>${Object.keys(S.CGI_I_LABELS).map(k => `<option value="${k}">${k} — ${esc(S.CGI_I_LABELS[k])}</option>`).join('')}</select></div>
              </div>
              <div class="field"><label>Notas clínicas (opcional)</label><input type="text" id="cgi-notas" class="input" placeholder="Ej.: Ajuste de dosis, evolución favorable..."></div>
              <div style="display:flex;justify-content:flex-end;"><button type="button" class="btn btn-sm btn-primary" id="btn-save-cgi">Guardar registro CGI</button></div>
            </div>
          </details>
        </div>
      </details>`;
  }

  function render(opts) {
    const S = window.AppScoring, C = window.AppCharts;
    const { p, pacSubs, infSubs, ents, cgis, state, safetyAlerts } = opts;
    const windowDays = window.AppAPI.getPrefs().windowDays || 30;
    const isSpecificDate = !!(state.selectedPacSubToken && pacSubs.some(s => s.token === state.selectedPacSubToken));
    const selPac = isSpecificDate ? pacSubs.find(s => s.token === state.selectedPacSubToken) : (pacSubs[0] || null);
    const onlyEvo = !!state.onlyWithEvolution;

    const pacAsc = pacSubs.slice().sort((a, b) => String(a.fecha_envio).localeCompare(String(b.fecha_envio)))
      .map(s => ({ sub: s, token: s.token, dateIso: String(s.fecha_envio || '').slice(0, 10), dateStr: S.formatDateAR(s.fecha_envio), isNew: !!(s.fecha_envio && !String(s.revisado_en || '').trim()), sc: S.scoreSubmission(s) }));
    const pacDesc = pacAsc.slice().reverse();

    const allInfList = S.sortInformantSubmissions(infSubs).map((sub, idx) => ({
      idx: idx + 1, sub, isNew: !!(sub.fecha_envio && !String(sub.revisado_en || '').trim()),
      label: (sub.vinculo && String(sub.vinculo).trim()) || `Allegado ${idx + 1}`,
      dateIso: String(sub.fecha_envio || '').slice(0, 10), dateStr: S.formatDateAR(sub.fecha_envio), sc: S.scoreSubmission(sub)
    }));

    function getPacEntryForScale(sid) {
      if (isSpecificDate) { const cur = pacAsc.find(x => x.token === state.selectedPacSubToken); return (cur && cur.sc[sid]) ? cur : null; }
      return pacDesc.find(x => !!x.sc[sid]) || null;
    }
    function getInfForScale(sid, refDateIso) {
      const k = sid + '_allegado';
      return allInfList.filter(x => {
        if (!x.sc[k]) return false;
        if (state.includeAllDates || !refDateIso) return true;
        const diff = S.daysDiffIso(refDateIso, x.dateIso);
        return diff === null || diff <= windowDays;
      });
    }
    function buildScaleEvo(sid, valueFn, maxVal, unit, cutoff, shortFmtFn) {
      const entries = pacAsc.filter(x => { const o = x.sc[sid]; if (!o) return false; const v = valueFn(o); return v !== null && v !== undefined && !Number.isNaN(Number(v)); });
      if (entries.length < 2) return null;
      const pts = entries.map(x => ({ label: x.dateStr, value: Number(valueFn(x.sc[sid])) }));
      const fmtV = v => String(v).replace('.', ',') + (unit || '');
      return {
        count: entries.length, summary: `${entries.length} fechas · ${fmtV(pts[0].value)} → ${fmtV(pts[pts.length - 1].value)}`,
        svg: C.svgLineChart(pts, maxVal, unit, cutoff),
        history: entries.slice().reverse().map(x => ({ pacToken: x.token, dateStr: x.dateStr, scoreText: shortFmtFn ? shortFmtFn(x.sc[sid]) : fmtV(valueFn(x.sc[sid])), level: x.sc[sid].level, levelLabel: x.sc[sid].levelLabel || x.sc[sid].band || x.sc[sid].resultado }))
      };
    }
    function getInterviewGroup(instId) {
      const list = (ents || []).filter(e => e.instrumento_id === instId).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
      if (!list.length) return null;
      const latest = list[list.length - 1];
      return { list, latest, latestRes: S.scoreInterview(instId, latest.datos) };
    }
    function buildInterviewEvo(instId, list, maxVal, unit, cutoff) {
      if (!list || list.length < 2) return null;
      const scored = list.map(ev => ({ ev, r: S.scoreInterview(instId, ev.datos), dateStr: S.formatDateAR(ev.fecha) }));
      const pts = scored.filter(x => x.r.total !== undefined && x.r.total !== null).map(x => ({ label: x.dateStr, value: Number(x.r.total) }));
      const hasLine = pts.length >= 2 && maxVal;
      return {
        count: list.length,
        summary: hasLine ? `${list.length} fechas · ${pts[0].value}${unit} → ${pts[pts.length - 1].value}${unit}` : `${list.length} evaluaciones`,
        svg: hasLine ? C.svgLineChart(pts, maxVal, unit, cutoff) : '',
        history: scored.slice().reverse().map(x => ({
          entrevistaId: x.ev.entrevista_id, dateStr: x.dateStr,
          scoreText: x.r.total !== undefined ? `${x.r.total}/${x.r.max}` : (instId === 'diva5' ? `Adultez ${x.r.adulto_a}/9 y ${x.r.adulto_hi}/9` : (x.r.riesgo || 'Registrada')),
          level: x.r.level, levelLabel: x.r.diagnostico_label || x.r.label
        }))
      };
    }

    const alertsHtml = safetyAlerts.length ? `<div class="alert-banner alert-danger"><strong>Alertas prioritarias de seguridad:</strong><ul style="margin:6px 0 0;padding-left:18px;">${safetyAlerts.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : '';
    if (!pacSubs.length && !allInfList.length && !(ents || []).length && !(cgis || []).length) {
      return `${alertsHtml}<div class="card" style="text-align:center;padding:34px 20px;"><h3 class="card-title">Sin evaluaciones recibidas todavía</h3><p class="card-desc">Asigná escalas o cargá una evaluación en consulta desde el botón superior.</p></div>`;
    }

    const domainBuckets = {
      bip:  { id: 'bip',  short: 'Trastorno bipolar', title: 'Trastorno bipolar',                          cards: [] },
      dep:  { id: 'dep',  short: 'Depresión',         title: 'Depresión y riesgo',                         cards: [] },
      sue:  { id: 'sue',  short: 'Sueño',             title: 'Sueño y cronotipo',                          cards: [] },
      anx:  { id: 'anx',  short: 'Ansiedad',          title: 'Ansiedad',                                   cards: [] },
      toc:  { id: 'toc',  short: 'TOC',               title: 'TOC (Obsesiones y compulsiones)',            cards: [] },
      tra:  { id: 'tra',  short: 'Trauma',            title: 'Trauma y regulación emocional',              cards: [] },
      tea:  { id: 'tea',  short: 'TEA / CEA',         title: 'Espectro autista (TEA / CEA)',               cards: [] },
      tdah: { id: 'tdah', short: 'TDAH',              title: 'TDAH y Desconexión Cognitiva',               cards: [] },
      tam:  { id: 'tam',  short: 'Diferenciales',     title: 'Tamizajes diferenciales y alimentación',     cards: [] },
      seg:  { id: 'seg',  short: 'Seguimiento',       title: 'Seguimiento psicofarmacológico y bienestar', cards: [] }
    };
    const pushCard = (domKey, level, hasEvo, cardOpts) => {
      if (onlyEvo && !hasEvo) return;
      domainBuckets[domKey].cards.push({ level: level || 'esperable', hasEvo: !!hasEvo, html: renderUniformScaleCard({ ...cardOpts, level, defaultToEvolution: onlyEvo && hasEvo }) });
    };
    const entBtns = ev => `<button type="button" class="btn btn-sm" data-open-interview="${esc(ev.entrevista_id)}">Abrir</button><button type="button" class="btn btn-sm btn-danger" data-del-interview="${esc(ev.entrevista_id)}">Eliminar</button>`;

    // 1. Trastorno bipolar
    const biGrp = getInterviewGroup('bipolarity_index');
    if (biGrp) {
      const ev = biGrp.latest, r = biGrp.latestRes, dm = r.domains || {}, evo = buildInterviewEvo('bipolarity_index', biGrp.list, 100, '/100', { value: 50, label: 'Corte (50)', color: 'warn' });
      pushCard('bip', r.level, !!evo, { title: 'Bipolarity Index', subtitle: `Heteroadministrada · ${S.formatDateAR(ev.fecha)} · Puntaje total ${r.total}/100`, isConsult: true, levelLabel: r.label, helpKey: 'bipolarity_index', extraBtnHtml: entBtns(ev), evolution: evo,
        chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgHorizontalBars([
          { label: 'Características del episodio', value: dm.episodio, valLabel: `${dm.episodio ?? '—'}/20`, color: 'var(--ch-p0)' },
          { label: 'Edad de inicio', value: dm.inicio, valLabel: `${dm.inicio ?? '—'}/20`, color: 'var(--ch-p1)' },
          { label: 'Curso evolutivo', value: dm.curso, valLabel: `${dm.curso ?? '—'}/20`, color: 'var(--ch-p0)' },
          { label: 'Respuesta a tratamiento', value: dm.respuesta, valLabel: `${dm.respuesta ?? '—'}/20`, color: 'var(--ch-p1)' },
          { label: 'Antecedentes familiares', value: dm.familia, valLabel: `${dm.familia ?? '—'}/20`, color: 'var(--ch-p0)' }
        ], 20, { cutoffs: [{ value: 10, label: 'Referencia (10)', color: 'warn' }] })}</div></div></div>` });
    }
    const ymrsGrp = getInterviewGroup('ymrs');
    if (ymrsGrp) {
      const ev = ymrsGrp.latest, r = ymrsGrp.latestRes, evo = buildInterviewEvo('ymrs', ymrsGrp.list, 60, '/60', { value: 13, label: 'Hipomanía (13)', color: 'warn' });
      pushCard('bip', r.level, !!evo, { title: 'YMRS — Escala de Manía de Young', subtitle: `Heteroadministrada · ${S.formatDateAR(ev.fecha)}`, isConsult: true, levelLabel: r.label, helpKey: 'ymrs', extraBtnHtml: entBtns(ev), evolution: evo,
        chartHtml: C.htmlSingleBar({ label: 'Puntaje total YMRS', value: r.total, valLabel: `${r.total}/60`, color: levelToBarColor(r.level) }, 60, { cutoffs: [{ value: 13, label: 'Hipomanía (13)', color: 'warn' }, { value: 20, label: 'Manía (20)', color: 'alert' }] }) });
    }
    const fastGrp = getInterviewGroup('fast');
    if (fastGrp) {
      const ev = fastGrp.latest, r = fastGrp.latestRes, evo = buildInterviewEvo('fast', fastGrp.list, 72, '/72', { value: 21, label: 'Moderado (21)', color: 'warn' });
      pushCard('bip', r.level, !!evo, { title: 'FAST — Funcionamiento en Trastornos del Ánimo', subtitle: `Heteroadministrada · ${S.formatDateAR(ev.fecha)} · Total ${r.total}/72`, isConsult: true, levelLabel: r.label, helpKey: 'fast', extraBtnHtml: entBtns(ev), evolution: evo,
        chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgHorizontalBars((r.domains || []).map(d => ({ label: d.label, value: Math.round((d.sum / d.max) * 100), valLabel: `${d.sum}/${d.max}`, color: (d.sum / d.max) >= 0.5 ? 'alert' : ((d.sum / d.max) >= 0.25 ? 'warn' : 'var(--ch-p0)') })), 100, { cutoffs: [{ value: 30, label: 'Referencia 30%', color: 'warn' }] })}</div></div></div>` });
    }
    const mdqE = getPacEntryForScale('mdq');
    if (mdqE) { const m = mdqE.sc.mdq, evo = buildScaleEvo('mdq', o => o.yesCount, 13, '/13', { value: 7, label: 'Umbral (7 Sí)', color: 'alert' }, o => `${o.yesCount}/13 Sí`); pushCard('bip', m.level, !!evo, { title: 'MDQ — Cuestionario de Trastornos del Ánimo', subtitle: `Autorreporte · ${mdqE.dateStr} · Concurrencia (P2): ${m.p2 || '—'} · Impacto (P3): ${m.p3 || '—'}`, levelLabel: m.resultado, helpKey: 'mdq', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Ítems afirmativos', value: m.yesCount, valLabel: `${m.yesCount}/13 Sí`, color: levelToBarColor(m.level) }, 13, { cutoffs: [{ value: 7, label: 'Umbral (7 Sí)', color: 'alert' }] }) }); }
    const hclE = getPacEntryForScale('hcl32');
    if (hclE) { const h = hclE.sc.hcl32, evo = buildScaleEvo('hcl32', o => o.yesCount, 32, '/32', { value: 14, label: 'Corte (14)', color: 'alert' }, o => `${o.yesCount}/32 Sí`); pushCard('bip', h.level, !!evo, { title: 'HCL-32 — Lista de Hipomanía', subtitle: `Autorreporte · ${hclE.dateStr} · Activo/Eufórico: ${h.f1Activo}/${h.f1Max} · Irritable/Riesgo: ${h.f2Irritable}/${h.f2Max}`, levelLabel: h.levelLabel, helpKey: 'hcl32', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Ítems afirmativos', value: h.yesCount, valLabel: `${h.yesCount}/32 Sí`, color: levelToBarColor(h.level) }, 32, { cutoffs: [{ value: 14, label: 'Corte (14)', color: 'alert' }] }) }); }
    const bsdsE = getPacEntryForScale('bsds');
    if (bsdsE) { const b = bsdsE.sc.bsds, evo = buildScaleEvo('bsds', o => o.sum, 25, '/25', { value: 13, label: 'Corte (13)', color: 'alert' }, o => `${o.sum}/25`); pushCard('bip', b.level, !!evo, { title: 'BSDS — Escala del Espectro Bipolar', subtitle: `Autorreporte · ${bsdsE.dateStr} · ${b.checked}/19 frases + ajuste global (+${b.adjScore})`, levelLabel: b.levelLabel, helpKey: 'bsds', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total BSDS', value: b.sum, valLabel: `${b.sum}/25`, color: levelToBarColor(b.level) }, 25, { cutoffs: [{ value: 13, label: 'Moderado (13)', color: 'warn' }, { value: 20, label: 'Alto (20)', color: 'alert' }] }) }); }

    // 2. Depresión y riesgo
    const cssrsGrp = getInterviewGroup('cssrs');
    if (cssrsGrp) {
      const ev = cssrsGrp.latest, r = cssrsGrp.latestRes, pos = [];
      if (r.q1) pos.push('P1 Deseo de muerte'); if (r.q2) pos.push('P2 Ideación activa'); if (r.q3) pos.push('P3 Método');
      if (r.q4) pos.push('P4 Intención'); if (r.q5) pos.push('P5 Plan');
      if (r.q6v) pos.push(r.q6_3m ? 'P6 Conducta (últimos 3 meses)' : 'P6 Conducta (>3 meses)');
      const evo = buildInterviewEvo('cssrs', cssrsGrp.list, null, '', null);
      pushCard('dep', r.level, !!evo, { title: 'C-SSRS — Escala Columbia de Riesgo Suicida', subtitle: `Heteroadministrada · ${S.formatDateAR(ev.fecha)}`, isConsult: true, levelLabel: r.label, helpKey: 'cssrs', extraBtnHtml: entBtns(ev), evolution: evo, chartHtml: C.htmlCssrsSteps(r.riesgo, pos) });
    }
    const madrsGrp = getInterviewGroup('madrs');
    if (madrsGrp) {
      const ev = madrsGrp.latest, r = madrsGrp.latestRes, evo = buildInterviewEvo('madrs', madrsGrp.list, 60, '/60', { value: 20, label: 'Moderada (20)', color: 'warn' });
      pushCard('dep', r.level, !!evo, { title: 'MADRS — Escala de Depresión Montgomery-Åsberg', subtitle: `Heteroadministrada · ${S.formatDateAR(ev.fecha)}${r.item10 >= 2 ? ` · Ítem 10 (pensamientos suicidas): ${r.item10}/6` : ''}`, isConsult: true, levelLabel: r.label, helpKey: 'madrs', extraBtnHtml: entBtns(ev), evolution: evo,
        chartHtml: C.htmlSingleBar({ label: 'Puntaje total MADRS', value: r.total, valLabel: `${r.total}/60`, color: levelToBarColor(r.level) }, 60, { cutoffs: [{ value: 7, label: 'Leve (7)', color: 'warn' }, { value: 20, label: 'Moderada (20)', color: 'alert' }, { value: 35, label: 'Grave (35)', color: 'alert' }] }) });
    }
    const phqE = getPacEntryForScale('phq9');
    if (phqE) { const phq = phqE.sc.phq9, evo = buildScaleEvo('phq9', o => o.sum, 27, '/27', { value: 10, label: 'Corte (10)', color: 'warn' }, o => `${o.sum}/27`); pushCard('dep', phq.level, !!evo, { title: 'PHQ-9 — Cuestionario de Salud del Paciente (Depresión)', subtitle: `Autorreporte · ${phqE.dateStr}${phq.item9 > 0 ? ` · Ítem 9 = ${phq.item9}/3` : ''}${phq.impacto ? ` · Impacto: ${phq.impacto}` : ''}`, levelLabel: phq.band, helpKey: 'phq9', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total PHQ-9', value: phq.sum, valLabel: `${phq.sum}/27`, color: levelToBarColor(phq.level) }, 27, { cutoffs: [{ value: 5, label: 'Leve (5)', color: 'warn' }, { value: 10, label: 'Moderada (10)', color: 'alert' }, { value: 15, label: 'Moderadamente grave (15)', color: 'alert' }] }) }); }

    // 3. Sueño y cronotipo
    const isiE = getPacEntryForScale('isi');
    if (isiE) { const isi = isiE.sc.isi, evo = buildScaleEvo('isi', o => o.sum, 28, '/28', { value: 15, label: 'Insomnio clínico (15)', color: 'alert' }, o => `${o.sum}/28`); pushCard('sue', isi.level, !!evo, { title: 'ISI — Índice de Gravedad del Insomnio', subtitle: `Autorreporte · ${isiE.dateStr}`, levelLabel: isi.band, helpKey: 'isi', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total ISI', value: isi.sum, valLabel: `${isi.sum}/28`, color: levelToBarColor(isi.level) }, 28, { cutoffs: [{ value: 8, label: 'Subumbral (8)', color: 'warn' }, { value: 15, label: 'Clínico (15)', color: 'alert' }] }) }); }
    const essE = getPacEntryForScale('ess');
    if (essE) { const es = essE.sc.ess, evo = buildScaleEvo('ess', o => o.sum, 24, '/24', { value: 11, label: 'Somnolencia (11)', color: 'warn' }, o => `${o.sum}/24`); pushCard('sue', es.level, !!evo, { title: 'Escala de Somnolencia de Epworth (ESS)', subtitle: `Autorreporte · ${essE.dateStr}`, levelLabel: es.levelLabel, helpKey: 'ess', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total ESS', value: es.sum, valLabel: `${es.sum}/24`, color: levelToBarColor(es.level) }, 24, { cutoffs: [{ value: 11, label: 'Leve (11)', color: 'warn' }, { value: 16, label: 'Grave (16)', color: 'alert' }] }) }); }
    const rmeqE = getPacEntryForScale('rmeq');
    if (rmeqE) { const rm = rmeqE.sc.rmeq, evo = buildScaleEvo('rmeq', o => o.incomplete ? null : o.sum, 25, '/25', null, o => `${o.sum}/25`); pushCard('sue', rm.level, !!evo, { title: 'rMEQ — Cuestionario Reducido de Cronotipo', subtitle: `Autorreporte · ${rmeqE.dateStr}`, levelLabel: rm.levelLabel, helpKey: 'rmeq', evolution: evo, chartHtml: rm.incomplete ? `<p class="small muted" style="margin:6px 0 0;">Se requieren los 5 ítems respondidos para ubicar el cronotipo en el espectro.</p>` : `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgSpectrumBar(rm.sum, 4, 25, RMEQ_ZONES, { valLabel: `${rm.sum}/25` })}</div></div></div>` }); }

    // 4. Ansiedad
    const gadE = getPacEntryForScale('gad7');
    if (gadE) { const gad = gadE.sc.gad7, evo = buildScaleEvo('gad7', o => o.sum, 21, '/21', { value: 10, label: 'Corte (10)', color: 'alert' }, o => `${o.sum}/21`); pushCard('anx', gad.level, !!evo, { title: 'GAD-7 — Escala de Ansiedad Generalizada', subtitle: `Autorreporte · ${gadE.dateStr}`, levelLabel: gad.band, helpKey: 'gad7', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total GAD-7', value: gad.sum, valLabel: `${gad.sum}/21`, color: levelToBarColor(gad.level) }, 21, { cutoffs: [{ value: 5, label: 'Leve (5)', color: 'warn' }, { value: 10, label: 'Moderada (10)', color: 'alert' }, { value: 15, label: 'Grave (15)', color: 'alert' }] }) }); }
    const spinE = getPacEntryForScale('spin');
    if (spinE) { const sp = spinE.sc.spin, evo = buildScaleEvo('spin', o => o.sum, 68, '/68', { value: 19, label: 'Tamizaje (19)', color: 'warn' }, o => `${o.sum}/68`); pushCard('anx', sp.level, !!evo, { title: 'SPIN — Inventario de Ansiedad Social', subtitle: `Autorreporte · ${spinE.dateStr} · Total ${sp.sum}/68`, levelLabel: sp.levelLabel, helpKey: 'spin', evolution: evo, chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgHorizontalBars([{ label: 'Puntaje total SPIN', value: Math.round((sp.sum / 68) * 100), valLabel: `${sp.sum}/68`, color: levelToBarColor(sp.level) }, ...sp.subscales.map(s => ({ label: s.label, value: Math.round((s.sum / s.max) * 100), valLabel: `${s.sum}/${s.max}`, color: 'var(--ch-p1)' }))], 100, { cutoffs: [{ value: 28, label: 'Tamizaje (19/68)', color: 'warn' }] })}</div></div></div>` }); }
    const pdssE = getPacEntryForScale('pdss_sr');
    if (pdssE) { const pd = pdssE.sc.pdss_sr, evo = buildScaleEvo('pdss_sr', o => o.sum, 28, '/28', { value: 6, label: 'Corte (6)', color: 'warn' }, o => `${o.sum}/28`); pushCard('anx', pd.level, !!evo, { title: 'PDSS-SR — Escala de Gravedad de Pánico y Agorafobia', subtitle: `Autorreporte · ${pdssE.dateStr}`, levelLabel: pd.levelLabel, helpKey: 'pdss_sr', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total PDSS-SR', value: pd.sum, valLabel: `${pd.sum}/28`, color: levelToBarColor(pd.level) }, 28, { cutoffs: [{ value: 6, label: 'Corte (6)', color: 'warn' }, { value: 14, label: 'Marcado (14)', color: 'alert' }] }) }); }

    // 5. TOC
    const ybocsGrp = getInterviewGroup('ybocs');
    if (ybocsGrp) { const ev = ybocsGrp.latest, r = ybocsGrp.latestRes, evo = buildInterviewEvo('ybocs', ybocsGrp.list, 40, '/40', { value: 16, label: 'Moderado (16)', color: 'warn' }); pushCard('toc', r.level, !!evo, { title: 'Y-BOCS — Escala de Obsesiones y Compulsiones de Yale-Brown', subtitle: `Heteroadministrada · ${S.formatDateAR(ev.fecha)} · Total ${r.total}/40`, isConsult: true, levelLabel: r.label, helpKey: 'ybocs', extraBtnHtml: entBtns(ev), evolution: evo, chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgHorizontalBars([{ label: 'Obsesiones', value: r.obs, valLabel: `${r.obs}/20`, color: r.obs >= 12 ? 'alert' : (r.obs >= 8 ? 'warn' : 'var(--ch-p0)') }, { label: 'Compulsiones', value: r.comp, valLabel: `${r.comp}/20`, color: r.comp >= 12 ? 'alert' : (r.comp >= 8 ? 'warn' : 'var(--ch-p1)') }], 20, { cutoffs: [{ value: 8, label: 'Moderado (8)', color: 'warn' }, { value: 12, label: 'Grave (12)', color: 'alert' }] })}</div></div></div>` }); }
    const ocirE = getPacEntryForScale('ocir');
    if (ocirE) { const oc = ocirE.sc.ocir, evo = buildScaleEvo('ocir', o => o.sum, 72, '/72', { value: 21, label: 'Corte (21)', color: 'alert' }, o => `${o.sum}/72`); pushCard('toc', oc.level, !!evo, { title: 'OCI-R — Inventario Obsesivo-Compulsivo Revisado', subtitle: `Autorreporte · ${ocirE.dateStr} · Puntaje total ${oc.sum}/72`, levelLabel: oc.levelLabel, helpKey: 'ocir', evolution: evo, chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgHorizontalBars(oc.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/12`, color: s.sum >= 6 ? 'alert' : (s.sum >= 4 ? 'warn' : 'var(--ch-p0)') })), 12, { cutoffs: [{ value: 6, label: 'Elevado (6)', color: 'warn' }] })}</div></div></div>` }); }

    // 6. Trauma y regulación emocional
    const pclE = getPacEntryForScale('pcl5');
    if (pclE) { const pc = pclE.sc.pcl5, evo = buildScaleEvo('pcl5', o => o.sum, 80, '/80', { value: 33, label: 'Corte (33)', color: 'alert' }, o => `${o.sum}/80`); pushCard('tra', pc.level, !!evo, { title: 'PCL-5 — Lista de Verificación de Estrés Postraumático', subtitle: `Autorreporte · ${pclE.dateStr} · Total ${pc.sum}/80`, levelLabel: pc.levelLabel, helpKey: 'pcl5', evolution: evo, chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgHorizontalBars([{ label: 'Puntaje total PCL-5', value: pc.sum, valLabel: `${pc.sum}/80`, color: levelToBarColor(pc.level) }, ...pc.clusters.map(c => ({ label: c.label, value: Math.round((c.sum / c.max) * 80), valLabel: `${c.sum}/${c.max}`, color: c.count >= c.req ? 'var(--ch-p0)' : 'muted' }))], 80, { cutoffs: [{ value: 33, label: 'Corte (33)', color: 'alert' }] })}</div></div></div>` }); }
    const itqE = getPacEntryForScale('itq');
    if (itqE) { const iq = itqE.sc.itq, evo = buildScaleEvo('itq', o => o.totalSym, 48, '/48', null, o => `TEPT ${o.ptsdSym}/24 · DSO ${o.dsoSym}/24`); pushCard('tra', iq.level, !!evo, { title: 'ITQ — Cuestionario Internacional de Trauma (CIE-11)', subtitle: `Autorreporte · ${itqE.dateStr} · Síntomas postraumáticos ${iq.ptsdSym}/24 · Autoorganización ${iq.dsoSym}/24`, levelLabel: iq.levelLabel, helpKey: 'itq', evolution: evo, chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgHorizontalBars(iq.clusters.map(c => ({ label: c.label, value: c.sum, valLabel: `${c.sum}/8${c.met ? ' ✓' : ''}`, color: c.met ? 'alert' : 'muted' })), 8, { cutoffs: [{ value: 2, label: 'Umbral (2)', color: 'warn' }] })}</div></div></div>` }); }
    const dersE = getPacEntryForScale('ders_sf');
    if (dersE) { const dr = dersE.sc.ders_sf, evo = buildScaleEvo('ders_sf', o => o.sum, 90, '/90', { value: 55, label: 'Marcada (55)', color: 'alert' }, o => `${o.sum}/90`); pushCard('tra', dr.level, !!evo, { title: 'DERS-SF — Escala de Dificultades en la Regulación Emocional', subtitle: `Autorreporte · ${dersE.dateStr} · Total ${dr.sum}/90 (media ${S.formatNum(dr.mean, 2)}/5)`, levelLabel: dr.levelLabel, helpKey: 'ders_sf', evolution: evo, chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgHorizontalBars(dr.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/15`, color: s.sum >= 10 ? 'alert' : (s.sum >= 8 ? 'warn' : 'var(--ch-p0)') })), 15, { cutoffs: [{ value: 9, label: 'Elevado (9)', color: 'warn' }] })}</div></div></div>` }); }

    // 7. TEA / CEA
    const r14E = getPacEntryForScale('raads14');
    if (r14E) { const r14 = r14E.sc.raads14, evo = buildScaleEvo('raads14', o => o.sum, 42, '/42', { value: 14, label: 'Corte (14)', color: 'alert' }, o => `${o.sum}/42`); pushCard('tea', r14.level, !!evo, { title: 'RAADS-14 Screen — Tamizaje de Espectro Autista', subtitle: `Autorreporte · ${r14E.dateStr} · ${r14.subscales.map(s => `${s.label} ${s.sum}/${s.max}`).join(' · ')}`, levelLabel: r14.levelLabel, helpKey: 'raads14', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total RAADS-14', value: r14.sum, valLabel: `${r14.sum}/42`, color: levelToBarColor(r14.level) }, 42, { cutoffs: [{ value: 14, label: 'Corte (14)', color: 'alert' }] }) }); }
    const aqE = getPacEntryForScale('aq50');
    if (aqE) { const aq = aqE.sc.aq50, evo = buildScaleEvo('aq50', o => o.sum, 50, '/50', { value: 26, label: 'Corte (26)', color: 'warn' }, o => `${o.sum}/50`); pushCard('tea', aq.level, !!evo, { title: 'AQ-50 — Cociente del Espectro Autista', subtitle: `Autorreporte · ${aqE.dateStr} · Total ${aq.sum}/50`, levelLabel: aq.levelLabel, helpKey: 'aq50', evolution: evo, chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgHorizontalBars(aq.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/10`, color: s.sum >= 6 ? 'alert' : 'var(--ch-p0)' })), 10, { cutoffs: [{ value: 6, label: 'Referencia (6)', color: 'warn' }] })}</div></div></div>` }); }
    const rrE = getPacEntryForScale('raads_r');
    if (rrE) { const rr = rrE.sc.raads_r, evo = buildScaleEvo('raads_r', o => o.sum, 240, '/240', { value: 65, label: 'Umbral (65)', color: 'warn' }, o => `${o.sum}/240`); pushCard('tea', rr.level, !!evo, { title: 'RAADS-R — Escala Ritvo Revisada', subtitle: `Autorreporte · ${rrE.dateStr} · Total ${rr.sum}/240`, levelLabel: rr.levelLabel, helpKey: 'raads_r', evolution: evo, chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgHorizontalBars(rr.subscales.map(s => ({ label: s.label, value: s.pct, valLabel: `${s.sum}/${s.max}`, color: s.sum >= s.cut ? 'alert' : 'var(--ch-p0)' })), 100, { cutoffs: [{ value: 30, label: 'Referencia aproximada 30%', color: 'warn' }] })}</div></div></div>` }); }
    const catqE = getPacEntryForScale('cat_q');
    if (catqE) { const cq = catqE.sc.cat_q, evo = buildScaleEvo('cat_q', o => o.sum, 175, '/175', { value: 100, label: 'Elevado (100)', color: 'warn' }, o => `${o.sum}/175`); pushCard('tea', cq.level, !!evo, { title: 'CAT-Q — Cuestionario de Camuflaje Social', subtitle: `Autorreporte · ${catqE.dateStr} · ${cq.subscales.map(s => `${s.label} ${s.sum}/${s.max}`).join(' · ')}`, levelLabel: cq.levelLabel, helpKey: 'cat_q', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total CAT-Q', value: cq.sum, valLabel: `${cq.sum}/175`, color: levelToBarColor(cq.level) }, 175, { cutoffs: [{ value: 100, label: 'Elevado (100)', color: 'warn' }, { value: 125, label: 'Alto (125)', color: 'alert' }] }) }); }
    const gsqE = getPacEntryForScale('gsq');
    if (gsqE) { const gq = gsqE.sc.gsq, evo = buildScaleEvo('gsq', o => o.sum, 168, '/168', { value: 55, label: 'Elevado (55)', color: 'warn' }, o => `${o.sum}/168`); pushCard('tea', gq.level, !!evo, { title: 'GSQ — Perfil Sensorial de Glasgow', subtitle: `Autorreporte · ${gsqE.dateStr} · Total ${gq.sum}/168 · Hipersensibilidad ${gq.hyperSum}/84 · Hiposensibilidad ${gq.hypoSum}/84`, levelLabel: gq.levelLabel, helpKey: 'gsq', evolution: evo, chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgDivergingButterfly(gq.modalities, 12, { cutoffVal: 7 })}</div></div></div>` }); }

    // 8. TDAH y Desconexión Cognitiva
    let totalInfInTdah = 0;
    const divaGrp = getInterviewGroup('diva5');
    if (divaGrp) {
      const ev = divaGrp.latest, r = divaGrp.latestRes, evo = buildInterviewEvo('diva5', divaGrp.list, null, '', null);
      pushCard('tdah', r.level, !!evo, {
        title: 'DIVA-5 — Entrevista Diagnóstica de TDAH en Adultos', subtitle: `Heteroadministrada · ${S.formatDateAR(ev.fecha)}${r.gravedad ? ` · Gravedad: ${r.gravedad}` : ''}${r.remision_parcial ? ' (en remisión parcial)' : ''}`,
        isConsult: true, levelLabel: r.diagnostico_label, helpKey: 'diva5', extraBtnHtml: entBtns(ev), evolution: evo,
        chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgGroupedHorizontalBars(
          [{ label: 'Inatención' }, { label: 'Hiperactividad-Impulsividad' }],
          [{ idx: 0, label: 'Adultez (últimos 6 meses)', values: [r.adulto_a, r.adulto_hi], valLabels: [`${r.adulto_a}/9`, `${r.adulto_hi}/9`] }, { idx: 1, label: 'Infancia (5 a 12 años)', values: [r.infancia_a, r.infancia_hi], valLabels: [`${r.infancia_a}/9`, `${r.infancia_hi}/9`] }], 9,
          { showLegend: true, cutoffs: [{ value: 3, label: 'Criterio B infancia (3)', color: 'warn' }, { value: 5, label: 'Umbral adulto (5)', color: 'alert' }, { value: 6, label: 'Umbral infantil (6)', color: 'muted' }] }
        )}</div></div></div>`
      });
    }
    const asrsE = getPacEntryForScale('asrs_v11');
    if (asrsE) { const a = asrsE.sc.asrs_v11, evo = buildScaleEvo('asrs_v11', o => o.partAShaded, 6, '/6', { value: 4, label: 'Corte Parte A (4)', color: 'alert' }, o => `Parte A ${o.partAShaded}/6 · Total ${o.total.sum}/72`); pushCard('tdah', a.level, !!evo, { title: 'ASRS v1.1 — Escala de Autorreporte TDAH', subtitle: `Autorreporte · ${asrsE.dateStr} · Total ${a.total.sum}/72 (Parte B ${a.partB.sum}/48)`, levelLabel: a.levelLabel, helpKey: 'asrs_v11', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Parte A (ítems en zona sombreada)', value: a.partAShaded, valLabel: `${a.partAShaded}/6`, color: levelToBarColor(a.level) }, 6, { cutoffs: [{ value: 4, label: 'Corte positivo (4)', color: 'alert' }] }) }); }
    const wursE = getPacEntryForScale('wurs25');
    if (wursE) { const w = wursE.sc.wurs25, evo = buildScaleEvo('wurs25', o => o.sum, 100, '/100', { value: 46, label: 'Corte estricto (46)', color: 'alert' }, o => `${o.sum}/100`); pushCard('tdah', w.level, !!evo, { title: 'WURS-25 — Escala Retrospectiva de Wender Utah (Infancia)', subtitle: `Autorreporte · ${wursE.dateStr}`, levelLabel: w.levelLabel, helpKey: 'wurs25', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total WURS-25', value: w.sum, valLabel: `${w.sum}/100`, color: levelToBarColor(w.level) }, 100, { cutoffs: [{ value: 36, label: 'Sensible (36)', color: 'warn' }, { value: 46, label: 'Estricto (46)', color: 'alert' }] }) }); }

    const biPac = getPacEntryForScale('baars_infancia'), biInf = getInfForScale('baars_infancia', biPac ? biPac.dateIso : '');
    if (biPac || biInf.length) {
      totalInfInTdah = Math.max(totalInfInTdah, biInf.length);
      const rows = [], parts = [];
      if (biPac) { const o = biPac.sc.baars_infancia; rows.push({ idx: 0, name: 'Paciente', isNew: biPac.isNew, date: biPac.dateStr, vals: { inat: `${o.inat.count3}/9`, hi: `${o.hi.count3}/9` }, level: o.level, levelLabel: o.levelLabel }); parts.push({ idx: 0, label: 'Paciente', values: [o.inat.count3, o.hi.count3], valLabels: [`${o.inat.count3}/9`, `${o.hi.count3}/9`] }); }
      biInf.forEach(x => { const b = x.sc.baars_infancia_allegado; rows.push({ idx: x.idx, name: x.label, isNew: x.isNew, date: x.dateStr, vals: { inat: `${b.inat.count3}/9`, hi: `${b.hi.count3}/9` }, level: b.level, levelLabel: b.levelLabel }); parts.push({ idx: x.idx, label: x.label, values: [b.inat.count3, b.hi.count3], valLabels: [`${b.inat.count3}/9`, `${b.hi.count3}/9`] }); });
      const chartHtml = renderInteractiveChartBox('baars_inf_' + p.paciente_id, parts, en => C.svgGroupedHorizontalBars([{ label: 'Inatención (infancia)' }, { label: 'Hiperactividad-Impulsividad (infancia)' }], parts.filter((_, i) => en[i]), 9, { showLegend: true, warnCut: 3, alertCut: 6, cutoffs: [{ value: 3, label: 'Criterio B (3)', color: 'warn' }, { value: 6, label: 'Umbral infantil (6)', color: 'alert' }] }));
      pushCard('tdah', worstLevel(rows.map(r => r.level)), false, { title: 'BAARS-IV Infancia (5 a 12 años)', subtitle: `${biPac ? 'Autorreporte' : 'Solo allegado(s)'}${biInf.length ? ` + ${biInf.length} allegado(s)` : ''}`, levelLabel: rows[0].levelLabel, helpKey: 'baars_infancia', bodyHtml: renderMultiTable(rows, [{ key: 'inat', label: 'Inatención' }, { key: 'hi', label: 'Hiperactividad-Impulsividad' }]), chartHtml });
    }
    const baPac = getPacEntryForScale('baars_actual'), baInf = getInfForScale('baars_actual', baPac ? baPac.dateIso : '');
    if (baPac || baInf.length) {
      totalInfInTdah = Math.max(totalInfInTdah, baInf.length);
      const rows = [], parts = [];
      if (baPac) { const o = baPac.sc.baars_actual; rows.push({ idx: 0, name: 'Paciente', isNew: baPac.isNew, date: baPac.dateStr, vals: { inat: `${o.inat.count3}/9`, hi: `${o.hi.count3}/9`, sct: `${o.sct.count3}/9` }, level: o.level, levelLabel: o.levelLabel }); parts.push({ idx: 0, label: 'Paciente', values: [o.inat.count3, o.hi.count3, o.sct.count3], valLabels: [`${o.inat.count3}/9`, `${o.hi.count3}/9`, `${o.sct.count3}/9`] }); }
      baInf.forEach(x => { const b = x.sc.baars_actual_allegado; rows.push({ idx: x.idx, name: x.label, isNew: x.isNew, date: x.dateStr, vals: { inat: `${b.inat.count3}/9`, hi: `${b.hi.count3}/9`, sct: `${b.sct.count3}/9` }, level: b.level, levelLabel: b.levelLabel }); parts.push({ idx: x.idx, label: x.label, values: [b.inat.count3, b.hi.count3, b.sct.count3], valLabels: [`${b.inat.count3}/9`, `${b.hi.count3}/9`, `${b.sct.count3}/9`] }); });
      const chartHtml = renderInteractiveChartBox('baars_act_' + p.paciente_id, parts, en => C.svgGroupedHorizontalBars([{ label: 'Inatención actual' }, { label: 'Hiperactividad-Impulsividad actual' }, { label: 'Desconexión Cognitiva (SCT)' }], parts.filter((_, i) => en[i]), 9, { showLegend: true, warnCut: 5, alertCut: 5, cutoffs: [{ value: 5, label: 'Corte adulto (5)', color: 'alert' }] }));
      const baEntries = pacAsc.filter(x => !!x.sc.baars_actual);
      let baEvo = null;
      if (baEntries.length >= 2) {
        const f0 = baEntries[0].sc.baars_actual, fl = baEntries[baEntries.length - 1].sc.baars_actual;
        baEvo = {
          count: baEntries.length, summary: `${baEntries.length} fechas · Inatención ${f0.inat.count3}/9 → ${fl.inat.count3}/9`,
          svg: C.svgMultiLineChart([
            { idx: 0, label: 'Inatención', points: baEntries.map(x => ({ label: x.dateStr, value: x.sc.baars_actual.inat.count3 })) },
            { idx: 1, label: 'Hiperactividad-Impulsividad', points: baEntries.map(x => ({ label: x.dateStr, value: x.sc.baars_actual.hi.count3 })) },
            { idx: 2, label: 'Desconexión Cognitiva (SCT)', points: baEntries.map(x => ({ label: x.dateStr, value: x.sc.baars_actual.sct.count3 })) }
          ], 9, '/9', { value: 5, label: 'Corte adulto (5)', color: 'alert' }),
          history: baEntries.slice().reverse().map(x => ({ pacToken: x.token, dateStr: x.dateStr, scoreText: `Inatención ${x.sc.baars_actual.inat.count3}/9 · Hiperactividad-Impulsividad ${x.sc.baars_actual.hi.count3}/9 · SCT ${x.sc.baars_actual.sct.count3}/9`, level: x.sc.baars_actual.level, levelLabel: x.sc.baars_actual.levelLabel }))
        };
      }
      pushCard('tdah', worstLevel(rows.map(r => r.level)), !!baEvo, { title: 'BAARS-IV Actual + Desconexión Cognitiva (SCT)', subtitle: `${baPac ? 'Autorreporte' : 'Solo allegado(s)'}${baInf.length ? ` + ${baInf.length} allegado(s)` : ''}`, levelLabel: rows[0].levelLabel, helpKey: 'baars_actual', evolution: baEvo, bodyHtml: renderMultiTable(rows, [{ key: 'inat', label: 'Inatención' }, { key: 'hi', label: 'Hiperactividad-Impulsividad' }, { key: 'sct', label: 'SCT' }]), chartHtml });
    }
    const aciE = getPacEntryForScale('aci_cds');
    if (aciE) { const aci = aciE.sc.aci_cds, evo = buildScaleEvo('aci_cds', o => o.core10.sum, 30, '/30', { value: 15, label: 'Moderado (15)', color: 'warn' }, o => `Núcleo ${o.core10.sum}/30 · Total ${o.total.sum}/48`); pushCard('tdah', aci.level, !!evo, { title: 'ACI — Inventario de Concentración Adulta (CDS)', subtitle: `Autorreporte · ${aciE.dateStr} · Total 16 ítems: ${aci.total.sum}/48`, levelLabel: aci.levelLabel, helpKey: 'aci_cds', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Núcleo de Desconexión Cognitiva (10 ítems)', value: aci.core10.sum, valLabel: `${aci.core10.sum}/30`, color: levelToBarColor(aci.level) }, 30, { cutoffs: [{ value: 15, label: 'Moderado (15)', color: 'warn' }, { value: 20, label: 'Elevado (20)', color: 'alert' }] }) }); }

    const bdPac = getPacEntryForScale('bdefs_lf'), bdInf = getInfForScale('bdefs_lf', bdPac ? bdPac.dateIso : '');
    if (bdPac || bdInf.length) {
      totalInfInTdah = Math.max(totalInfInTdah, bdInf.length);
      const primary = (bdPac && bdPac.sc.bdefs_lf) || bdInf[0].sc.bdefs_lf_allegado, rows = [], parts = [];
      if (bdPac) { const o = bdPac.sc.bdefs_lf; rows.push({ idx: 0, name: 'Paciente', isNew: bdPac.isNew, date: bdPac.dateStr, vals: { tot: `${o.total.sum}/356`, mean: S.formatNum(o.total.mean, 2) }, level: o.level, levelLabel: o.levelLabel }); parts.push({ idx: 0, label: 'Paciente', values: o.dimensions.map(d => Number((d.mean || 0).toFixed(2))), valLabels: o.dimensions.map(d => S.formatNum(d.mean, 2)) }); }
      bdInf.forEach(x => { const b = x.sc.bdefs_lf_allegado; rows.push({ idx: x.idx, name: x.label, isNew: x.isNew, date: x.dateStr, vals: { tot: `${b.total.sum}/356`, mean: S.formatNum(b.total.mean, 2) }, level: b.level, levelLabel: b.levelLabel }); parts.push({ idx: x.idx, label: x.label, values: b.dimensions.map(d => Number((d.mean || 0).toFixed(2))), valLabels: b.dimensions.map(d => S.formatNum(d.mean, 2)) }); });
      const chartHtml = renderInteractiveChartBox('bdefs_' + p.paciente_id, parts, en => C.svgGroupedHorizontalBars(primary.dimensions.map(d => ({ label: d.label })), parts.filter((_, i) => en[i]), 4, { showLegend: true, warnCut: 2.0, alertCut: 2.5, cutoffs: [{ value: 2.0, label: 'Moderado (2,0)', color: 'warn' }, { value: 2.5, label: 'Marcado (2,5)', color: 'alert' }] }));
      const evo = buildScaleEvo('bdefs_lf', o => o.total.sum, 356, '', { value: 222, label: 'Referencia (222)', color: 'warn' }, o => `${o.total.sum}/356 (media ${S.formatNum(o.total.mean, 2)})`);
      pushCard('tdah', worstLevel(rows.map(r => r.level)), !!evo, { title: 'BDEFS-LF — Escala de Déficits en Funciones Ejecutivas', subtitle: `${bdPac ? 'Autorreporte' : 'Solo allegado(s)'}${bdInf.length ? ` + ${bdInf.length} allegado(s)` : ''} · Media por dimensión (escala 1 a 4)`, levelLabel: rows[0].levelLabel, helpKey: 'bdefs_lf', evolution: evo, bodyHtml: renderMultiTable(rows, [{ key: 'tot', label: 'Puntaje total' }, { key: 'mean', label: 'Media global' }]), chartHtml });
    }
    const bfPac = getPacEntryForScale('bfis_lf'), bfInf = getInfForScale('bfis_lf', bfPac ? bfPac.dateIso : '');
    if (bfPac || bfInf.length) {
      totalInfInTdah = Math.max(totalInfInTdah, bfInf.length);
      const primary = (bfPac && bfPac.sc.bfis_lf) || bfInf[0].sc.bfis_lf_allegado, rows = [], parts = [];
      if (bfPac) { const o = bfPac.sc.bfis_lf; rows.push({ idx: 0, name: 'Paciente', isNew: bfPac.isNew, date: bfPac.dateStr, vals: { mean: `${S.formatNum(o.mean, 2)}/9`, rel: `${o.relCount} áreas` }, level: o.level, levelLabel: o.levelLabel }); parts.push({ idx: 0, label: 'Paciente', values: o.domains.map(d => d.value), isNo: o.domains.map(d => d.isNo) }); }
      bfInf.forEach(x => { const b = x.sc.bfis_lf_allegado; rows.push({ idx: x.idx, name: x.label, isNew: x.isNew, date: x.dateStr, vals: { mean: `${S.formatNum(b.mean, 2)}/9`, rel: `${b.relCount} áreas` }, level: b.level, levelLabel: b.levelLabel }); parts.push({ idx: x.idx, label: x.label, values: b.domains.map(d => d.value), isNo: b.domains.map(d => d.isNo) }); });
      const chartHtml = renderInteractiveChartBox('bfis_' + p.paciente_id, parts, en => C.svgGroupedHorizontalBars(primary.domains.map(d => ({ label: d.name })), parts.filter((_, i) => en[i]), 9, { showLegend: true, warnCut: 5, alertCut: 7, cutoffs: [{ value: 5, label: 'Moderado (5)', color: 'warn' }, { value: 7, label: 'Grave (7)', color: 'alert' }] }));
      const evo = buildScaleEvo('bfis_lf', o => o.mean !== null ? Number(o.mean.toFixed(2)) : null, 9, '/9', { value: 5, label: 'Moderado (5)', color: 'warn' }, o => `Media ${S.formatNum(o.mean, 2)}/9 (${o.relCount} áreas ≥5)`);
      pushCard('tdah', worstLevel(rows.map(r => r.level)), !!evo, { title: 'BFIS-LF — Escala de Deterioro Funcional de Barkley', subtitle: `${bfPac ? 'Autorreporte' : 'Solo allegado(s)'}${bfInf.length ? ` + ${bfInf.length} allegado(s)` : ''}`, levelLabel: rows[0].levelLabel, helpKey: 'bfis_lf', evolution: evo, bodyHtml: renderMultiTable(rows, [{ key: 'mean', label: 'Deterioro medio' }, { key: 'rel', label: 'Áreas ≥5' }]), chartHtml });
    }

    // 9. Diferenciales
    const audE = getPacEntryForScale('audit');
    if (audE) { const au = audE.sc.audit, evo = buildScaleEvo('audit', o => o.sum, 40, '/40', { value: 8, label: 'Riesgo (8)', color: 'warn' }, o => `${o.sum}/40 (AUDIT-C ${o.auditC}/12)`); pushCard('tam', au.level, !!evo, { title: 'AUDIT — Identificación de Consumo de Alcohol', subtitle: `Autorreporte · ${audE.dateStr} · AUDIT-C (consumo): ${au.auditC}/12`, levelLabel: au.levelLabel, helpKey: 'audit', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total AUDIT', value: au.sum, valLabel: `${au.sum}/40`, color: levelToBarColor(au.level) }, 40, { cutoffs: [{ value: 8, label: 'Riesgo (8)', color: 'warn' }, { value: 16, label: 'Perjudicial (16)', color: 'alert' }] }) }); }
    const dastE = getPacEntryForScale('dast10');
    if (dastE) { const da = dastE.sc.dast10, evo = buildScaleEvo('dast10', o => o.sum, 10, '/10', { value: 3, label: 'Moderado (3)', color: 'warn' }, o => `${o.sum}/10`); pushCard('tam', da.level, !!evo, { title: 'DAST-10 — Tamizaje de Consumo de Sustancias', subtitle: `Autorreporte · ${dastE.dateStr}`, levelLabel: da.levelLabel, helpKey: 'dast10', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total DAST-10', value: da.sum, valLabel: `${da.sum}/10`, color: levelToBarColor(da.level) }, 10, { cutoffs: [{ value: 3, label: 'Moderado (3)', color: 'warn' }, { value: 6, label: 'Sustancial (6)', color: 'alert' }] }) }); }
    const msiE = getPacEntryForScale('msi_bpd');
    if (msiE) { const ms = msiE.sc.msi_bpd, evo = buildScaleEvo('msi_bpd', o => o.yesCount, 10, '/10', { value: 7, label: 'Corte (7)', color: 'alert' }, o => `${o.yesCount}/10 Sí`); pushCard('tam', ms.level, !!evo, { title: 'MSI-BPD — Tamizaje de Trastorno Límite de la Personalidad', subtitle: `Autorreporte · ${msiE.dateStr}${ms.alertSafety ? ' · Ítem 2 positivo (autolesiones / intento)' : ''}`, levelLabel: ms.levelLabel, helpKey: 'msi_bpd', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Ítems afirmativos', value: ms.yesCount, valLabel: `${ms.yesCount}/10 Sí`, color: levelToBarColor(ms.level) }, 10, { cutoffs: [{ value: 7, label: 'Corte (7)', color: 'alert' }] }) }); }
    const besE = getPacEntryForScale('bes');
    if (besE) { const bs = besE.sc.bes, evo = buildScaleEvo('bes', o => o.sum, 46, '/46', { value: 18, label: 'Moderado (18)', color: 'warn' }, o => `${o.sum}/46`); pushCard('tam', bs.level, !!evo, { title: 'BES — Escala de Atracones Alimentarios', subtitle: `Autorreporte · ${besE.dateStr}`, levelLabel: bs.levelLabel, helpKey: 'bes', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total BES', value: bs.sum, valLabel: `${bs.sum}/46`, color: levelToBarColor(bs.level) }, 46, { cutoffs: [{ value: 18, label: 'Moderado (18)', color: 'warn' }, { value: 27, label: 'Grave (27)', color: 'alert' }] }) }); }

    // 10. Seguimiento
    const whoE = getPacEntryForScale('who5');
    if (whoE) { const w5 = whoE.sc.who5, evo = buildScaleEvo('who5', o => o.pct, 100, '%', { value: 50, label: 'Umbral (50%)', color: 'warn' }, o => `${o.pct}%`); pushCard('seg', w5.level, !!evo, { title: 'WHO-5 — Índice de Bienestar de la OMS', subtitle: `Autorreporte · ${whoE.dateStr} · Mayor puntaje indica mayor bienestar`, levelLabel: w5.levelLabel, helpKey: 'who5', evolution: evo, chartHtml: w5.incomplete ? `<p class="small muted" style="margin:6px 0 0;">Escala incompleta (${w5.answered}/5 ítems respondidos).</p>` : C.htmlSingleBar({ label: 'Índice de bienestar (0–100%)', value: w5.pct, valLabel: `${w5.pct}%`, color: w5.pct <= 28 ? 'alert' : (w5.pct <= 50 ? 'warn' : 'ok') }, 100, { cutoffs: [{ value: 28, label: 'Muy bajo (28%)', color: 'alert' }, { value: 50, label: 'Reducido (50%)', color: 'warn' }] }) }); }
    const fibE = getPacEntryForScale('fibser');
    if (fibE) { const fb = fibE.sc.fibser, evo = buildScaleEvo('fibser', o => o.burden, 6, '/6', { value: 3, label: 'Revisar (3)', color: 'warn' }, o => `Interferencia ${o.burden}/6`); pushCard('seg', fb.level, !!evo, { title: 'FIBSER — Frecuencia, Intensidad e Interferencia de Efectos Adversos', subtitle: `Autorreporte · ${fibE.dateStr}`, levelLabel: fb.levelLabel, helpKey: 'fibser', evolution: evo, chartHtml: `<div class="src-chart-slot"><div class="chart-scroll-x"><div class="chart-scroll-inner">${C.svgHorizontalBars([{ label: 'Frecuencia', value: fb.freq, valLabel: `${fb.freq}/6`, color: fb.freq >= 4 ? 'warn' : 'var(--ch-p0)' }, { label: 'Intensidad', value: fb.inten, valLabel: `${fb.inten}/6`, color: fb.inten >= 4 ? 'warn' : 'var(--ch-p1)' }, { label: 'Interferencia cotidiana', value: fb.burden, valLabel: `${fb.burden}/6`, color: fb.burden >= 5 ? 'alert' : (fb.burden >= 3 ? 'warn' : 'var(--ch-p0)') }], 6, { cutoffs: [{ value: 3, label: 'Revisar (3)', color: 'warn' }, { value: 5, label: 'Ajustar (5)', color: 'alert' }] })}</div></div></div>` }); }
    const salE = getPacEntryForScale('salsex');
    if (salE) { const sl = salE.sc.salsex, evo = buildScaleEvo('salsex', o => o.sum, 15, '/15', { value: 6, label: 'Moderada (6)', color: 'warn' }, o => `${o.sum}/15`); pushCard('seg', sl.level, !!evo, { title: 'PRSexDQ-SALSEX — Disfunción Sexual Asociada a Psicofármacos', subtitle: `Autorreporte · ${salE.dateStr}${sl.adherenceRisk ? ' · Riesgo de impacto en adherencia' : ''}`, levelLabel: sl.levelLabel, helpKey: 'salsex', evolution: evo, chartHtml: C.htmlSingleBar({ label: 'Puntaje total SALSEX', value: sl.sum, valLabel: `${sl.sum}/15`, color: levelToBarColor(sl.level) }, 15, { cutoffs: [{ value: 6, label: 'Moderada (6)', color: 'warn' }, { value: 11, label: 'Grave (11)', color: 'alert' }] }) }); }

    const countAllEvolutions = () => {
      let n = 0;
      const pacC = {};
      pacAsc.forEach(x => Object.keys(x.sc).forEach(sid => { if (!sid.endsWith('_allegado') && x.sc[sid] && !x.sc[sid].incomplete) pacC[sid] = (pacC[sid] || 0) + 1; }));
      Object.values(pacC).forEach(c => { if (c >= 2) n++; });
      const entC = {};
      (ents || []).forEach(e => { entC[e.instrumento_id] = (entC[e.instrumento_id] || 0) + 1; });
      Object.values(entC).forEach(c => { if (c >= 2) n++; });
      if ((cgis || []).filter(c => c.cgi_s).length >= 2) n++;
      return n;
    };
    const totalEvoCount = countAllEvolutions();
    const sections = ['bip', 'dep', 'sue', 'anx', 'toc', 'tra', 'tea', 'tdah', 'tam', 'seg'].map(k => {
      const b = domainBuckets[k], evoCount = b.cards.filter(c => c.hasEvo).length;
      return { ...b, level: worstLevel(b.cards.map(c => c.level)), evoCount, meta: `${b.cards.length} instrumento(s)${k === 'tdah' && totalInfInTdah ? ` · ${totalInfInTdah} allegado(s)` : ''}` };
    }).filter(s => s.cards.length > 0);
    const cgiHtml = renderCgiAccordion(p, cgis, onlyEvo);
    const hasOutOfWindowInf = !!(selPac && allInfList.some(x => { const d = S.daysDiffIso(String(selPac.fecha_envio || '').slice(0, 10), x.dateIso); return d !== null && d > windowDays; }));

    const controlsHtml = `
      <div class="res-controls-bar">
        ${pacSubs.length ? `
          <div class="res-ctrl-group">
            <label class="small muted" for="sel-sub-view" style="font-weight:700;">Corte:</label>
            <select id="sel-sub-view" class="select" style="width:auto;min-width:210px;">
              <option value="" ${!isSpecificDate ? 'selected' : ''}>Último resultado de cada escala</option>
              ${pacSubs.map(s => `<option value="${esc(s.token)}" ${isSpecificDate && state.selectedPacSubToken === s.token ? 'selected' : ''}>Corte del ${S.formatDateAR(s.fecha_envio)} (${Object.keys(s.respuestas || {}).length} escalas)${!String(s.revisado_en || '').trim() ? ' · Nueva' : ''}</option>`).join('')}
            </select>
          </div>` : ''}
        ${totalEvoCount > 0 ? `
          <div class="evo-filter-pills" role="group" aria-label="Filtro de evolución">
            <button type="button" class="evo-filter-btn ${!onlyEvo ? 'active' : ''}" data-evo-filter="all">Todas</button>
            <button type="button" class="evo-filter-btn ${onlyEvo ? 'active' : ''}" data-evo-filter="evo">Con evolución (${totalEvoCount})</button>
          </div>` : ''}
        ${hasOutOfWindowInf ? `<label class="checkbox-pill" style="font-size:0.79rem;"><input type="checkbox" id="chk-include-all-dates" ${state.includeAllDates ? 'checked' : ''}><span>Incluir allegados fuera de ventana (${windowDays} días)</span></label>` : ''}
      </div>`;

    const domainChipsHtml = sections.length > 1 ? `
      <div class="domain-quick-bar">
        ${sections.map(s => `<button type="button" class="domain-quick-chip level-${s.level}" data-jump-domain="${esc(s.id)}">
          <span class="dq-dot"></span><span>${esc(s.short)}</span>${s.evoCount > 0 ? '<span class="dq-evo-tag">↗</span>' : ''}
        </button>`).join('')}
      </div>` : '';

    return `${alertsHtml}${controlsHtml}${domainChipsHtml}${sections.map(s => renderDomainAccordion(s, onlyEvo)).join('')}${cgiHtml}${!sections.length && !cgiHtml ? '<div class="card"><p class="small muted" style="margin:0;">No hay instrumentos con múltiples fechas para mostrar evolución en este filtro.</p></div>' : ''}`;
  }

  function bindEvents(callbacks) {
    const cb = callbacks || {};
    document.querySelectorAll('[data-jump-domain]').forEach(btn => btn.addEventListener('click', () => {
      const acc = document.querySelector(`[data-domain-acc="${btn.getAttribute('data-jump-domain')}"]`);
      if (acc) { acc.open = true; acc.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }));
    document.querySelectorAll('[data-evo-filter]').forEach(btn => btn.addEventListener('click', () => {
      if (cb.onToggleEvolution) cb.onToggleEvolution(btn.getAttribute('data-evo-filter') === 'evo');
    }));
    document.querySelectorAll('[data-card-mode-btn]').forEach(btn => btn.addEventListener('click', () => {
      const cid = btn.getAttribute('data-card-mode-btn'), mode = btn.getAttribute('data-card-mode');
      document.querySelectorAll(`[data-card-mode-btn="${cid}"]`).forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll(`[data-card-pane="${cid}"]`).forEach(p => p.classList.toggle('hidden', p.getAttribute('data-pane-kind') !== mode));
    }));
    document.querySelectorAll('[data-jump-pac-date]').forEach(btn => btn.addEventListener('click', () => {
      if (cb.onSelectPacDate) cb.onSelectPacDate(btn.getAttribute('data-jump-pac-date'));
    }));
    document.querySelectorAll('.chart-toggle-chip').forEach(btn => btn.addEventListener('click', () => {
      const cid = btn.getAttribute('data-chart-id'), pIdx = Number(btn.getAttribute('data-p-idx')), entry = chartStateMap[cid];
      if (!entry) return;
      entry.enabled[pIdx] = !entry.enabled[pIdx];
      btn.classList.toggle('is-on', entry.enabled[pIdx]);
      const slot = document.getElementById('chart-slot-' + cid);
      if (slot) slot.innerHTML = entry.renderFn(entry.enabled);
    }));
  }

  return { render, bindEvents, LEVEL_NAMES, LEVEL_RANK };
})();
