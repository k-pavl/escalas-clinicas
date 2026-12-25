/**
 * Escalas Clínicas — Motor Unificado de Informes A4 y Texto para HC (v1.9.2)
 */
window.AppReports = (function () {
  'use strict';

  const esc = s => window.AppRegistry.esc(s);
  const SCALE_META = window.AppRegistry.SCALES_META;
  const META_MAP = window.AppRegistry.SCALES_BY_ID;

  const RMEQ_ZONES = [
    { from: 4, to: 7.5,  label: 'Definitivamente vespertino', fill: 'rgba(194, 65, 12, 0.28)' },
    { from: 7.5, to: 11.5, label: 'Moderadamente vespertino', fill: 'rgba(217, 119, 6, 0.24)' },
    { from: 11.5, to: 17.5, label: 'Tipo intermedio',         fill: 'rgba(30, 58, 95, 0.16)' },
    { from: 17.5, to: 21.5, label: 'Moderadamente matutino',  fill: 'rgba(13, 148, 136, 0.22)' },
    { from: 21.5, to: 25,   label: 'Definitivamente matutino',fill: 'rgba(15, 118, 110, 0.30)' }
  ];

  const MULTIDIMENSIONAL_IDS = new Set([
    'diva5', 'bipolarity_index', 'fast', 'ybocs',
    'baars_infancia', 'baars_actual', 'bdefs_lf', 'bfis_lf',
    'hcl32', 'spin', 'ocir', 'pcl5', 'itq', 'ders_sf',
    'raads14', 'aq50', 'raads_r', 'cat_q', 'gsq', 'fibser'
  ]);

  const SCALE_CUTOFF_SHORT = {
    bipolarity_index: 'punto de corte ≥50/100', ymrs: 'hipomanía ≥13 · manía ≥20/60', fast: 'leve ≥12 · moderado ≥21 · grave >40/72',
    mdq: '≥7 Sí + concurrencia + impacto moderado/serio', hcl32: 'punto de corte ≥14/32 Sí', bsds: 'moderado ≥13 · alto ≥20/25',
    cssrs: 'niveles categóricos de ideación y conducta', madrs: 'leve ≥7 · moderada ≥20 · grave ≥35/60', phq9: 'leve ≥5 · moderada ≥10 · grave ≥20/27',
    isi: 'subumbral ≥8 · insomnio clínico ≥15/28', ess: 'somnolencia diurna ≥11/24', rmeq: '4–11 vespertino · 12–17 intermedio · 18–25 matutino',
    gad7: 'leve ≥5 · moderada ≥10 · grave ≥15/21', spin: 'tamizaje ≥19/68', pdss_sr: 'corte clínico ≥6/28',
    ybocs: 'leve ≥8 · moderado ≥16 · grave ≥24/40', ocir: 'punto de corte ≥21/72', pcl5: 'punto de corte ≥33/80',
    itq: 'umbrales por cluster de síntomas y deterioro', ders_sf: 'moderada ≥45 · marcada ≥55/90',
    raads14: 'punto de corte ≥14/42', aq50: 'tamizaje ≥26 · umbral elevado ≥32/50', raads_r: 'umbral clínico ≥65/240',
    cat_q: 'elevado ≥100 · alto ≥125/175', gsq: 'elevado ≥55/168',
    diva5: 'umbral adulto ≥5/9 · infancia ≥3 criterios', asrs_v11: 'Parte A ≥4/6 ítems en zona sombreada', wurs25: 'sensible ≥36 · estricto ≥46/100',
    baars_infancia: 'criterio B ≥3/9 · umbral infantil ≥6/9', baars_actual: 'corte adulto ≥5/9', aci_cds: 'moderado ≥15 · elevado ≥20/30',
    bdefs_lf: 'media moderada ≥2,0 · marcada ≥2,5/4', bfis_lf: 'deterioro moderado ≥5 · grave ≥7/9',
    audit: 'riesgo ≥8 · perjudicial ≥16/40', dast10: 'moderado ≥3 · sustancial ≥6/10', msi_bpd: 'punto de corte ≥7/10 Sí', bes: 'moderado ≥18 · grave ≥27/46',
    who5: 'conservado >50% · reducido ≤50% · muy bajo ≤28%', fibser: 'interferencia revisar ≥3 · ajustar ≥5/6', salsex: 'moderada ≥6 · grave ≥11/15'
  };

  function getScaleShortScore(sid, scObj) {
    const S = window.AppScoring;
    if (!scObj) return '—';
    switch (sid) {
      case 'asrs_v11':       return `Parte A ${scObj.partAShaded}/6 (Total ${scObj.total.sum}/72)`;
      case 'wurs25':         return `${scObj.sum}/100`;
      case 'baars_infancia': return `Inatención ${scObj.inat.count3}/9 · Hiperactividad-Impulsividad ${scObj.hi.count3}/9`;
      case 'baars_actual':   return `Inatención ${scObj.inat.count3}/9 · Hiperactividad-Impulsividad ${scObj.hi.count3}/9 · Desconexión Cognitiva ${scObj.sct.count3}/9`;
      case 'aci_cds':        return `${scObj.core10.sum}/30 (Total ${scObj.total.sum}/48)`;
      case 'bdefs_lf':       return `${scObj.total.sum}/356 (media ${S.formatNum(scObj.total.mean, 2)}/4)`;
      case 'bfis_lf':        return `Media ${S.formatNum(scObj.mean, 2)}/9 (${scObj.relCount} áreas ≥5)`;
      case 'raads14':        return `${scObj.sum}/42`;
      case 'aq50':           return `${scObj.sum}/50`;
      case 'raads_r':        return `${scObj.sum}/240`;
      case 'cat_q':          return `${scObj.sum}/175`;
      case 'gsq':            return `${scObj.sum}/168 (Hipersensibilidad ${scObj.hyperSum}/84 · Hiposensibilidad ${scObj.hypoSum}/84)`;
      case 'mdq':            return `${scObj.yesCount}/13 Sí`;
      case 'hcl32':          return `${scObj.yesCount}/32 Sí`;
      case 'bsds':           return `${scObj.sum}/25${scObj.item6Flag ? ' · frase 6 marcada (ideación/desesperanza)' : ''}`;
      case 'phq9':           return `${scObj.sum}/27${scObj.item9 > 0 ? ` · ítem 9 = ${scObj.item9}/3` : ''}`;
      case 'gad7':           return `${scObj.sum}/21`;
      case 'spin':           return `${scObj.sum}/68`;
      case 'pdss_sr':        return `${scObj.sum}/28`;
      case 'ocir':           return `${scObj.sum}/72`;
      case 'isi':            return `${scObj.sum}/28`;
      case 'rmeq':           return scObj.incomplete ? `Incompleto (${scObj.answered}/5 ítems)` : `${scObj.sum}/25`;
      case 'ess':            return `${scObj.sum}/24`;
      case 'pcl5':           return `${scObj.sum}/80`;
      case 'itq':            return `Síntomas postraumáticos ${scObj.ptsdSym}/24 · Autoorganización ${scObj.dsoSym}/24`;
      case 'ders_sf':        return `${scObj.sum}/90`;
      case 'msi_bpd':        return `${scObj.yesCount}/10 Sí${scObj.alertSafety ? ' · ítem 2 positivo (autolesiones/intento)' : ''}`;
      case 'audit':          return `${scObj.sum}/40 (AUDIT-C ${scObj.auditC}/12)`;
      case 'dast10':         return `${scObj.sum}/10`;
      case 'bes':            return `${scObj.sum}/46`;
      case 'who5':           return scObj.incomplete ? `Incompleto (${scObj.answered}/5 ítems)` : `${scObj.pct}%`;
      case 'fibser':         return `Interferencia ${scObj.burden}/6 (Frecuencia ${scObj.freq}/6 · Intensidad ${scObj.inten}/6)`;
      case 'salsex':         return `${scObj.sum}/15`;
      default:               return 'Registrado';
    }
  }

  function getScaleReading(scObj) { return scObj ? (scObj.resultado || scObj.levelLabel || scObj.band || '') : ''; }

  function getInterviewShortScore(instId, r) {
    if (!r) return '—';
    if (instId === 'diva5') return `Adultez: inatención ${r.adulto_a}/9, hiperactividad-impulsividad ${r.adulto_hi}/9 · Infancia: inatención ${r.infancia_a}/9, hiperactividad-impulsividad ${r.infancia_hi}/9`;
    if (instId === 'cssrs') {
      const pos = [];
      if (r.q1) pos.push('deseo de muerte'); if (r.q2) pos.push('ideación activa'); if (r.q3) pos.push('método');
      if (r.q4) pos.push('intención'); if (r.q5) pos.push('plan');
      if (r.q6v) pos.push(r.q6_3m ? 'conducta reciente (≤3 meses)' : 'conducta previa (>3 meses)');
      return pos.length ? `${r.riesgo} (${pos.join(', ')})` : r.riesgo;
    }
    if (instId === 'madrs') return `${r.total}/60${r.item10 > 0 ? ` · ítem 10 = ${r.item10}/6` : ''}`;
    if (instId === 'ybocs') return `${r.total}/40 (Obsesiones ${r.obs}/20 · Compulsiones ${r.comp}/20)`;
    if (r.total !== undefined) return `${r.total}/${r.max}`;
    return 'Registrada';
  }

  function sortIdsByOrder(ids, orderArr) {
    const ord = Array.isArray(orderArr) && orderArr.length ? orderArr : window.AppAPI.DEFAULT_SCALE_ORDER;
    return ids.slice().sort((a, b) => { const ia = ord.indexOf(a), ib = ord.indexOf(b); return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib); });
  }

  function buildEvolutionContext(ctx, selPacTokens, selInfTokens, selEntIds, chosenScaleIds, scaleOrder, includeCgi) {
    const S = window.AppScoring;
    const pacSubs = (ctx.allPacSubs || (ctx.submission ? [ctx.submission] : [])).slice()
      .filter(s => selPacTokens.indexOf(s.token) !== -1)
      .sort((a, b) => String(a.fecha_envio).localeCompare(String(b.fecha_envio)))
      .map(s => ({ sub: s, dateIso: String(s.fecha_envio || '').slice(0, 10), dateStr: S.formatDateAR(s.fecha_envio), sc: S.scoreSubmission(s) }));
    const infSubs = S.sortInformantSubmissions(ctx.informantSubmissions || [])
      .filter(s => selInfTokens.indexOf(String(s.sub_token || s.token)) !== -1)
      .map((s, idx) => ({ idx: idx + 1, sub: s, label: s.vinculo || `Allegado ${idx + 1}`, dateIso: String(s.fecha_envio || '').slice(0, 10), dateStr: S.formatDateAR(s.fecha_envio), sc: S.scoreSubmission(s) }));
    const orderedScales = sortIdsByOrder(chosenScaleIds, scaleOrder), allowedSet = new Set(orderedScales);
    const ents = (ctx.interviews || []).filter(e => selEntIds.indexOf(e.entrevista_id) !== -1 && allowedSet.has(e.instrumento_id))
      .sort((a, b) => { const ia = orderedScales.indexOf(a.instrumento_id), ib = orderedScales.indexOf(b.instrumento_id); return ia !== ib ? (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib) : String(a.fecha).localeCompare(String(b.fecha)); });
    const pf = S.getPronounForms(S.inferPronouns(ctx.patient)), windowDays = Number(ctx.windowDays) > 0 ? Number(ctx.windowDays) : 30;
    const activeCgis = includeCgi ? (ctx.cgis || []).slice().sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))) : [];

    const alerts = [];
    pacSubs.forEach(ps => {
      if (allowedSet.has('phq9') && ps.sc.phq9 && ps.sc.phq9.alertSafety) alerts.push(`PHQ-9 (${ps.dateStr}): ítem 9 = ${ps.sc.phq9.item9}/3 (pensamientos de muerte o autolesión).`);
      if (allowedSet.has('bsds') && ps.sc.bsds && ps.sc.bsds.item6Flag) alerts.push(`BSDS (${ps.dateStr}): frase 6 marcada (desesperanza o ideación suicida).`);
      if (allowedSet.has('msi_bpd') && ps.sc.msi_bpd && ps.sc.msi_bpd.alertSafety) alerts.push(`MSI-BPD (${ps.dateStr}): ítem 2 positivo (autolesiones o intento suicida).`);
    });
    ents.forEach(ev => {
      if (ev.instrumento_id === 'cssrs') { const r = S.scoreInterview('cssrs', ev.datos); if (r.level === 'alerta') alerts.push(`C-SSRS (${S.formatDateAR(ev.fecha)}): ${r.label}.`); }
      if (ev.instrumento_id === 'madrs') { const r = S.scoreInterview('madrs', ev.datos); if (r.item10 >= 2) alerts.push(`MADRS (${S.formatDateAR(ev.fecha)}): ítem 10 = ${r.item10}/6 (pensamientos suicidas).`); }
    });

    const entCnt = {}; ents.forEach(e => { entCnt[e.instrumento_id] = (entCnt[e.instrumento_id] || 0) + 1; });
    const isLongitudinal = pacSubs.length > 1 || Object.values(entCnt).some(n => n > 1) || activeCgis.length > 1;
    return { pacSubs, infSubs, ents, orderedScales, pf, alerts, windowDays, isLongitudinal, cgis: activeCgis };
  }

  function buildMethodNote(evCtx, reportCfg) {
    const S = window.AppScoring;
    const base = String((reportCfg && reportCfg.methodNote) || window.AppAPI.DEFAULT_REPORT_CONFIG.methodNote || '').trim();
    const valMap = (S && S.SCALE_VALIDATION_STATUS) || {};
    const activeIds = [];
    const seen = new Set();
    const pushId = id => { if (id && !seen.has(id)) { seen.add(id); activeIds.push(id); } };
    evCtx.ents.forEach(e => pushId(e.instrumento_id));
    evCtx.orderedScales.forEach(sid => {
      if (evCtx.pacSubs.some(ps => !!ps.sc[sid]) || evCtx.infSubs.some(inf => !!inf.sc[sid + '_allegado'])) pushId(sid);
    });

    const shortName = id => (META_MAP[id] && META_MAP[id].name.split(' (')[0]) || id.toUpperCase();
    const unvalidatedNames = activeIds.filter(id => valMap[id] === 'adaptacion_local').map(shortName);
    const stdNoBaremoNames = activeIds.filter(id => valMap[id] === 'estandar_espanol').map(shortName);
    const anyRio = evCtx.pacSubs.some(ps => (ps.sub && ps.sub.metadatos && ps.sub.metadatos.language_variant) === 'rioplatense') ||
                   evCtx.infSubs.some(inf => (inf.sub && inf.sub.metadatos && inf.sub.metadatos.language_variant) === 'rioplatense');

    const parts = [];
    if (base) parts.push(base);
    if (unvalidatedNames.length) {
      parts.push(`Aclaración sobre traducciones y validación: los siguientes instrumentos corresponden a traducciones o adaptaciones clínicas locales no validadas localmente y sin baremos poblacionales argentinos propios (${unvalidatedNames.join(', ')}); sus puntajes deben ponderarse en función del contexto clínico.`);
    }
    if (stdNoBaremoNames.length) {
      parts.push(`Los siguientes instrumentos corresponden a versiones estándar en español sin baremo poblacional argentino específico (${stdNoBaremoNames.join(', ')})${anyRio ? ', administrados con adaptación lingüística al español rioplatense' : ''}.`);
    } else if (anyRio && !unvalidatedNames.length) {
      const customAdapt = String((reportCfg && reportCfg.methodNoteAdapt) || '').trim();
      if (customAdapt) parts.push(customAdapt);
    }
    return parts.join(' ');
  }

  function buildModalityBlocks(evCtx) {
    const S = window.AppScoring, { pacSubs, infSubs, ents, orderedScales, cgis } = evCtx, blocks = [];
    const entItems = [], byInst = {};
    ents.forEach(ev => { if (!byInst[ev.instrumento_id]) byInst[ev.instrumento_id] = []; byInst[ev.instrumento_id].push(ev); });
    orderedScales.forEach(sid => {
      const list = byInst[sid]; if (!list || !list.length) return;
      const meta = META_MAP[sid] || { name: sid.toUpperCase() };
      entItems.push({ sid, name: meta.name, cutoff: SCALE_CUTOFF_SHORT[sid] || '', entries: list.map(ev => { const r = S.scoreInterview(sid, ev.datos); return { dateStr: S.formatDateAR(ev.fecha), score: getInterviewShortScore(sid, r), reading: r.criterial_label || r.diagnostico_label || r.label || '' }; }) });
    });
    if (cgis.length) {
      entItems.push({ sid: 'cgi', name: 'Impresión Clínica Global (CGI)', cutoff: 'escala 1 a 7', entries: cgis.map(c => ({ dateStr: S.formatDateAR(c.fecha), score: [c.cgi_s ? `CGI-S ${c.cgi_s}/7` : '', c.cgi_i ? `CGI-I ${c.cgi_i}/7` : ''].filter(Boolean).join(' · '), reading: [c.cgi_s ? S.CGI_S_LABELS[c.cgi_s] : '', c.cgi_i ? S.CGI_I_LABELS[c.cgi_i] : ''].filter(Boolean).join(' / ') })) });
    }
    if (entItems.length) blocks.push({ title: 'Instrumentos heteroadministrados (evaluación clínica en consulta)', items: entItems });

    const autoItems = [];
    orderedScales.forEach(sid => {
      const meta = META_MAP[sid]; if (!meta || meta.modality === 'hetero') return;
      const points = pacSubs.filter(ps => !!ps.sc[sid]).map(ps => ({ dateStr: ps.dateStr, score: getScaleShortScore(sid, ps.sc[sid]), reading: getScaleReading(ps.sc[sid]) }));
      if (points.length) autoItems.push({ sid, name: meta.name, cutoff: SCALE_CUTOFF_SHORT[sid] || '', entries: points });
    });
    if (autoItems.length) blocks.push({ title: 'Escalas autoadministradas (autorreporte)', items: autoItems });

    if (infSubs.length) {
      const infItems = [];
      orderedScales.forEach(sid => {
        const meta = META_MAP[sid]; if (!meta || meta.modality === 'hetero') return;
        const infKey = sid + '_allegado', matches = infSubs.filter(x => !!x.sc[infKey]);
        if (matches.length) infItems.push({ sid, name: meta.name, cutoff: SCALE_CUTOFF_SHORT[sid] || '', isInformant: true, entries: matches.map(x => ({ who: x.label, dateStr: x.dateStr, score: getScaleShortScore(sid, x.sc[infKey]), reading: getScaleReading(x.sc[infKey]) })) });
      });
      if (infItems.length) blocks.push({ title: 'Heteroinformes de allegados', items: infItems });
    }
    return blocks;
  }

  function renderModalityBulletsHtml(blocks) {
    return blocks.map(blk => `
      <div class="print-modality-group">
        <div class="print-modality-title">${esc(blk.title)}</div>
        <ul class="print-bullet-list">
          ${blk.items.map(it => {
            const cutSuffix = it.cutoff ? ` <span class="print-cut-hint">(${esc(it.cutoff)})</span>` : '';
            if (!it.isInformant && it.entries.length === 1) {
              const e = it.entries[0];
              return `<li><strong>${esc(it.name)}</strong> (${esc(e.dateStr)}): ${esc(e.score)}${e.reading ? ` — <em>${esc(e.reading)}</em>` : ''}${cutSuffix}.</li>`;
            }
            return `<li><strong>${esc(it.name)}</strong>${cutSuffix}:
              <ul class="print-subbullet-list">${it.entries.map(e => `<li>${e.who ? `<strong>${esc(e.who)}</strong> (${esc(e.dateStr)})` : `<strong>${esc(e.dateStr)}</strong>`}: ${esc(e.score)}${e.reading ? ` — <em>${esc(e.reading)}</em>` : ''}</li>`).join('')}</ul>
            </li>`;
          }).join('')}
        </ul>
      </div>`).join('');
  }

  function renderModalityBulletsPlain(blocks) {
    const out = [];
    blocks.forEach(blk => {
      out.push(blk.title + ':');
      blk.items.forEach(it => {
        const cutSuffix = it.cutoff ? ` (${it.cutoff})` : '';
        if (!it.isInformant && it.entries.length === 1) {
          const e = it.entries[0];
          out.push(`  • ${it.name} (${e.dateStr}): ${e.score}${e.reading ? ` — ${e.reading}` : ''}${cutSuffix}.`);
        } else {
          out.push(`  • ${it.name}${cutSuffix}:`);
          it.entries.forEach(e => out.push(`      - ${e.who ? `${e.who} (${e.dateStr})` : e.dateStr}: ${e.score}${e.reading ? ` — ${e.reading}` : ''}.`));
        }
      });
      out.push('');
    });
    return out.join('\n').trim();
  }

  function buildUnifiedNarrative(ctx, evCtx, reportCfg, isExternal) {
    const S = window.AppScoring, { pacSubs, infSubs, ents, orderedScales } = evCtx, paras = [];
    const intro = isExternal ? reportCfg.pacIntroBase : reportCfg.hcIntroBase;
    if (intro) paras.push(intro);
    const groups = [
      ['bipolarity_index', 'ymrs', 'fast', 'mdq', 'hcl32', 'bsds'],
      ['cssrs', 'madrs', 'phq9', 'isi', 'ess', 'rmeq'],
      ['gad7', 'spin', 'pdss_sr', 'ybocs', 'ocir'],
      ['pcl5', 'itq', 'ders_sf'],
      ['raads14', 'aq50', 'raads_r', 'cat_q', 'gsq'],
      ['diva5', 'asrs_v11', 'wurs25', 'baars_infancia', 'baars_actual', 'aci_cds', 'bdefs_lf', 'bfis_lf'],
      ['audit', 'dast10', 'msi_bpd', 'bes'],
      ['who5', 'fibser', 'salsex']
    ];
    const negOnlyNames = [], allowed = new Set(orderedScales);
    groups.forEach(grpIdsRaw => {
      const grpIds = grpIdsRaw.filter(id => allowed.has(id));
      if (!grpIds.length) return;
      const sentences = [], localNames = [];
      let anyHighlightOrEvo = false;
      grpIds.forEach(sid => {
        const meta = META_MAP[sid]; if (!meta) return;
        const shortName = meta.name.split(' (')[0];
        if (meta.modality === 'hetero') {
          const list = ents.filter(e => e.instrumento_id === sid); if (!list.length) return;
          localNames.push(shortName);
          if (list.length === 1) {
            const ev = list[0], r = S.scoreInterview(sid, ev.datos);
            if (r.level !== 'esperable') anyHighlightOrEvo = true;
            sentences.push(`En ${shortName} (${S.formatDateAR(ev.fecha)}, en consulta) se obtuvo ${getInterviewShortScore(sid, r)} (${r.criterial_label || r.diagnostico_label || r.label}).`);
          } else {
            anyHighlightOrEvo = true;
            const e0 = list[0], eL = list[list.length - 1], r0 = S.scoreInterview(sid, e0.datos), rL = S.scoreInterview(sid, eL.datos);
            sentences.push(`En ${shortName} (en consulta) los registros pasaron de ${getInterviewShortScore(sid, r0)} el ${S.formatDateAR(e0.fecha)} a ${getInterviewShortScore(sid, rL)} el ${S.formatDateAR(eL.fecha)} (${rL.criterial_label || rL.label}).`);
          }
          return;
        }
        const pts = pacSubs.filter(ps => !!ps.sc[sid]).map(ps => ({ dateStr: ps.dateStr, obj: ps.sc[sid] }));
        const infMatches = infSubs.filter(x => !!x.sc[sid + '_allegado']);
        if (!pts.length && !infMatches.length) return;
        localNames.push(shortName);
        if (pts.length === 1) {
          const o = pts[0].obj; if (o.level !== 'esperable') anyHighlightOrEvo = true;
          sentences.push(`En ${shortName} (${pts[0].dateStr}) el puntaje fue ${getScaleShortScore(sid, o)} (${getScaleReading(o)}).`);
        } else if (pts.length > 1) {
          anyHighlightOrEvo = true;
          const p0 = pts[0], pL = pts[pts.length - 1];
          sentences.push(`En ${shortName} el puntaje evolucionó de ${getScaleShortScore(sid, p0.obj)} (${p0.dateStr}, ${getScaleReading(p0.obj)}) a ${getScaleShortScore(sid, pL.obj)} (${pL.dateStr}, ${getScaleReading(pL.obj)}).`);
        }
        if (infMatches.length) {
          if (infMatches.some(x => x.sc[sid + '_allegado'].level !== 'esperable')) anyHighlightOrEvo = true;
          sentences.push(`En los heteroinformes de ${shortName} se registró ${infMatches.map(x => `${x.label}: ${getScaleShortScore(sid, x.sc[sid + '_allegado'])}`).join('; ')}.`);
        }
      });
      if (!sentences.length) return;
      if (anyHighlightOrEvo) paras.push(sentences.join(' '));
      else localNames.forEach(n => negOnlyNames.push(n));
    });
    if (negOnlyNames.length) paras.push(`En las restantes escalas administradas (${negOnlyNames.join(', ')}), los puntajes se ubicaron sin hallazgos clínicos significativos.`);
    return paras.join('\n\n');
  }

  function buildSubscaleMiniTablesHtml(evCtx) {
    const S = window.AppScoring, { pacSubs, ents, orderedScales } = evCtx, tables = [];
    const makeMiniTable = (title, metaSub, rows) => !rows.length ? '' : `
      <div class="print-minitable-wrap">
        <div class="print-minitable-head"><span class="print-minitable-title">${esc(title)}</span><span class="print-minitable-meta">${esc(metaSub)}</span></div>
        <table class="print-table print-minitable">
          <thead><tr><th>Dimensión / Subescala</th><th>Puntaje</th><th>Interpretación / Referencia</th></tr></thead>
          <tbody>${rows.map(r => `<tr><td>${esc(r.dim)}</td><td><strong>${esc(r.val)}</strong></td><td>${esc(r.interp || '')}</td></tr>`).join('')}</tbody>
        </table>
      </div>`;

    orderedScales.forEach(sid => {
      if (!MULTIDIMENSIONAL_IDS.has(sid)) return;
      const meta = META_MAP[sid]; if (!meta) return;
      if (meta.modality === 'hetero') {
        const list = ents.filter(e => e.instrumento_id === sid); if (!list.length) return;
        const latest = list[list.length - 1], r = S.scoreInterview(sid, latest.datos), dateStr = S.formatDateAR(latest.fecha), rows = [];
        if (sid === 'diva5') {
          rows.push({ dim: 'Inatención en adultez (últimos 6 meses)', val: `${r.adulto_a}/9`, interp: r.adulto_a >= 5 ? 'Alcanza umbral adulto (≥5)' : 'Bajo umbral adulto (<5)' });
          rows.push({ dim: 'Hiperactividad-Impulsividad en adultez (últimos 6 meses)', val: `${r.adulto_hi}/9`, interp: r.adulto_hi >= 5 ? 'Alcanza umbral adulto (≥5)' : 'Bajo umbral adulto (<5)' });
          rows.push({ dim: 'Inatención en infancia (5 a 12 años)', val: `${r.infancia_a}/9`, interp: r.infancia_a >= 6 ? 'Alcanza umbral infantil (≥6)' : (r.infancia_a >= 3 ? 'Cumple criterio B (≥3)' : 'Bajo umbral infantil') });
          rows.push({ dim: 'Hiperactividad-Impulsividad en infancia (5 a 12 años)', val: `${r.infancia_hi}/9`, interp: r.infancia_hi >= 6 ? 'Alcanza umbral infantil (≥6)' : (r.infancia_hi >= 3 ? 'Cumple criterio B (≥3)' : 'Bajo umbral infantil') });
          if (r.gravedad) rows.push({ dim: 'Gravedad clínica registrada', val: r.gravedad + (r.remision_parcial ? ' (en remisión parcial)' : ''), interp: '' });
        } else if (sid === 'bipolarity_index' && r.domains) {
          const dm = r.domains;
          rows.push({ dim: 'Características del episodio', val: `${dm.episodio ?? '—'}/20` }, { dim: 'Edad de inicio', val: `${dm.inicio ?? '—'}/20` }, { dim: 'Curso evolutivo', val: `${dm.curso ?? '—'}/20` }, { dim: 'Respuesta a tratamiento', val: `${dm.respuesta ?? '—'}/20` }, { dim: 'Antecedentes familiares', val: `${dm.familia ?? '—'}/20` });
        } else if (sid === 'fast' && Array.isArray(r.domains)) {
          r.domains.forEach(d => rows.push({ dim: d.label, val: `${d.sum}/${d.max}` }));
        } else if (sid === 'ybocs') {
          rows.push({ dim: 'Obsesiones', val: `${r.obs}/20`, interp: r.obs >= 12 ? 'Grave (≥12)' : (r.obs >= 8 ? 'Moderado (≥8)' : 'Leve o subclínico') });
          rows.push({ dim: 'Compulsiones', val: `${r.comp}/20`, interp: r.comp >= 12 ? 'Grave (≥12)' : (r.comp >= 8 ? 'Moderado (≥8)' : 'Leve o subclínico') });
        }
        if (rows.length) tables.push(makeMiniTable(meta.name, `Heteroadministrada · ${dateStr}`, rows));
        return;
      }
      let latestPs = null;
      for (let i = pacSubs.length - 1; i >= 0; i--) { if (pacSubs[i].sc[sid]) { latestPs = pacSubs[i]; break; } }
      if (!latestPs) return;
      const o = latestPs.sc[sid], rows = [];
      if (sid === 'baars_infancia') {
        rows.push({ dim: 'Inatención (5 a 12 años)', val: `${o.inat.count3}/9 (bruto ${o.inat.sum}/36)`, interp: o.inat.count3 >= 6 ? 'Umbral infantil completo (≥6)' : (o.inat.count3 >= 3 ? 'Criterio B infancia (≥3)' : 'Bajo umbral') });
        rows.push({ dim: 'Hiperactividad-Impulsividad (5 a 12 años)', val: `${o.hi.count3}/9 (bruto ${o.hi.sum}/36)`, interp: o.hi.count3 >= 6 ? 'Umbral infantil completo (≥6)' : (o.hi.count3 >= 3 ? 'Criterio B infancia (≥3)' : 'Bajo umbral') });
        if (o.ambitos) rows.push({ dim: 'Ámbitos afectados', val: o.ambitos });
      } else if (sid === 'baars_actual') {
        rows.push({ dim: 'Inatención actual', val: `${o.inat.count3}/9`, interp: o.inat.count3 >= 5 ? 'Sobre umbral adulto (≥5)' : 'Bajo umbral adulto' });
        rows.push({ dim: 'Hiperactividad-Impulsividad actual', val: `${o.hi.count3}/9`, interp: o.hi.count3 >= 5 ? 'Sobre umbral adulto (≥5)' : 'Bajo umbral adulto' });
        rows.push({ dim: 'Desconexión Cognitiva (CDS)', val: `${o.sct.count3}/9`, interp: o.sct.count3 >= 5 ? 'Elevado (≥5)' : 'Bajo umbral' });
        if (o.edad_inicio) rows.push({ dim: 'Edad de inicio referida', val: String(o.edad_inicio) });
        if (o.ambitos) rows.push({ dim: 'Ámbitos afectados', val: o.ambitos });
      } else if (sid === 'bdefs_lf' && o.dimensions) {
        o.dimensions.forEach(d => rows.push({ dim: d.label, val: `Media ${S.formatNum(d.mean, 2)}/4`, interp: d.mean >= 2.5 ? 'Déficit marcado (≥2,5)' : (d.mean >= 2.0 ? 'Déficit moderado (≥2,0)' : 'Sin déficit significativo') }));
      } else if (sid === 'bfis_lf' && o.domains) {
        o.domains.forEach(d => rows.push({ dim: d.name, val: d.isNo ? 'No corresponde' : (d.value !== null ? `${d.value}/9` : 'Sin dato'), interp: (!d.isNo && d.value !== null) ? (d.value >= 7 ? 'Deterioro grave (≥7)' : (d.value >= 5 ? 'Deterioro moderado (≥5)' : 'Leve o sin deterioro')) : '' }));
      } else if (sid === 'hcl32') {
        rows.push({ dim: 'Factor 1 (Activo / Eufórico)', val: `${o.f1Activo}/${o.f1Max}` }, { dim: 'Factor 2 (Irritable / Riesgo)', val: `${o.f2Irritable}/${o.f2Max}` });
      } else if (sid === 'gsq') {
        (o.modalities || []).forEach(md => rows.push({ dim: md.label, val: `Hipersensibilidad ${md.hyper}/12 · Hiposensibilidad ${md.hypo}/12`, interp: (md.hyper >= 7 || md.hypo >= 7) ? 'Modalidad elevada (≥7)' : 'Sin alteraciones significativas' }));
      } else if (sid === 'fibser') {
        rows.push({ dim: 'Frecuencia', val: `${o.freq}/6` }, { dim: 'Intensidad', val: `${o.inten}/6` }, { dim: 'Interferencia cotidiana', val: `${o.burden}/6`, interp: o.burden >= 5 ? 'Revisar / ajustar (≥5)' : (o.burden >= 3 ? 'Revisar tolerabilidad (≥3)' : 'Tolerabilidad aceptable') });
      } else if (Array.isArray(o.subscales)) {
        o.subscales.forEach(s => rows.push({ dim: s.label, val: `${s.sum}/${s.max}`, interp: s.cut ? (s.sum >= s.cut ? `Sobre corte (≥${s.cut})` : `Bajo corte (<${s.cut})`) : '' }));
      } else if (Array.isArray(o.clusters)) {
        o.clusters.forEach(c => rows.push({ dim: c.label, val: `${c.sum}/${c.max || 8}`, interp: c.met !== undefined ? (c.met ? 'Cumple umbral' : 'No cumple umbral') : (c.req ? `${c.count}/${c.req} ítems ≥2` : '') }));
      }
      if (rows.length) tables.push(makeMiniTable(meta.name, `Autorreporte · ${latestPs.dateStr}`, rows));
    });
    return tables.join('');
  }

  function pickContemporaneousPacSub(pacSubs, infList, sid, windowDays) {
    const S = window.AppScoring, withScale = pacSubs.filter(ps => !!ps.sc[sid]);
    if (!withScale.length) return null;
    if (!infList.length) return withScale[withScale.length - 1];
    let best = null, bestCount = -1, bestDist = Infinity;
    withScale.forEach(ps => {
      let inWin = 0, totalDist = 0;
      infList.forEach(inf => { const d = S.daysDiffIso(ps.dateIso, inf.dateIso); if (d !== null && d <= windowDays) inWin++; totalDist += (d !== null ? d : 9999); });
      if (inWin > bestCount || (inWin === bestCount && totalDist < bestDist)) { best = ps; bestCount = inWin; bestDist = totalDist; }
    });
    return best;
  }

  function buildChartsForPrint(evCtx, showCutoffs) {
    const S = window.AppScoring, C = window.AppCharts, { pacSubs, infSubs, ents, orderedScales, windowDays, cgis } = evCtx, boxes = [];
    const getLatestPac = sid => { for (let i = pacSubs.length - 1; i >= 0; i--) if (pacSubs[i].sc[sid]) return pacSubs[i]; return null; };
    const EVO = {
      bipolarity_index: { kind: 'ent', title: 'Evolución — Bipolarity Index (En consulta)', max: 100, unit: '/100', cut: { value: 50, label: 'Corte (50)', color: 'warn' } },
      ymrs: { kind: 'ent', title: 'Evolución — YMRS (En consulta)', max: 60, unit: '/60', cut: { value: 13, label: 'Hipomanía (13)', color: 'warn' } },
      fast: { kind: 'ent', title: 'Evolución — FAST (En consulta)', max: 72, unit: '/72', cut: { value: 21, label: 'Moderado (21)', color: 'warn' } },
      madrs: { kind: 'ent', title: 'Evolución — MADRS (En consulta)', max: 60, unit: '/60', cut: { value: 20, label: 'Moderada (20)', color: 'warn' } },
      ybocs: { kind: 'ent', title: 'Evolución — Y-BOCS (En consulta)', max: 40, unit: '/40', cut: { value: 16, label: 'Moderado (16)', color: 'warn' } },
      phq9: { kind: 'pac', title: 'Evolución — PHQ-9 (Depresión)', fn: s => s.phq9 ? s.phq9.sum : null, max: 27, unit: '/27', cut: { value: 10, label: 'Corte (10)', color: 'warn' } },
      isi: { kind: 'pac', title: 'Evolución — ISI (Insomnio)', fn: s => s.isi ? s.isi.sum : null, max: 28, unit: '/28', cut: { value: 15, label: 'Insomnio clínico (15)', color: 'alert' } },
      ess: { kind: 'pac', title: 'Evolución — Epworth ESS (Somnolencia)', fn: s => s.ess ? s.ess.sum : null, max: 24, unit: '/24', cut: { value: 11, label: 'Somnolencia (11)', color: 'warn' } },
      gad7: { kind: 'pac', title: 'Evolución — GAD-7 (Ansiedad)', fn: s => s.gad7 ? s.gad7.sum : null, max: 21, unit: '/21', cut: { value: 10, label: 'Corte (10)', color: 'warn' } },
      spin: { kind: 'pac', title: 'Evolución — SPIN (Ansiedad social)', fn: s => s.spin ? s.spin.sum : null, max: 68, unit: '/68', cut: { value: 19, label: 'Tamizaje (19)', color: 'warn' } },
      pdss_sr: { kind: 'pac', title: 'Evolución — PDSS-SR (Pánico)', fn: s => s.pdss_sr ? s.pdss_sr.sum : null, max: 28, unit: '/28', cut: { value: 6, label: 'Corte (6)', color: 'warn' } },
      ocir: { kind: 'pac', title: 'Evolución — OCI-R (Obsesivo-Compulsivo)', fn: s => s.ocir ? s.ocir.sum : null, max: 72, unit: '/72', cut: { value: 21, label: 'Corte (21)', color: 'warn' } },
      pcl5: { kind: 'pac', title: 'Evolución — PCL-5 (Estrés Postraumático)', fn: s => s.pcl5 ? s.pcl5.sum : null, max: 80, unit: '/80', cut: { value: 33, label: 'Corte (33)', color: 'alert' } },
      ders_sf: { kind: 'pac', title: 'Evolución — DERS-SF (Regulación emocional)', fn: s => s.ders_sf ? s.ders_sf.sum : null, max: 90, unit: '/90', cut: { value: 55, label: 'Marcada (55)', color: 'warn' } },
      asrs_v11: { kind: 'pac', title: 'Evolución — ASRS v1.1 (Parte A)', fn: s => s.asrs_v11 ? s.asrs_v11.partAShaded : null, max: 6, unit: '/6', cut: { value: 4, label: 'Corte (4)', color: 'alert' } },
      aci_cds: { kind: 'pac', title: 'Evolución — ACI (Núcleo Desconexión Cognitiva)', fn: s => s.aci_cds ? s.aci_cds.core10.sum : null, max: 30, unit: '/30', cut: { value: 15, label: 'Moderado (15)', color: 'warn' } },
      bdefs_lf: { kind: 'pac', title: 'Evolución — BDEFS-LF (Puntaje total)', fn: s => s.bdefs_lf ? s.bdefs_lf.total.sum : null, max: 356, unit: '', cut: { value: 222, label: 'Referencia (222)', color: 'warn' } },
      bfis_lf: { kind: 'pac', title: 'Evolución — BFIS-LF (Deterioro medio)', fn: s => s.bfis_lf && s.bfis_lf.mean !== null ? Number(s.bfis_lf.mean.toFixed(2)) : null, max: 9, unit: '/9', cut: { value: 5, label: 'Moderado (5)', color: 'warn' } },
      audit: { kind: 'pac', title: 'Evolución — AUDIT (Consumo de alcohol)', fn: s => s.audit ? s.audit.sum : null, max: 40, unit: '/40', cut: { value: 8, label: 'Riesgo (8)', color: 'warn' } },
      dast10: { kind: 'pac', title: 'Evolución — DAST-10 (Sustancias)', fn: s => s.dast10 ? s.dast10.sum : null, max: 10, unit: '/10', cut: { value: 3, label: 'Moderado (3)', color: 'warn' } },
      msi_bpd: { kind: 'pac', title: 'Evolución — MSI-BPD', fn: s => s.msi_bpd ? s.msi_bpd.yesCount : null, max: 10, unit: '/10', cut: { value: 7, label: 'Corte (7)', color: 'alert' } },
      bes: { kind: 'pac', title: 'Evolución — BES (Atracones alimentarios)', fn: s => s.bes ? s.bes.sum : null, max: 46, unit: '/46', cut: { value: 18, label: 'Moderado (18)', color: 'warn' } },
      who5: { kind: 'pac', title: 'Evolución — WHO-5 (Bienestar OMS)', fn: s => s.who5 && s.who5.pct !== null ? s.who5.pct : null, max: 100, unit: '%', cut: { value: 50, label: 'Umbral (50%)', color: 'warn' } },
      fibser: { kind: 'pac', title: 'Evolución — FIBSER (Interferencia de efectos adversos)', fn: s => s.fibser ? s.fibser.burden : null, max: 6, unit: '/6', cut: { value: 3, label: 'Revisar (3)', color: 'warn' } },
      salsex: { kind: 'pac', title: 'Evolución — PRSexDQ-SALSEX (Esfera sexual)', fn: s => s.salsex ? s.salsex.sum : null, max: 15, unit: '/15', cut: { value: 6, label: 'Moderada (6)', color: 'warn' } }
    };
    const transversalBars = [];
    const addTrans = (label, val, max, warnAt, alertAt) => transversalBars.push({ label, value: Math.round((val / max) * 100), valLabel: `${val}/${max}`, color: val >= alertAt ? 'alert' : (val >= warnAt ? 'warn' : 'var(--ch-p0)') });

    orderedScales.forEach(sid => {
      const meta = META_MAP[sid]; if (!meta) return;
      if (meta.modality === 'hetero') {
        const list = ents.filter(e => e.instrumento_id === sid); if (!list.length) return;
        const latest = list[list.length - 1], r = S.scoreInterview(sid, latest.datos), dt = S.formatDateAR(latest.fecha);
        if (sid === 'diva5') {
          boxes.push({ title: `DIVA-5 — Conteo de criterios · Heteroadministrada (${dt})`, svg: C.svgGroupedHorizontalBars([{ label: 'Inatención' }, { label: 'Hiperactividad-Impulsividad' }], [{ idx: 0, label: 'Adultez (últimos 6 meses)', values: [r.adulto_a, r.adulto_hi], valLabels: [`${r.adulto_a}/9`, `${r.adulto_hi}/9`] }, { idx: 1, label: 'Infancia (5 a 12 años)', values: [r.infancia_a, r.infancia_hi], valLabels: [`${r.infancia_a}/9`, `${r.infancia_hi}/9`] }], 9, { showLegend: true, cutoffs: showCutoffs ? [{ value: 3, label: 'Criterio B (3)', color: 'warn' }, { value: 5, label: 'Adulto (5)', color: 'alert' }, { value: 6, label: 'Infantil (6)', color: 'muted' }] : [] }) });
        } else if (sid === 'cssrs') {
          const pos = [];
          if (r.q1) pos.push('P1 Deseo de muerte'); if (r.q2) pos.push('P2 Ideación activa'); if (r.q3) pos.push('P3 Método');
          if (r.q4) pos.push('P4 Intención'); if (r.q5) pos.push('P5 Plan');
          if (r.q6v) pos.push(r.q6_3m ? 'P6 Conducta (≤3 meses)' : 'P6 Conducta (>3 meses)');
          boxes.push({ title: `C-SSRS — Escala Columbia de Riesgo · Heteroadministrada (${dt})`, svg: C.htmlCssrsSteps(r.riesgo, pos) });
        } else if (sid === 'bipolarity_index' && r.domains) {
          const dm = r.domains;
          boxes.push({ title: `Bipolarity Index — Heteroadministrada (${dt})`, svg: C.svgHorizontalBars([{ label: 'Características del episodio', value: dm.episodio, valLabel: `${dm.episodio ?? '—'}/20`, color: 'var(--ch-p0)' }, { label: 'Edad de inicio', value: dm.inicio, valLabel: `${dm.inicio ?? '—'}/20`, color: 'var(--ch-p1)' }, { label: 'Curso evolutivo', value: dm.curso, valLabel: `${dm.curso ?? '—'}/20`, color: 'var(--ch-p0)' }, { label: 'Respuesta a tratamiento', value: dm.respuesta, valLabel: `${dm.respuesta ?? '—'}/20`, color: 'var(--ch-p1)' }, { label: 'Antecedentes familiares', value: dm.familia, valLabel: `${dm.familia ?? '—'}/20`, color: 'var(--ch-p0)' }], 20, { cutoffs: showCutoffs ? [{ value: 10, label: 'Referencia (10)', color: 'warn' }] : [] }) });
        } else if (sid === 'fast' && Array.isArray(r.domains)) {
          boxes.push({ title: `FAST — Funcionamiento · Heteroadministrada (${dt})`, svg: C.svgHorizontalBars(r.domains.map(d => ({ label: d.label, value: Math.round((d.sum / d.max) * 100), valLabel: `${d.sum}/${d.max}`, color: (d.sum / d.max) >= 0.5 ? 'alert' : ((d.sum / d.max) >= 0.25 ? 'warn' : 'var(--ch-p0)') })), 100, { cutoffs: showCutoffs ? [{ value: 30, label: 'Referencia 30%', color: 'warn' }] : [] }) });
        } else if (sid === 'ybocs') {
          boxes.push({ title: `Y-BOCS — Obsesiones y Compulsiones · Heteroadministrada (${dt})`, svg: C.svgHorizontalBars([{ label: 'Obsesiones', value: r.obs, valLabel: `${r.obs}/20`, color: r.obs >= 12 ? 'alert' : (r.obs >= 8 ? 'warn' : 'var(--ch-p0)') }, { label: 'Compulsiones', value: r.comp, valLabel: `${r.comp}/20`, color: r.comp >= 12 ? 'alert' : (r.comp >= 8 ? 'warn' : 'var(--ch-p1)') }], 20, { cutoffs: showCutoffs ? [{ value: 8, label: 'Moderado (8)', color: 'warn' }] : [] }) });
        }
        const ed = EVO[sid];
        if (ed && list.length >= 2) { const pts = list.map(ev => ({ label: S.formatDateAR(ev.fecha), value: S.scoreInterview(sid, ev.datos).total })).filter(p => p.value !== undefined && p.value !== null); if (pts.length >= 2) boxes.push({ title: ed.title, svg: C.svgLineChart(pts, ed.max, ed.unit, showCutoffs ? ed.cut : null) }); }
        return;
      }

      if (sid === 'baars_infancia') {
        const biPac = getLatestPac('baars_infancia'), biInf = infSubs.filter(x => x.sc.baars_infancia_allegado);
        if (biPac || biInf.length) {
          const series = [];
          if (biPac) series.push({ idx: 0, label: `Paciente (${biPac.dateStr})`, values: [biPac.sc.baars_infancia.inat.count3, biPac.sc.baars_infancia.hi.count3], valLabels: [`${biPac.sc.baars_infancia.inat.count3}/9`, `${biPac.sc.baars_infancia.hi.count3}/9`] });
          biInf.forEach(x => { const b = x.sc.baars_infancia_allegado; series.push({ idx: x.idx, label: `${x.label} (${x.dateStr})`, values: [b.inat.count3, b.hi.count3], valLabels: [`${b.inat.count3}/9`, `${b.hi.count3}/9`] }); });
          boxes.push({ title: 'BAARS-IV Infancia (5 a 12 años) — Contraste multi-informante', svg: C.svgGroupedHorizontalBars([{ label: 'Inatención (infancia)' }, { label: 'Hiperactividad-Impulsividad (infancia)' }], series, 9, { showLegend: series.length > 1, warnCut: 3, alertCut: 6, cutoffs: showCutoffs ? [{ value: 3, label: 'Criterio B (3)', color: 'warn' }, { value: 6, label: 'Umbral infantil (6)', color: 'alert' }] : [] }) });
        }
        return;
      }
      if (sid === 'baars_actual') {
        const baInfAll = infSubs.filter(x => x.sc.baars_actual_allegado), refPac = pickContemporaneousPacSub(pacSubs, baInfAll, 'baars_actual', windowDays);
        const baInfWin = refPac ? baInfAll.filter(x => { const d = S.daysDiffIso(refPac.dateIso, x.dateIso); return d === null || d <= windowDays; }) : baInfAll;
        const pacCount = pacSubs.filter(ps => !!ps.sc.baars_actual).length;
        if ((refPac && (baInfWin.length || pacCount === 1)) || (!refPac && baInfWin.length)) {
          const series = [];
          if (refPac) { const o = refPac.sc.baars_actual; series.push({ idx: 0, label: `Paciente (${refPac.dateStr})`, values: [o.inat.count3, o.hi.count3, o.sct.count3], valLabels: [`${o.inat.count3}/9`, `${o.hi.count3}/9`, `${o.sct.count3}/9`] }); }
          baInfWin.forEach(x => { const b = x.sc.baars_actual_allegado; series.push({ idx: x.idx, label: `${x.label} (${x.dateStr})`, values: [b.inat.count3, b.hi.count3, b.sct.count3], valLabels: [`${b.inat.count3}/9`, `${b.hi.count3}/9`, `${b.sct.count3}/9`] }); });
          boxes.push({ title: baInfWin.length ? `BAARS-IV Actual + Desconexión Cognitiva — Contraste multi-informante${refPac ? ' (' + refPac.dateStr + ')' : ''}` : `BAARS-IV Actual + Desconexión Cognitiva (${refPac.dateStr})`, svg: C.svgGroupedHorizontalBars([{ label: 'Inatención actual' }, { label: 'Hiperactividad-Impulsividad actual' }, { label: 'Desconexión Cognitiva (CDS)' }], series, 9, { showLegend: series.length > 1, warnCut: 5, alertCut: 5, cutoffs: showCutoffs ? [{ value: 5, label: 'Corte adulto (5)', color: 'alert' }] : [] }) });
        }
        if (pacCount >= 2) {
          const pI = [], pH = [], pS = [];
          pacSubs.forEach(ps => { if (!ps.sc.baars_actual) return; pI.push({ label: ps.dateStr, value: ps.sc.baars_actual.inat.count3 }); pH.push({ label: ps.dateStr, value: ps.sc.baars_actual.hi.count3 }); pS.push({ label: ps.dateStr, value: ps.sc.baars_actual.sct.count3 }); });
          boxes.push({ title: 'Evolución longitudinal — BAARS-IV Actual + Desconexión Cognitiva (autorreporte)', svg: C.svgMultiLineChart([{ idx: 0, label: 'Inatención', points: pI }, { idx: 1, label: 'Hiperactividad-Impulsividad', points: pH }, { idx: 2, label: 'Desconexión Cognitiva (CDS)', points: pS }], 9, '/9', showCutoffs ? { value: 5, label: 'Corte adulto (5)', color: 'alert' } : null) });
        }
        return;
      }
      if (sid === 'bdefs_lf') {
        const bdInfAll = infSubs.filter(x => x.sc.bdefs_lf_allegado), refPac = pickContemporaneousPacSub(pacSubs, bdInfAll, 'bdefs_lf', windowDays);
        const bdInfWin = refPac ? bdInfAll.filter(x => { const d = S.daysDiffIso(refPac.dateIso, x.dateIso); return d === null || d <= windowDays; }) : bdInfAll;
        const pacCount = pacSubs.filter(ps => !!ps.sc.bdefs_lf).length;
        if (refPac || bdInfWin.length) {
          const primary = (refPac && refPac.sc.bdefs_lf) || bdInfWin[0].sc.bdefs_lf_allegado, series = [];
          if (refPac) { const b = refPac.sc.bdefs_lf; series.push({ idx: 0, label: `Paciente (${refPac.dateStr})`, values: b.dimensions.map(d => Number((d.mean || 0).toFixed(2))), valLabels: b.dimensions.map(d => S.formatNum(d.mean, 2)) }); }
          bdInfWin.forEach(x => { const b = x.sc.bdefs_lf_allegado; series.push({ idx: x.idx, label: `${x.label} (${x.dateStr})`, values: b.dimensions.map(d => Number((d.mean || 0).toFixed(2))), valLabels: b.dimensions.map(d => S.formatNum(d.mean, 2)) }); });
          boxes.push({ title: bdInfWin.length ? `BDEFS-LF — Funciones Ejecutivas · Contraste multi-informante${refPac ? ' (' + refPac.dateStr + ')' : ''}` : `BDEFS-LF — Funciones Ejecutivas por dimensión (${refPac.dateStr})`, svg: C.svgGroupedHorizontalBars(primary.dimensions.map(d => ({ label: d.label })), series, 4, { showLegend: series.length > 1, warnCut: 2.0, alertCut: 2.5, cutoffs: showCutoffs ? [{ value: 2.0, label: 'Moderado (2,0)', color: 'warn' }, { value: 2.5, label: 'Marcado (2,5)', color: 'alert' }] : [] }) });
        }
        if (pacCount >= 2) { boxes.push({ title: 'Evolución longitudinal — BDEFS-LF (Puntaje total · autorreporte)', svg: C.svgLineChart(pacSubs.filter(ps => !!ps.sc.bdefs_lf).map(ps => ({ label: ps.dateStr, value: ps.sc.bdefs_lf.total.sum })), 356, '', showCutoffs ? { value: 222, label: 'Referencia (222)', color: 'warn' } : null) }); }
        return;
      }
      if (sid === 'bfis_lf') {
        const bfInfAll = infSubs.filter(x => x.sc.bfis_lf_allegado), refPac = pickContemporaneousPacSub(pacSubs, bfInfAll, 'bfis_lf', windowDays);
        const bfInfWin = refPac ? bfInfAll.filter(x => { const d = S.daysDiffIso(refPac.dateIso, x.dateIso); return d === null || d <= windowDays; }) : bfInfAll;
        const pacCount = pacSubs.filter(ps => !!ps.sc.bfis_lf).length;
        if (refPac || bfInfWin.length) {
          const primary = (refPac && refPac.sc.bfis_lf) || bfInfWin[0].sc.bfis_lf_allegado, series = [];
          if (refPac) { const b = refPac.sc.bfis_lf; series.push({ idx: 0, label: `Paciente (${refPac.dateStr})`, values: b.domains.map(d => d.value), isNo: b.domains.map(d => d.isNo) }); }
          bfInfWin.forEach(x => { const b = x.sc.bfis_lf_allegado; series.push({ idx: x.idx, label: `${x.label} (${x.dateStr})`, values: b.domains.map(d => d.value), isNo: b.domains.map(d => d.isNo) }); });
          boxes.push({ title: bfInfWin.length ? `BFIS-LF — Deterioro funcional · Contraste multi-informante${refPac ? ' (' + refPac.dateStr + ')' : ''}` : `BFIS-LF — Deterioro funcional por área (${refPac.dateStr})`, svg: C.svgGroupedHorizontalBars(primary.domains.map(d => ({ label: d.name })), series, 9, { showLegend: series.length > 1, cutoffs: showCutoffs ? [{ value: 5, label: 'Moderado (5)', color: 'warn' }, { value: 7, label: 'Grave (7)', color: 'alert' }] : [] }) });
        }
        if (pacCount >= 2) { const pts = pacSubs.filter(ps => ps.sc.bfis_lf && ps.sc.bfis_lf.mean !== null).map(ps => ({ label: ps.dateStr, value: Number(ps.sc.bfis_lf.mean.toFixed(2)) })); if (pts.length >= 2) boxes.push({ title: 'Evolución longitudinal — BFIS-LF (Deterioro medio · autorreporte)', svg: C.svgLineChart(pts, 9, '/9', showCutoffs ? { value: 5, label: 'Moderado (5)', color: 'warn' } : null) }); }
        return;
      }

      const latestPs = getLatestPac(sid), scObj = latestPs ? latestPs.sc[sid] : null;
      if (scObj) {
        if (sid === 'gsq') boxes.push({ title: `GSQ — Perfil Sensorial de Glasgow (${latestPs.dateStr})`, svg: C.svgDivergingButterfly(scObj.modalities, 12, { cutoffVal: showCutoffs ? 7 : null }) });
        else if (sid === 'rmeq' && !scObj.incomplete) boxes.push({ title: `rMEQ — Espectro de Cronotipo Circadiano (${latestPs.dateStr})`, svg: C.svgSpectrumBar(scObj.sum, 4, 25, RMEQ_ZONES, { valLabel: `${scObj.sum}/25` }) });
        else if (sid === 'aq50') boxes.push({ title: `AQ-50 — Dominios del Espectro Autista (${latestPs.dateStr})`, svg: C.svgHorizontalBars(scObj.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/10`, color: s.sum >= 6 ? 'alert' : 'var(--ch-p0)' })), 10, { cutoffs: showCutoffs ? [{ value: 6, label: 'Referencia (6)', color: 'warn' }] : [] }) });
        else if (sid === 'raads_r') boxes.push({ title: `RAADS-R — Dominios (${latestPs.dateStr})`, svg: C.svgHorizontalBars(scObj.subscales.map(s => ({ label: s.label, value: s.pct, valLabel: `${s.sum}/${s.max}`, color: s.sum >= s.cut ? 'alert' : 'var(--ch-p0)' })), 100, { cutoffs: showCutoffs ? [{ value: 30, label: 'Referencia aproximada 30%', color: 'warn' }] : [] }) });
        else if (sid === 'ocir') boxes.push({ title: `OCI-R — Subescalas (${latestPs.dateStr})`, svg: C.svgHorizontalBars(scObj.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/12`, color: s.sum >= 6 ? 'alert' : (s.sum >= 4 ? 'warn' : 'var(--ch-p0)') })), 12, { cutoffs: showCutoffs ? [{ value: 6, label: 'Elevado (6)', color: 'warn' }] : [] }) });
        else if (sid === 'pcl5') boxes.push({ title: `PCL-5 — Clusters (${latestPs.dateStr})`, svg: C.svgHorizontalBars([{ label: 'Puntaje total PCL-5', value: scObj.sum, valLabel: `${scObj.sum}/80`, color: scObj.sum >= 33 ? 'alert' : (scObj.sum >= 20 ? 'warn' : 'var(--ch-p0)') }, ...scObj.clusters.map(c => ({ label: c.label, value: Math.round((c.sum / c.max) * 80), valLabel: `${c.sum}/${c.max}`, color: c.count >= c.req ? 'var(--ch-p0)' : 'muted' }))], 80, { cutoffs: showCutoffs ? [{ value: 33, label: 'Corte (33)', color: 'alert' }] : [] }) });
        else if (sid === 'itq') boxes.push({ title: `ITQ — Clusters CIE-11 (${latestPs.dateStr})`, svg: C.svgHorizontalBars(scObj.clusters.map(c => ({ label: c.label, value: c.sum, valLabel: `${c.sum}/8${c.met ? ' ✓' : ''}`, color: c.met ? 'alert' : 'muted' })), 8, { cutoffs: showCutoffs ? [{ value: 2, label: 'Umbral (2)', color: 'warn' }] : [] }) });
        else if (sid === 'ders_sf') boxes.push({ title: `DERS-SF — Dimensiones de Regulación Emocional (${latestPs.dateStr})`, svg: C.svgHorizontalBars(scObj.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/15`, color: s.sum >= 10 ? 'alert' : (s.sum >= 8 ? 'warn' : 'var(--ch-p0)') })), 15, { cutoffs: showCutoffs ? [{ value: 9, label: 'Elevado (9)', color: 'warn' }] : [] }) });
        else if (sid === 'phq9') addTrans('PHQ-9 (Depresión)', scObj.sum, 27, 5, 10);
        else if (sid === 'gad7') addTrans('GAD-7 (Ansiedad)', scObj.sum, 21, 5, 10);
        else if (sid === 'isi')  addTrans('ISI (Insomnio)', scObj.sum, 28, 8, 15);
        else if (sid === 'ess')  addTrans('Epworth ESS', scObj.sum, 24, 11, 13);
        else if (sid === 'spin') addTrans('SPIN (Ansiedad social)', scObj.sum, 68, 19, 31);
        else if (sid === 'pdss_sr') addTrans('PDSS-SR (Pánico)', scObj.sum, 28, 2, 6);
        else if (sid === 'raads14') addTrans('RAADS-14', scObj.sum, 42, 10, 14);
        else if (sid === 'cat_q') addTrans('CAT-Q (Camuflaje)', scObj.sum, 175, 100, 125);
        else if (sid === 'asrs_v11') addTrans('ASRS v1.1 (Parte A)', scObj.partAShaded, 6, 3, 4);
        else if (sid === 'wurs25') addTrans('WURS-25', scObj.sum, 100, 36, 46);
        else if (sid === 'aci_cds') addTrans('ACI (Núcleo CDS)', scObj.core10.sum, 30, 15, 20);
        else if (sid === 'audit') addTrans('AUDIT (Alcohol)', scObj.sum, 40, 8, 16);
        else if (sid === 'dast10') addTrans('DAST-10 (Sustancias)', scObj.sum, 10, 1, 3);
        else if (sid === 'msi_bpd') addTrans('MSI-BPD', scObj.yesCount, 10, 5, 7);
        else if (sid === 'bes') addTrans('BES (Atracones)', scObj.sum, 46, 18, 27);
        else if (sid === 'salsex') addTrans('PRSexDQ-SALSEX', scObj.sum, 15, 1, 6);
      }
      const ed = EVO[sid];
      if (ed && ed.kind === 'pac') { const pts = []; pacSubs.forEach(ps => { const v = ed.fn(ps.sc); if (v !== null && v !== undefined) pts.push({ label: ps.dateStr, value: v }); }); if (pts.length >= 2) boxes.push({ title: ed.title, svg: C.svgLineChart(pts, ed.max, ed.unit, showCutoffs ? ed.cut : null) }); }
    });

    if (transversalBars.length) {
      const lastPac = pacSubs[pacSubs.length - 1];
      boxes.push({ title: `Resumen transversal de escalas unidimensionales (${lastPac ? lastPac.dateStr : ''} · % del máximo)`, svg: C.svgHorizontalBars(transversalBars, 100, { cutoffs: showCutoffs ? [{ value: 38, label: 'Referencia clínica aproximada', color: 'warn' }] : [] }) });
    }
    if (cgis && cgis.length >= 2) {
      const cgiPts = cgis.filter(c => c.cgi_s).map(c => ({ label: S.formatDateAR(c.fecha), value: Number(c.cgi_s) }));
      if (cgiPts.length >= 2) boxes.push({ title: 'Evolución — Impresión Clínica Global (CGI-S)', svg: C.svgLineChart(cgiPts, 7, '/7', null) });
    }
    return boxes;
  }

  function buildCleanPrintHeader(title, reportCfg) {
    return `<div class="print-header-clean"><h1>${esc(title)}</h1><p>${esc([reportCfg.clinicianName, reportCfg.clinicianSubtitle, reportCfg.matricula].filter(Boolean).join(' · '))}</p></div>`;
  }
  function buildSignatureBlock(reportCfg, signatureImg, useDigitalSig) {
    const showImg = !!useDigitalSig && !!signatureImg;
    return `<div class="print-sig-row"><div class="print-sig-box ${showImg ? 'has-digital-sig' : 'manual-sig-space'}">${showImg ? `<img src="${signatureImg}" alt="Firma y sello" class="print-sig-img">` : '<div class="print-sig-blank-area"></div>'}<div class="print-sig-line"><strong>${esc(reportCfg.clinicianName || 'Pablo Fleitas Rumak')}</strong>${reportCfg.clinicianSubtitle ? `<div>${esc(reportCfg.clinicianSubtitle)}</div>` : ''}${reportCfg.matricula ? `<div>${esc(reportCfg.matricula)}</div>` : ''}</div></div></div>`;
  }
  function wrapPrintFrame(innerHtml) { return `<table class="print-sheet-frame"><thead><tr><td class="print-margin-top"></td></tr></thead><tbody><tr><td class="print-sheet-body">${innerHtml}</td></tr></tbody><tfoot><tr><td class="print-margin-bottom"></td></tr></tfoot></table>`; }
  function buildMetaDatesLine(evCtx) {
    const S = window.AppScoring, parts = [];
    if (evCtx.pacSubs.length) parts.push(`Autorreporte: ${evCtx.pacSubs.map(x => x.dateStr).join(', ')}`);
    if (evCtx.ents.length) parts.push(`En consulta: ${Array.from(new Set(evCtx.ents.map(e => S.formatDateAR(e.fecha)))).join(', ')}`);
    if (evCtx.infSubs.length) parts.push(`Allegados: ${evCtx.infSubs.length}`);
    return parts.join(' · ') || 'Sin fechas registradas';
  }

  function buildPlainTextReport(ctx, evCtx, opts) {
    const S = window.AppScoring, { patient, displayName } = ctx;
    const patLabel = opts.hideRealName ? patient.paciente_id : (displayName !== patient.paciente_id ? `${displayName} (${patient.paciente_id})` : patient.paciente_id);
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento), methodTxt = buildMethodNote(evCtx, opts.reportCfg), blocks = buildModalityBlocks(evCtx);
    const lines = [(opts.reportCfg.hcTitle || 'INFORME DE EVALUACIÓN PSICOMÉTRICA').toUpperCase(), [opts.reportCfg.clinicianName, opts.reportCfg.clinicianSubtitle, opts.reportCfg.matricula].filter(Boolean).join(' · '), `${evCtx.pf.Pac}: ${patLabel} | Edad: ${age !== null ? age + ' años' : 'sin dato'} | Baremo: ${patient.baremo_bdefs || patient.sexo || 'Combinado'}`, ''];
    if (opts.includeAlertBox && evCtx.alerts.length) lines.push('ALERTAS DE SEGURIDAD:', ...evCtx.alerts.map(a => '• ' + a), '');
    if (opts.narrative) lines.push(opts.narrative, '');
    const bTxt = renderModalityBulletsPlain(blocks);
    if (bTxt) lines.push('RESULTADOS POR MODALIDAD E INSTRUMENTO:', bTxt, '');
    if (opts.notes) lines.push('OBSERVACIONES CLÍNICAS:', opts.notes, '');
    if (methodTxt) lines.push(methodTxt);
    return lines.join('\n');
  }

  function buildUnifiedPrintHtml(ctx, evCtx, opts) {
    const S = window.AppScoring, { patient, displayName } = ctx;
    const patLabel = opts.hideRealName ? patient.paciente_id : (displayName !== patient.paciente_id ? `${displayName} (${patient.paciente_id})` : patient.paciente_id);
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento);
    const title = opts.isExternal ? (opts.reportCfg.pacTitle || 'Informe de Devolución Clínica e Interconsulta') : (opts.reportCfg.hcTitle || 'Informe de Evaluación Psicométrica');
    const bulletsHtml = renderModalityBulletsHtml(buildModalityBlocks(evCtx));
    const charts = opts.includeCharts ? buildChartsForPrint(evCtx, opts.showCutoffs) : [];
    const miniTablesHtml = opts.includeSubscales ? buildSubscaleMiniTablesHtml(evCtx) : '';
    const methodTxt = buildMethodNote(evCtx, opts.reportCfg);
    const chartsHeading = evCtx.isLongitudinal ? 'Evolución y gráficos psicométricos' : 'Gráficos psicométricos';
    const inner = `
      ${buildCleanPrintHeader(title, opts.reportCfg)}
      <div class="print-meta">
        <div><strong>${esc(evCtx.pf.Pac)}:</strong> ${esc(patLabel)}${age !== null ? ` · <strong>Edad:</strong> ${age} años` : ''}${!opts.isExternal ? ` · <strong>Baremo:</strong> ${esc(patient.baremo_bdefs || patient.sexo || 'Combinado')}` : ''}</div>
        <div><strong>Evaluaciones:</strong> ${esc(buildMetaDatesLine(evCtx))}</div>
      </div>
      ${opts.includeAlertBox && evCtx.alerts.length ? `<div class="print-alert-box"><strong>ALERTAS PRIORITARIAS DE SEGURIDAD:</strong><ul style="margin:4px 0 0;padding-left:18px;">${evCtx.alerts.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
      ${opts.narrative ? `<div class="print-section"><h2>${evCtx.isLongitudinal ? 'Síntesis clínica y evolución psicométrica' : 'Síntesis de la evaluación psicométrica'}</h2><div class="print-narrative">${esc(opts.narrative)}</div></div>` : ''}
      ${bulletsHtml ? `<div class="print-section"><h2>Resultados por modalidad e instrumento</h2>${bulletsHtml}</div>` : ''}
      ${miniTablesHtml && !opts.subscalesOnNewPage ? `<div class="print-section"><h2>Desglose por subescalas y dimensiones</h2>${miniTablesHtml}</div>` : ''}
      ${charts.length ? `<div class="print-section print-charts-section"><h2>${esc(chartsHeading)}</h2><div class="print-charts-stack">${charts.map(b => `<div class="print-chart-box full-span"><div class="print-chart-title">${esc(b.title)}</div>${b.svg}</div>`).join('')}</div></div>` : ''}
      ${opts.notes ? `<div class="print-section"><h2>${opts.isExternal ? 'Consideraciones clínicas y plan de seguimiento' : 'Observaciones clínicas'}</h2><div class="print-narrative">${esc(opts.notes)}</div></div>` : ''}
      ${methodTxt ? `<p class="print-method-note">${esc(methodTxt)}</p>` : ''}
      ${buildSignatureBlock(opts.reportCfg, ctx.signatureImg, opts.useDigitalSig)}
      ${miniTablesHtml && opts.subscalesOnNewPage ? `<div class="print-page-break"></div>${buildCleanPrintHeader('Anexo — Desglose por Subescalas y Dimensiones', opts.reportCfg)}<div class="print-meta"><div><strong>${esc(evCtx.pf.Pac)}:</strong> ${esc(patLabel)}${age !== null ? ` · ${age} años` : ''}</div><div><strong>Evaluaciones:</strong> ${esc(buildMetaDatesLine(evCtx))}</div></div><div class="print-section"><h2>Desglose por subescalas y dimensiones</h2>${miniTablesHtml}</div>` : ''}`;
    return wrapPrintFrame(inner);
  }

  function confirmAlertBoxDecision(alerts, onDecision) {
    const m = window.AppRegistry.createModal({});
    m.el.innerHTML = `
      <div class="modal-card" style="max-width:540px;">
        <div class="card-header" style="margin-bottom:8px;"><h3 class="card-title">Alertas prioritarias de seguridad detectadas</h3><button type="button" class="btn btn-sm btn-ghost" id="ac-x">✕</button></div>
        <div class="alert-banner alert-danger" style="font-size:0.84rem;"><strong>Se detectaron los siguientes indicadores en las evaluaciones seleccionadas:</strong><ul style="margin:6px 0 0;padding-left:18px;">${alerts.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>
        <p class="small muted" style="line-height:1.45;">Para preservar la integridad clínica del registro, estos indicadores permanecerán consignados dentro de la línea de su escala correspondiente. Elegí cómo querés presentarlos en este documento:</p>
        <div class="modal-actions" style="flex-direction:column;align-items:stretch;gap:8px;margin-top:14px;">
          <button type="button" class="btn btn-primary" id="ac-with">Incluir recuadro destacado de alertas al inicio</button>
          <button type="button" class="btn" id="ac-without">Sin recuadro destacado (solo dentro del resultado de la escala)</button>
          <button type="button" class="btn btn-ghost" id="ac-cancel">Cancelar y revisar escalas</button>
        </div>
      </div>`;
    m.el.querySelector('#ac-x').addEventListener('click', m.close);
    m.el.querySelector('#ac-cancel').addEventListener('click', m.close);
    m.el.querySelector('#ac-with').addEventListener('click', () => { m.close(); onDecision(true); });
    m.el.querySelector('#ac-without').addEventListener('click', () => { m.close(); onDecision(false); });
  }

  function openExportModal(ctx, showToast) {
    const S = window.AppScoring, API = window.AppAPI, { patient, displayName, vaultUnlocked } = ctx;
    const reportCfg = ctx.reportConfig || API.getReportConfig();
    const signatureImg = ctx.signatureImg !== undefined ? ctx.signatureImg : API.getSignatureLocal();
    const hasRealName = vaultUnlocked && displayName !== patient.paciente_id;
    const allPacSubs = (ctx.allPacSubs || (ctx.submission ? [ctx.submission] : [])).slice().sort((a, b) => String(a.fecha_envio).localeCompare(String(b.fecha_envio)));
    const allInfSubs = S.sortInformantSubmissions(ctx.informantSubmissions || []);
    const allEnts = (ctx.interviews || []).slice().sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
    const hasCgis = Array.isArray(ctx.cgis) && ctx.cgis.length > 0;

    let mode = 'hc', hideRealName = false;
    let selPacTokens = allPacSubs.map(s => s.token), selInfTokens = allInfSubs.map(s => String(s.sub_token || s.token));
    let selEntIdsHc = allEnts.map(e => e.entrevista_id), selEntIdsPac = allEnts.filter(e => e.instrumento_id !== 'cssrs').map(e => e.entrevista_id);
    let includeCgiHc = hasCgis, includeCgiPac = false, scaleOrder = (reportCfg.scaleOrder || API.DEFAULT_SCALE_ORDER).slice();

    const getPresentScaleIds = forMode => {
      const m = forMode || mode, set = new Set();
      allPacSubs.filter(s => selPacTokens.indexOf(s.token) !== -1).forEach(s => Object.keys(S.scoreSubmission(s)).forEach(k => { if (META_MAP[k]) set.add(k); }));
      allInfSubs.filter(s => selInfTokens.indexOf(String(s.sub_token || s.token)) !== -1).forEach(s => Object.keys(S.scoreSubmission(s)).forEach(k => { const b = k.replace('_allegado', ''); if (META_MAP[b]) set.add(b); }));
      const aEnt = m === 'hc' ? selEntIdsHc : selEntIdsPac;
      allEnts.filter(e => aEnt.indexOf(e.entrevista_id) !== -1).forEach(e => { if (META_MAP[e.instrumento_id]) set.add(e.instrumento_id); });
      return sortIdsByOrder(Array.from(set), scaleOrder);
    };
    const allPossibleIds = (() => {
      const s = new Set();
      allPacSubs.forEach(x => Object.keys(S.scoreSubmission(x)).forEach(k => { if (META_MAP[k]) s.add(k); }));
      allInfSubs.forEach(x => Object.keys(S.scoreSubmission(x)).forEach(k => { const b = k.replace('_allegado', ''); if (META_MAP[b]) s.add(b); }));
      allEnts.forEach(e => { if (META_MAP[e.instrumento_id]) s.add(e.instrumento_id); });
      return sortIdsByOrder(Array.from(s), scaleOrder);
    })();
    let chosenHcScales = allPossibleIds.slice(), chosenPacScales = allPossibleIds.filter(id => !(META_MAP[id] && META_MAP[id].defaultOffPatient));
    let includeCharts = true, showCutoffs = true, includeSubscales = true, subscalesOnNewPage = true;
    let useDigitalSig = reportCfg.useSignatureImage !== false && !!signatureImg, extraNotesHc = '', extraNotesPac = '';

    const curEvCtx = fm => buildEvolutionContext(ctx, selPacTokens, selInfTokens, fm === 'hc' ? selEntIdsHc : selEntIdsPac, fm === 'hc' ? chosenHcScales : chosenPacScales, scaleOrder, fm === 'hc' ? includeCgiHc : includeCgiPac);
    let hcNarrativeCache = buildUnifiedNarrative(ctx, curEvCtx('hc'), reportCfg, false);
    let pacNarrativeCache = buildUnifiedNarrative(ctx, curEvCtx('paciente'), reportCfg, true);

    const mWrap = window.AppRegistry.createModal({}), modal = mWrap.el;
    const refreshNarratives = () => { hcNarrativeCache = buildUnifiedNarrative(ctx, curEvCtx('hc'), reportCfg, false); pacNarrativeCache = buildUnifiedNarrative(ctx, curEvCtx('paciente'), reportCfg, true); };

    function render(keepOpenSection) {
      const presentIds = getPresentScaleIds(mode), activeChosen = mode === 'hc' ? chosenHcScales : chosenPacScales;
      const activeEntIds = mode === 'hc' ? selEntIdsHc : selEntIdsPac, activeCgi = mode === 'hc' ? includeCgiHc : includeCgiPac;
      const evPreview = curEvCtx(mode);
      const evalBadgeTxt = [allPacSubs.length ? `${selPacTokens.length} paciente` : '', allInfSubs.length ? `${selInfTokens.length} allegados` : '', allEnts.length ? `${activeEntIds.length} en consulta` : ''].filter(Boolean).join(' · ') || 'Sin evaluaciones';

      modal.innerHTML = `
        <div class="modal-card modal-card-sticky-foot" style="max-width:760px;">
          <div class="modal-sticky-head">
            <div class="card-header" style="margin-bottom:8px;">
              <h3 class="card-title">Generar informe — ${esc(hideRealName ? patient.paciente_id : displayName)}</h3>
              <button type="button" class="btn btn-sm btn-ghost" id="exp-x">✕</button>
            </div>
            <div class="subtabs-bar" role="tablist">
              <button type="button" class="subtab-btn ${mode === 'hc' ? 'active' : ''}" id="exp-mode-hc">Historia Clínica</button>
              <button type="button" class="subtab-btn ${mode === 'paciente' ? 'active' : ''}" id="exp-mode-pac">Para el paciente / Interconsulta</button>
            </div>
          </div>
          <div class="modal-scroll-body">
            ${evPreview.alerts.length ? `<div class="alert-banner alert-danger" style="font-size:0.82rem;margin-bottom:10px;"><strong>${evPreview.alerts.length} alerta(s) de seguridad detectada(s)</strong> en las evaluaciones seleccionadas. Al generar podrás confirmar si incluir el recuadro destacado al inicio.</div>` : ''}
            <div class="report-opts-strip">
              ${hasRealName ? `<label class="report-opt-chk"><input type="checkbox" id="exp-hide-name" ${hideRealName ? 'checked' : ''}><span>Ocultar nombre real (usar solo código)</span></label>` : ''}
              <label class="report-opt-chk"><input type="checkbox" id="exp-charts" ${includeCharts ? 'checked' : ''}><span>Incluir gráficos psicométricos</span></label>
              <label class="report-opt-chk"><input type="checkbox" id="exp-cutoffs" ${showCutoffs ? 'checked' : ''} ${!includeCharts ? 'disabled' : ''}><span>Mostrar puntos de corte</span></label>
              <label class="report-opt-chk"><input type="checkbox" id="exp-subscales" ${includeSubscales ? 'checked' : ''}><span>Incluir desglose por subescalas</span></label>
              ${mode === 'paciente' ? `<label class="report-opt-chk"><input type="checkbox" id="exp-sub-break" ${subscalesOnNewPage ? 'checked' : ''} ${!includeSubscales ? 'disabled' : ''}><span>Desglose en anexo aparte</span></label>` : ''}
              ${hasCgis ? `<label class="report-opt-chk"><input type="checkbox" id="exp-cgi" ${activeCgi ? 'checked' : ''}><span>Incluir CGI</span></label>` : ''}
              ${signatureImg ? `<label class="report-opt-chk"><input type="checkbox" id="exp-dig-sig" ${useDigitalSig ? 'checked' : ''}><span>Insertar firma y sello digital</span></label>` : ''}
            </div>
            <div class="report-collapsibles">
              <details class="report-coll-box" ${keepOpenSection === 'dates' ? 'open' : ''}>
                <summary><span>Evaluaciones incluidas</span><span class="badge badge-primary">${esc(evalBadgeTxt)}</span></summary>
                <div class="report-coll-body">
                  ${allEnts.length ? `<div class="small muted" style="font-weight:700;margin-bottom:4px;">Heteroadministradas (en consulta)</div><div class="report-check-grid">${allEnts.map(e => `<label class="report-opt-chk"><input type="checkbox" data-rep-ent="${esc(e.entrevista_id)}" ${activeEntIds.indexOf(e.entrevista_id) !== -1 ? 'checked' : ''}><span>${esc((META_MAP[e.instrumento_id] && META_MAP[e.instrumento_id].name.split(' (')[0]) || e.instrumento_id.toUpperCase())} (${S.formatDateAR(e.fecha)})</span></label>`).join('')}</div>` : ''}
                  ${allPacSubs.length ? `<div class="small muted" style="font-weight:700;margin:${allEnts.length ? '8px' : '0'} 0 4px;">Autoadministradas (paciente)</div><div class="report-check-grid">${allPacSubs.map(s => `<label class="report-opt-chk"><input type="checkbox" data-rep-pac="${esc(s.token)}" ${selPacTokens.indexOf(s.token) !== -1 ? 'checked' : ''}><span>${S.formatDateAR(s.fecha_envio)} (${Object.keys(s.respuestas || {}).length} escalas)</span></label>`).join('')}</div>` : ''}
                  ${allInfSubs.length ? `<div class="small muted" style="font-weight:700;margin:8px 0 4px;">Heteroinformes (allegados)</div><div class="report-check-grid">${allInfSubs.map(s => { const k = String(s.sub_token || s.token); return `<label class="report-opt-chk"><input type="checkbox" data-rep-inf="${esc(k)}" ${selInfTokens.indexOf(k) !== -1 ? 'checked' : ''}><span>${esc(s.vinculo || 'Allegado')} (${S.formatDateAR(s.fecha_envio)})</span></label>`; }).join('')}</div>` : ''}
                </div>
              </details>
              <details class="report-coll-box" ${keepOpenSection === 'scales' ? 'open' : ''}>
                <summary><span>Escalas e instrumentos incluidos</span><span class="badge badge-primary">${presentIds.filter(id => activeChosen.indexOf(id) !== -1).length} de ${presentIds.length}</span></summary>
                <div class="report-coll-body"><div class="report-check-grid">${presentIds.map(id => { const m = META_MAP[id] || { name: id, modality: 'auto' }; return `<label class="report-opt-chk"><input type="checkbox" data-rep-sc="${esc(id)}" ${activeChosen.indexOf(id) !== -1 ? 'checked' : ''}><span>${esc(m.name)}${m.modality === 'hetero' ? '<span class="small muted"> · Heteroadministrada</span>' : ''}</span></label>`; }).join('')}</div></div>
              </details>
              <details class="report-coll-box" ${keepOpenSection === 'order' ? 'open' : ''}>
                <summary><span>Orden de escalas</span><span class="small muted">Jerarquía clínica (Ghaemi)</span></summary>
                <div class="report-coll-body">
                  <div class="order-editor-list" style="max-height:220px;overflow-y:auto;">${presentIds.map((id, idx) => { const m = META_MAP[id] || { name: id, modality: 'auto' }; return `<div class="order-editor-row"><span class="order-idx">${idx + 1}.</span><span class="order-label">${esc(m.name)} ${m.modality === 'hetero' ? '<span class="badge-consult" style="margin-left:4px;">En consulta</span>' : ''}</span><div style="display:flex;gap:4px;"><button type="button" class="btn btn-sm" data-mord-id="${esc(id)}" data-mord-dir="-1" ${idx === 0 ? 'disabled' : ''}>↑</button><button type="button" class="btn btn-sm" data-mord-id="${esc(id)}" data-mord-dir="1" ${idx === presentIds.length - 1 ? 'disabled' : ''}>↓</button></div></div>`; }).join('')}</div>
                  <div style="display:flex;justify-content:flex-end;margin-top:8px;"><button type="button" class="btn btn-sm" id="exp-save-order">Guardar como orden predeterminado</button></div>
                </div>
              </details>
            </div>
            <div class="field" style="margin-top:10px;"><label>Síntesis narrativa (editable · tercera persona formal)</label><textarea id="exp-narrative" class="textarea" rows="6">${esc(mode === 'hc' ? hcNarrativeCache : pacNarrativeCache)}</textarea></div>
            <div class="field" style="margin-bottom:4px;"><label>${mode === 'hc' ? 'Observaciones e impresión clínica (opcional)' : 'Consideraciones clínicas y plan de seguimiento (opcional)'}</label><textarea id="exp-notes" class="textarea" rows="2" placeholder="${mode === 'hc' ? 'Impresión diagnóstica clínica, diagnóstico diferencial, plan terapéutico...' : 'Objetivos, indicaciones o comentarios para interconsulta...'}">${esc(mode === 'hc' ? extraNotesHc : extraNotesPac)}</textarea></div>
          </div>
          <div class="modal-sticky-foot">
            <button type="button" class="btn" id="exp-cancel">Cancelar</button>
            ${mode === 'hc' ? '<button type="button" class="btn btn-accent" id="exp-copy-hc">Copiar texto para HC</button>' : ''}
            <button type="button" class="btn btn-primary" id="exp-print-pdf">${mode === 'hc' ? 'Generar PDF Historia Clínica' : 'Generar PDF Paciente / Interconsulta'}</button>
          </div>
        </div>`;

      modal.querySelector('#exp-x').addEventListener('click', mWrap.close);
      modal.querySelector('#exp-cancel').addEventListener('click', mWrap.close);
      modal.querySelector('#exp-mode-hc').addEventListener('click', () => { mode = 'hc'; render(); });
      modal.querySelector('#exp-mode-pac').addEventListener('click', () => { mode = 'paciente'; render(); });
      const narEl = modal.querySelector('#exp-narrative'), notesEl = modal.querySelector('#exp-notes');
      narEl.addEventListener('input', () => { if (mode === 'hc') hcNarrativeCache = narEl.value; else pacNarrativeCache = narEl.value; });
      notesEl.addEventListener('input', () => { if (mode === 'hc') extraNotesHc = notesEl.value; else extraNotesPac = notesEl.value; });
      const hn = modal.querySelector('#exp-hide-name'); if (hn) hn.addEventListener('change', () => { hideRealName = hn.checked; render(); });
      const ch = modal.querySelector('#exp-charts');    if (ch) ch.addEventListener('change', () => { includeCharts = ch.checked; render(); });
      const co = modal.querySelector('#exp-cutoffs');   if (co) co.addEventListener('change', () => { showCutoffs = co.checked; });
      const sb = modal.querySelector('#exp-subscales'); if (sb) sb.addEventListener('change', () => { includeSubscales = sb.checked; render(); });
      const br = modal.querySelector('#exp-sub-break'); if (br) br.addEventListener('change', () => { subscalesOnNewPage = br.checked; });
      const cg = modal.querySelector('#exp-cgi');       if (cg) cg.addEventListener('change', () => { if (mode === 'hc') includeCgiHc = cg.checked; else includeCgiPac = cg.checked; });
      const ds = modal.querySelector('#exp-dig-sig');   if (ds) ds.addEventListener('change', () => { useDigitalSig = ds.checked; });
      modal.querySelectorAll('[data-rep-pac]').forEach(cb => cb.addEventListener('change', () => { const t = cb.getAttribute('data-rep-pac'); selPacTokens = cb.checked ? Array.from(new Set([...selPacTokens, t])) : selPacTokens.filter(x => x !== t); refreshNarratives(); render('dates'); }));
      modal.querySelectorAll('[data-rep-inf]').forEach(cb => cb.addEventListener('change', () => { const k = cb.getAttribute('data-rep-inf'); selInfTokens = cb.checked ? Array.from(new Set([...selInfTokens, k])) : selInfTokens.filter(x => x !== k); refreshNarratives(); render('dates'); }));
      modal.querySelectorAll('[data-rep-ent]').forEach(cb => cb.addEventListener('change', () => {
        const id = cb.getAttribute('data-rep-ent'), ev = allEnts.find(e => e.entrevista_id === id);
        if (mode === 'hc') { selEntIdsHc = cb.checked ? Array.from(new Set([...selEntIdsHc, id])) : selEntIdsHc.filter(x => x !== id); if (cb.checked && ev && chosenHcScales.indexOf(ev.instrumento_id) === -1) chosenHcScales.push(ev.instrumento_id); }
        else { selEntIdsPac = cb.checked ? Array.from(new Set([...selEntIdsPac, id])) : selEntIdsPac.filter(x => x !== id); if (cb.checked && ev && chosenPacScales.indexOf(ev.instrumento_id) === -1) chosenPacScales.push(ev.instrumento_id); }
        refreshNarratives(); render('dates');
      }));
      modal.querySelectorAll('[data-rep-sc]').forEach(cb => cb.addEventListener('change', () => {
        const id = cb.getAttribute('data-rep-sc');
        if (mode === 'hc') chosenHcScales = cb.checked ? Array.from(new Set([...chosenHcScales, id])) : chosenHcScales.filter(x => x !== id);
        else chosenPacScales = cb.checked ? Array.from(new Set([...chosenPacScales, id])) : chosenPacScales.filter(x => x !== id);
        refreshNarratives(); render('scales');
      }));
      modal.querySelectorAll('[data-mord-id]').forEach(btn => btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-mord-id'), dir = Number(btn.getAttribute('data-mord-dir')), vis = getPresentScaleIds(mode), vi = vis.indexOf(id), vt = vi + dir;
        if (vi < 0 || vt < 0 || vt >= vis.length) return;
        const i1 = scaleOrder.indexOf(id), i2 = scaleOrder.indexOf(vis[vt]);
        if (i1 >= 0 && i2 >= 0) { const tmp = scaleOrder[i1]; scaleOrder[i1] = scaleOrder[i2]; scaleOrder[i2] = tmp; }
        refreshNarratives(); render('order');
      }));
      const bSaveOrd = modal.querySelector('#exp-save-order');
      if (bSaveOrd) bSaveOrd.addEventListener('click', async () => {
        const nextCfg = API.saveReportConfigLocal({ scaleOrder });
        try { await API.clinicianSaveReportConfig(nextCfg); showToast('Orden predeterminado guardado.'); } catch (e) { showToast('Orden guardado en este dispositivo.'); }
      });
      const runWithAlertCheck = (ev, actionFn) => { if (ev.alerts.length) confirmAlertBoxDecision(ev.alerts, actionFn); else actionFn(false); };
      const bCopyHc = modal.querySelector('#exp-copy-hc');
      if (bCopyHc) bCopyHc.addEventListener('click', () => {
        const ev = curEvCtx('hc');
        runWithAlertCheck(ev, includeAlertBox => API.copyText(buildPlainTextReport(ctx, ev, { hideRealName, includeAlertBox, narrative: narEl.value.trim(), notes: notesEl.value.trim(), reportCfg })).then(() => showToast('Informe copiado para Historia Clínica.')));
      });
      modal.querySelector('#exp-print-pdf').addEventListener('click', () => {
        const ev = curEvCtx(mode);
        runWithAlertCheck(ev, includeAlertBox => {
          document.getElementById('print-report').innerHTML = buildUnifiedPrintHtml(ctx, ev, { isExternal: mode === 'paciente', hideRealName, includeCharts, showCutoffs, includeSubscales, subscalesOnNewPage: mode === 'paciente' && subscalesOnNewPage, includeAlertBox, useDigitalSig, narrative: narEl.value.trim(), notes: notesEl.value.trim(), reportCfg });
          mWrap.close();
          setTimeout(() => window.print(), 140);
        });
      });
    }
    render();
  }

  return { openExportModal, SCALE_META };
})();
