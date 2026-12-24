/**
 * Escalas Clínicas — Generación de Informes Evolutivos A4 y Texto para HC (v1.7.0)
 * - Modal "Generar informe" (Historia Clínica / Para el paciente) con pie fijo sin scroll para imprimir.
 * - Selector colapsable de Fechas (multifecha evolutiva), Escalas incluidas y Orden clínico editable (↑/↓).
 * - Casilla "Ocultar nombre real (usar solo código)" para ateneos y supervisiones.
 * - Encabezado limpio editable (sin "Dr.", sin URL ni fecha/hora del navegador, sin "Escalas Clínicas - Consultorio").
 * - Todos los gráficos a ancho completo de página (1 columna), BDEFS-LF en horizontal y puntos de corte visibles.
 * - Anexo técnico ordenado un concepto por fila; firma/sello digital o espacio amplio de ~4 cm;
 *   nota metodológica siempre en párrafo aparte.
 */
window.AppReports = (function () {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  const SCALE_META = [
    { id: 'asrs_v11',       name: 'ASRS v1.1 (Tamizaje TDAH)',             group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'wurs25',         name: 'WURS-25 (Antecedentes infantiles)',     group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'baars_infancia', name: 'BAARS-IV Infancia (5–12 años)',         group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'baars_actual',   name: 'BAARS-IV Actual + SCT',                 group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'aci_cds',        name: 'ACI (Desconexión Cognitiva / CDS)',     group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'bdefs_lf',       name: 'BDEFS-LF (Funciones Ejecutivas)',       group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'bfis_lf',        name: 'BFIS-LF (Impacto Funcional)',           group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'raads14',        name: 'RAADS-14 Screen (Espectro autista)',    group: 'Espectro autista (TEA / CEA)', sensitive: false },
    { id: 'aq50',           name: 'AQ-50 (Cociente Espectro Autista)',     group: 'Espectro autista (TEA / CEA)', sensitive: false },
    { id: 'raads_r',        name: 'RAADS-R (Escala Ritvo Revisada)',       group: 'Espectro autista (TEA / CEA)', sensitive: false },
    { id: 'cat_q',          name: 'CAT-Q (Camuflaje social)',              group: 'Espectro autista (TEA / CEA)', sensitive: false },
    { id: 'gsq',            name: 'GSQ (Perfil Sensorial de Glasgow)',     group: 'Espectro autista (TEA / CEA)', sensitive: false },
    { id: 'mdq',            name: 'MDQ (Trastornos del Ánimo)',            group: 'Ánimo y Espectro Bipolar', sensitive: true },
    { id: 'hcl32',          name: 'HCL-32 (Hipomanía)',                    group: 'Ánimo y Espectro Bipolar', sensitive: true },
    { id: 'bsds',           name: 'BSDS (Espectro Bipolar)',               group: 'Ánimo y Espectro Bipolar', sensitive: true },
    { id: 'phq9',           name: 'PHQ-9 (Estado de ánimo depresivo)',     group: 'Ánimo y Espectro Bipolar', sensitive: false },
    { id: 'gad7',           name: 'GAD-7 (Ansiedad generalizada)',         group: 'Ansiedad y TOC', sensitive: false },
    { id: 'spin',           name: 'SPIN (Ansiedad social)',                group: 'Ansiedad y TOC', sensitive: false },
    { id: 'pdss_sr',        name: 'PDSS-SR (Pánico y agorafobia)',         group: 'Ansiedad y TOC', sensitive: false },
    { id: 'ocir',           name: 'OCI-R (Síntomas obsesivo-compulsivos)', group: 'Ansiedad y TOC', sensitive: false },
    { id: 'isi',            name: 'ISI (Gravedad del insomnio)',           group: 'Sueño y Cronotipo', sensitive: false },
    { id: 'rmeq',           name: 'rMEQ (Cronotipo circadiano)',           group: 'Sueño y Cronotipo', sensitive: false },
    { id: 'ess',            name: 'Epworth ESS (Somnolencia diurna)',      group: 'Sueño y Cronotipo', sensitive: false },
    { id: 'pcl5',           name: 'PCL-5 (Estrés postraumático)',          group: 'Trauma y Regulación Emocional', sensitive: true },
    { id: 'itq',            name: 'ITQ (Trauma CIE-11)',                   group: 'Trauma y Regulación Emocional', sensitive: true },
    { id: 'ders_sf',        name: 'DERS-SF (Regulación emocional)',        group: 'Trauma y Regulación Emocional', sensitive: false },
    { id: 'msi_bpd',        name: 'MSI-BPD (Tamizaje TLP)',                group: 'Tamizajes Diferenciales', sensitive: true },
    { id: 'audit',          name: 'AUDIT (Consumo de alcohol)',            group: 'Tamizajes Diferenciales', sensitive: false },
    { id: 'dast10',         name: 'DAST-10 (Consumo de sustancias)',       group: 'Tamizajes Diferenciales', sensitive: true },
    { id: 'bes',            name: 'BES (Conducta alimentaria / atracones)',group: 'Tamizajes Diferenciales', sensitive: false },
    { id: 'who5',           name: 'WHO-5 (Índice de Bienestar OMS)',       group: 'Seguimiento Farmacológico y Bienestar', sensitive: false },
    { id: 'fibser',         name: 'FIBSER (Tolerabilidad medicación)',     group: 'Seguimiento Farmacológico y Bienestar', sensitive: false },
    { id: 'salsex',         name: 'PRSexDQ-SALSEX (Esfera sexual)',        group: 'Seguimiento Farmacológico y Bienestar', sensitive: false }
  ];
  const META_MAP = {};
  SCALE_META.forEach(m => { META_MAP[m.id] = m; });

  function getScaleShortScore(sid, scObj) {
    const S = window.AppScoring;
    if (!scObj) return '—';
    switch (sid) {
      case 'asrs_v11':       return `Parte A ${scObj.partAShaded}/6 (Tot. ${scObj.total.sum}/72)`;
      case 'wurs25':         return `${scObj.sum}/100`;
      case 'baars_infancia': return `Inat. ${scObj.inat.count3}/9 · H/I ${scObj.hi.count3}/9`;
      case 'baars_actual':   return `Inat. ${scObj.inat.count3}/9 · H/I ${scObj.hi.count3}/9 · SCT ${scObj.sct.count3}/9`;
      case 'aci_cds':        return `${scObj.core10.sum}/30`;
      case 'bdefs_lf':       return `${scObj.total.sum}/356 (media ${S.formatNum(scObj.total.mean, 2)})`;
      case 'bfis_lf':        return `Media ${S.formatNum(scObj.mean, 2)}/9 (${scObj.relCount} áreas ≥5)`;
      case 'raads14':        return `${scObj.sum}/42`;
      case 'aq50':           return `${scObj.sum}/50`;
      case 'raads_r':        return `${scObj.sum}/240`;
      case 'cat_q':          return `${scObj.sum}/175`;
      case 'gsq':            return `${scObj.sum}/168`;
      case 'mdq':            return `${scObj.yesCount}/13 Sí`;
      case 'hcl32':          return `${scObj.yesCount}/32 Sí`;
      case 'bsds':           return `${scObj.sum}/25`;
      case 'phq9':           return `${scObj.sum}/27`;
      case 'gad7':           return `${scObj.sum}/21`;
      case 'spin':           return `${scObj.sum}/68`;
      case 'pdss_sr':        return `${scObj.sum}/28`;
      case 'ocir':           return `${scObj.sum}/72`;
      case 'isi':            return `${scObj.sum}/28`;
      case 'rmeq':           return `${scObj.sum}/25 (${scObj.category})`;
      case 'ess':            return `${scObj.sum}/24`;
      case 'pcl5':           return `${scObj.sum}/80`;
      case 'itq':            return `TEPT ${scObj.ptsdSym}/24 · DSO ${scObj.dsoSym}/24`;
      case 'ders_sf':        return `${scObj.sum}/90`;
      case 'msi_bpd':        return `${scObj.yesCount}/10 Sí`;
      case 'audit':          return `${scObj.sum}/40 (AUDIT-C ${scObj.auditC}/12)`;
      case 'dast10':         return `${scObj.sum}/10`;
      case 'bes':            return `${scObj.sum}/46`;
      case 'who5':           return `${scObj.pct}%`;
      case 'fibser':         return `Carga ${scObj.burden}/6`;
      case 'salsex':         return `${scObj.sum}/15`;
      default:               return 'Registrado';
    }
  }

  /**
   * Devuelve filas individuales (un concepto por fila) para el Anexo Técnico / Tabla detallada.
   */
  function getAnnexConceptRows(sid, scObj) {
    const S = window.AppScoring, meta = META_MAP[sid] || { name: sid };
    const rows = [];
    if (!scObj) return rows;
    const baseState = scObj.resultado || scObj.levelLabel || scObj.band || '';
    rows.push({ concepto: meta.name, valor: getScaleShortScore(sid, scObj), interpretacion: baseState, isMain: true });
    if (sid === 'baars_infancia') {
      rows.push({ concepto: '  · Inatención infancia', valor: `${scObj.inat.count3}/9 (bruto ${scObj.inat.sum}/36)`, interpretacion: scObj.inat.count3 >= 6 ? 'Umbral infantil (≥6)' : (scObj.inat.count3 >= 3 ? 'Criterio B (≥3)' : 'Negativo') });
      rows.push({ concepto: '  · Hiperactividad-Impulsividad infancia', valor: `${scObj.hi.count3}/9 (bruto ${scObj.hi.sum}/36)`, interpretacion: scObj.hi.count3 >= 6 ? 'Umbral infantil (≥6)' : (scObj.hi.count3 >= 3 ? 'Criterio B (≥3)' : 'Negativo') });
      if (scObj.ambitos) rows.push({ concepto: '  · Ámbitos afectados (infancia)', valor: scObj.ambitos, interpretacion: '' });
    } else if (sid === 'baars_actual') {
      rows.push({ concepto: '  · Inatención actual', valor: `${scObj.inat.count3}/9`, interpretacion: scObj.inat.count3 >= 5 ? 'Positivo adulto (≥5)' : 'Bajo umbral' });
      rows.push({ concepto: '  · Hiperactividad-Impulsividad actual', valor: `${scObj.hi.count3}/9`, interpretacion: scObj.hi.count3 >= 5 ? 'Positivo adulto (≥5)' : 'Bajo umbral' });
      rows.push({ concepto: '  · Desconexión Cognitiva (SCT / CDS)', valor: `${scObj.sct.count3}/9`, interpretacion: scObj.sct.count3 >= 5 ? 'Elevado (≥5)' : 'Bajo umbral' });
      if (scObj.edad_inicio) rows.push({ concepto: '  · Edad de inicio referida', valor: String(scObj.edad_inicio), interpretacion: '' });
      if (scObj.ambitos) rows.push({ concepto: '  · Ámbitos afectados', valor: scObj.ambitos, interpretacion: '' });
    } else if (sid === 'bdefs_lf' && scObj.dimensions) {
      scObj.dimensions.forEach(d => {
        rows.push({ concepto: `  · ${d.label}`, valor: `Media ${S.formatNum(d.mean, 2)}/4`, interpretacion: d.mean >= 2.5 ? 'Déficit marcado (≥2,5)' : (d.mean >= 2.0 ? 'Déficit moderado (≥2,0)' : 'Sin déficit significativo') });
      });
    } else if (sid === 'bfis_lf' && scObj.domains) {
      const affected = scObj.domains.filter(d => !d.isNo && d.value !== null && d.value >= 5);
      rows.push({ concepto: '  · Áreas con deterioro moderado/grave (≥5)', valor: `${scObj.relCount} área(s) (${scObj.severeCount} ≥7)`, interpretacion: affected.length ? affected.map(d => `${d.name} (${d.value})`).join(', ') : 'Sin áreas ≥5' });
    } else if (scObj.subscales && Array.isArray(scObj.subscales)) {
      scObj.subscales.forEach(s => {
        rows.push({ concepto: `  · ${s.label}`, valor: `${s.sum}/${s.max}`, interpretacion: s.cut ? (s.sum >= s.cut ? `Sobre corte (≥${s.cut})` : `Bajo corte (<${s.cut})`) : '' });
      });
    } else if (scObj.clusters && Array.isArray(scObj.clusters)) {
      scObj.clusters.forEach(c => {
        rows.push({ concepto: `  · ${c.label}`, valor: `${c.sum}/${c.max || 8}`, interpretacion: c.met !== undefined ? (c.met ? 'Cumple umbral' : 'No cumple') : (c.req ? `${c.count}/${c.req} req.` : '') });
      });
    } else if (sid === 'gsq') {
      rows.push({ concepto: '  · Hipersensibilidad', valor: `${scObj.hyperSum}/${scObj.hyperMax}`, interpretacion: '' });
      rows.push({ concepto: '  · Hiposensibilidad', valor: `${scObj.hypoSum}/${scObj.hypoMax}`, interpretacion: '' });
    } else if (sid === 'mdq') {
      rows.push({ concepto: '  · Concurrencia (P2) / Impacto (P3)', valor: `${scObj.p2 || '—'} / ${scObj.p3 || '—'}`, interpretacion: '' });
    } else if (sid === 'hcl32') {
      rows.push({ concepto: '  · Factor 1 (Activo / Eufórico)', valor: `${scObj.f1Activo}/${scObj.f1Max}`, interpretacion: '' });
      rows.push({ concepto: '  · Factor 2 (Irritable / Riesgo)', valor: `${scObj.f2Irritable}/${scObj.f2Max}`, interpretacion: '' });
    } else if (sid === 'fibser') {
      rows.push({ concepto: '  · Frecuencia / Intensidad / Interferencia', valor: `${scObj.freq}/6 · ${scObj.inten}/6 · ${scObj.burden}/6`, interpretacion: '' });
    }
    if (scObj.cutoffText) {
      rows.push({ concepto: '  · Criterio de referencia', valor: scObj.cutoffText, interpretacion: '', isRef: true });
    }
    return rows;
  }

  function friendlyLevel(level) {
    if (level === 'alerta') return 'Requiere atención prioritaria';
    if (level === 'significativo') return 'Dificultad marcada / área prioritaria';
    if (level === 'subumbral') return 'Dificultad leve o moderada';
    return 'Dentro de rango habitual';
  }

  function sortIdsByOrder(ids, orderArr) {
    const ord = Array.isArray(orderArr) && orderArr.length ? orderArr : window.AppAPI.DEFAULT_SCALE_ORDER;
    return ids.slice().sort((a, b) => {
      const ia = ord.indexOf(a), ib = ord.indexOf(b);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
  }

  function buildEvolutionContext(ctx, selPacTokens, selInfTokens, selEntIds, chosenScaleIds, scaleOrder) {
    const S = window.AppScoring;
    const allPac = (ctx.allPacSubs || (ctx.submission ? [ctx.submission] : [])).slice();
    const pacSubs = allPac
      .filter(s => selPacTokens.indexOf(s.token) !== -1)
      .sort((a, b) => String(a.fecha_envio).localeCompare(String(b.fecha_envio)))
      .map(s => ({ sub: s, dateStr: S.formatDateAR(s.fecha_envio), sc: S.scoreSubmission(s) }));

    const allInf = S.sortInformantSubmissions(ctx.informantSubmissions || []);
    const infSubs = allInf
      .filter(s => selInfTokens.indexOf(String(s.sub_token || s.token)) !== -1)
      .map((s, idx) => ({ idx: idx + 1, sub: s, label: s.vinculo || `Allegado ${idx + 1}`, dateStr: S.formatDateAR(s.fecha_envio), sc: S.scoreSubmission(s) }));

    const ents = (ctx.interviews || [])
      .filter(e => selEntIds.indexOf(e.entrevista_id) !== -1)
      .sort((a, b) => {
        const ord = scaleOrder || window.AppAPI.DEFAULT_SCALE_ORDER;
        const ia = ord.indexOf(a.instrumento_id), ib = ord.indexOf(b.instrumento_id);
        if (ia !== ib) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        return String(a.fecha).localeCompare(String(b.fecha));
      });

    const orderedScales = sortIdsByOrder(chosenScaleIds, scaleOrder);
    const pf = S.getPronounForms(S.inferPronouns(ctx.patient));

    // Safety alerts across selected submissions & interviews
    const alerts = [];
    pacSubs.forEach(ps => {
      if (ps.sc.phq9 && ps.sc.phq9.alertSafety) alerts.push(`PHQ-9 (${ps.dateStr}): ítem 9 = ${ps.sc.phq9.item9}/3 (ideación de muerte/autolesión).`);
      if (ps.sc.bsds && ps.sc.bsds.item6Flag) alerts.push(`BSDS (${ps.dateStr}): marcó frase 6 (desesperanza o ideación suicida).`);
      if (ps.sc.msi_bpd && ps.sc.msi_bpd.alertSafety) alerts.push(`MSI-BPD (${ps.dateStr}): ítem 2 positivo (autolesiones o intento suicida).`);
    });
    ents.forEach(ev => {
      if (ev.instrumento_id === 'cssrs') {
        const r = S.scoreInterview('cssrs', ev.datos);
        if (r.level === 'alerta') alerts.push(`C-SSRS (${S.formatDateAR(ev.fecha)}): ${r.label}.`);
      }
      if (ev.instrumento_id === 'madrs') {
        const r = S.scoreInterview('madrs', ev.datos);
        if (r.item10 >= 4) alerts.push(`MADRS (${S.formatDateAR(ev.fecha)}): ítem 10 = ${r.item10}/6.`);
      }
    });

    return { pacSubs, infSubs, ents, orderedScales, pf, alerts };
  }

  /**
   * Narrativa evolutiva para Historia Clínica (ordenada por escala, basal -> evolución + allegados)
   */
  function buildHcNarrative(ctx, evCtx, reportCfg) {
    const S = window.AppScoring, { pacSubs, infSubs, ents, orderedScales, pf } = evCtx;
    const paras = [];
    if (reportCfg.hcIntroBase) paras.push(reportCfg.hcIntroBase);

    // Encuadre de fechas y fuentes
    const encParts = [];
    if (pacSubs.length === 1) {
      encParts.push(`El ${pacSubs[0].dateStr} se registraron escalas de autorreporte completadas ${pf.porPac}.`);
    } else if (pacSubs.length > 1) {
      encParts.push(`Se analizaron ${pacSubs.length} tomas longitudinales de autorreporte completadas ${pf.porPac} (${pacSubs.map(x => x.dateStr).join(', ')}).`);
    }
    if (infSubs.length) {
      encParts.push(`La evaluación se complementó con heteroinformes de ${infSubs.length} allegado(s): ${infSubs.map(x => `${x.label} (${x.dateStr})`).join('; ')}.`);
    }
    if (ents.length) {
      encParts.push(`En consulta se administraron: ${ents.map(e => `${e.instrumento_id.toUpperCase()} (${S.formatDateAR(e.fecha)})`).join(', ')}.`);
    }
    if (encParts.length) paras.push(encParts.join(' '));

    // Entrevistas en consulta primero si existen
    if (ents.length) {
      const entLines = ents.map(ev => {
        const r = S.scoreInterview(ev.instrumento_id, ev.datos);
        const val = r.total !== undefined ? `${r.total}/${r.max}` : (r.adulto_a !== undefined ? `Adultez A ${r.adulto_a}/9, H/I ${r.adulto_hi}/9 · Infancia A ${r.infancia_a}/9, H/I ${r.infancia_hi}/9` : (r.riesgo || 'Registrada'));
        return `• ${ev.instrumento_id.toUpperCase()} (${S.formatDateAR(ev.fecha)}): ${val} — ${r.diagnostico_label || r.label}.`;
      });
      paras.push('Evaluaciones heteroadministradas en consulta:\n' + entLines.join('\n'));
    }

    // Evolución por escala siguiendo el orden elegido
    const scaleLines = [];
    orderedScales.forEach(sid => {
      const meta = META_MAP[sid] || { name: sid };
      const points = pacSubs.filter(ps => !!ps.sc[sid]).map(ps => ({ dateStr: ps.dateStr, obj: ps.sc[sid] }));
      const infKey = (sid === 'baars_infancia' || sid === 'baars_actual' || sid === 'bdefs_lf' || sid === 'bfis_lf') ? `${sid}_allegado` : '';
      const infMatches = infKey ? infSubs.filter(x => !!x.sc[infKey]) : [];
      if (!points.length && !infMatches.length) return;

      let line = `• ${meta.name}: `;
      if (points.length === 1) {
        const p0 = points[0];
        line += `${p0.dateStr}: ${getScaleShortScore(sid, p0.obj)} (${p0.obj.resultado || p0.obj.levelLabel || p0.obj.band}).`;
      } else if (points.length > 1) {
        const pFirst = points[0], pLast = points[points.length - 1];
        const midStr = points.length > 2 ? ' → ' + points.slice(1, -1).map(m => `${m.dateStr}: ${getScaleShortScore(sid, m.obj)}`).join(' → ') : '';
        line += `basal (${pFirst.dateStr}): ${getScaleShortScore(sid, pFirst.obj)} (${pFirst.obj.resultado || pFirst.obj.levelLabel || pFirst.obj.band})${midStr} → último control (${pLast.dateStr}): ${getScaleShortScore(sid, pLast.obj)} (${pLast.obj.resultado || pLast.obj.levelLabel || pLast.obj.band}).`;
      }
      if (infMatches.length) {
        const infTxt = infMatches.map(x => `${x.label} (${x.dateStr}): ${getScaleShortScore(sid, x.sc[infKey])} — ${x.sc[infKey].levelLabel}`).join('; ');
        line += ` Heteroinformes: ${infTxt}.`;
      }
      scaleLines.push(line);
    });
    if (scaleLines.length) paras.push('Resultados y evolución por instrumento:\n' + scaleLines.join('\n'));

    // CGI longitudinal si existe
    if (ctx.cgis && ctx.cgis.length) {
      const sortedCgi = ctx.cgis.slice().sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
      const cgiTxt = sortedCgi.map(c => `${S.formatDateAR(c.fecha)} (CGI-S ${c.cgi_s || '—'}${c.cgi_i ? ', CGI-I ' + c.cgi_i : ''})`).join(' → ');
      paras.push(`Evolución de Impresión Clínica Global (CGI): ${cgiTxt}.`);
    }

    return paras.join('\n\n');
  }

  /**
   * Narrativa concisa para el Paciente (2–3 párrafos cortos, solo autorreporte)
   */
  function buildPatientNarrative(ctx, evCtx, reportCfg) {
    const { pacSubs, orderedScales } = evCtx;
    const paras = [];
    if (reportCfg.pacIntroBase) paras.push(reportCfg.pacIntroBase);

    if (!pacSubs.length) return paras.join('\n\n');

    const first = pacSubs[0], last = pacSubs[pacSubs.length - 1];
    const isMulti = pacSubs.length > 1;

    const basalPos = [], currentPos = [], improved = [];
    orderedScales.forEach(sid => {
      const m = META_MAP[sid] || { name: sid };
      const oFirst = first.sc[sid], oLast = last.sc[sid];
      if (oFirst && (oFirst.level === 'significativo' || oFirst.level === 'alerta')) basalPos.push(m.name);
      if (oLast && (oLast.level === 'significativo' || oLast.level === 'alerta')) currentPos.push(m.name);
      if (isMulti && oFirst && oLast) {
        const rMap = { esperable: 1, subumbral: 2, significativo: 3, alerta: 4 };
        if ((rMap[oFirst.level] || 1) > (rMap[oLast.level] || 1)) improved.push(m.name);
      }
    });

    if (isMulti) {
      let evTxt = `Entre la evaluación inicial (${first.dateStr}) y el último control (${last.dateStr})`;
      if (improved.length) evTxt += ` se observa una mejoría clara en ${improved.join(', ')}.`;
      else if (currentPos.length) evTxt += ` persisten áreas que continúan requiriendo acompañamiento en ${currentPos.join(', ')}.`;
      else evTxt += ` los puntajes se mantuvieron estables dentro de rangos esperables.`;
      if (basalPos.length && !currentPos.length) {
        evTxt += ` Los indicadores inicialmente elevados (${basalPos.join(', ')}) evolucionaron hacia rangos esperables.`;
      } else if (currentPos.length && improved.length) {
        evTxt += ` Actualmente siguen siendo focos prioritarios de trabajo: ${currentPos.join(', ')}.`;
      }
      paras.push(evTxt);
    } else {
      if (currentPos.length) {
        paras.push(`En los cuestionarios del ${last.dateStr}, las áreas que hoy muestran mayor intensidad o demanda cotidiana corresponden a: ${currentPos.join(', ')}.`);
      } else {
        paras.push(`En los cuestionarios del ${last.dateStr}, las dimensiones evaluadas se ubicaron en rangos leves o dentro de lo esperable.`);
      }
    }

    return paras.join('\n\n');
  }

  /**
   * Gráficos a ANCHO COMPLETO (1 columna) para ambos PDF — BDEFS-LF horizontal y puntos de corte visibles
   */
  function buildChartsForPrint(evCtx, isPatientReport, showCutoffs) {
    const S = window.AppScoring, C = window.AppCharts;
    const { pacSubs, infSubs, orderedScales } = evCtx;
    const allow = id => orderedScales.indexOf(id) !== -1;
    const boxes = [];

    // Reference submission: if multi-date, use basal + last or latest for cross-sectional; plus longitudinal curves!
    const lastPac = pacSubs[pacSubs.length - 1] || null;
    const firstPac = pacSubs[0] || null;
    const isMulti = pacSubs.length > 1;
    const scRef = (isMulti && firstPac && lastPac && Object.keys(firstPac.sc).length >= Object.keys(lastPac.sc).length) ? lastPac.sc : (lastPac ? lastPac.sc : {});
    const labelCut = (txt, patientTxt) => isPatientReport ? patientTxt : txt;

    // 1. Si hay ≥2 fechas, gráficos evolutivos comparados de las escalas repetidas principales
    if (isMulti) {
      const evoSeriesDefs = [
        { id: 'baars_actual', title: 'Evolución — BAARS-IV Actual + SCT', type: 'baars_combo', max: 9, unit: '/9', cut: { value: 5, label: labelCut('Corte adulto (≥5)', 'Umbral clínico (5)'), color: 'alert' } },
        { id: 'bdefs_lf',     title: 'Evolución — BDEFS-LF (Puntaje total)', fn: s => s.bdefs_lf ? s.bdefs_lf.total.sum : null, max: 356, unit: '', cut: { value: 222, label: labelCut('Ref. (222)', 'Umbral (222)'), color: 'warn' } },
        { id: 'bfis_lf',      title: 'Evolución — BFIS-LF (Impacto medio)', fn: s => s.bfis_lf && s.bfis_lf.mean !== null ? Number(s.bfis_lf.mean.toFixed(2)) : null, max: 9, unit: '/9', cut: { value: 5, label: labelCut('Mod. (5)', 'Umbral (5)'), color: 'warn' } },
        { id: 'asrs_v11',     title: 'Evolución — ASRS v1.1 (Parte A)', fn: s => s.asrs_v11 ? s.asrs_v11.partAShaded : null, max: 6, unit: '/6', cut: { value: 4, label: labelCut('Corte (≥4)', 'Umbral (4)'), color: 'alert' } },
        { id: 'phq9',         title: 'Evolución — PHQ-9 (Depresión)', fn: s => s.phq9 ? s.phq9.sum : null, max: 27, unit: '/27', cut: { value: 10, label: labelCut('Corte (10)', 'Umbral (10)'), color: 'warn' } },
        { id: 'gad7',         title: 'Evolución — GAD-7 (Ansiedad)', fn: s => s.gad7 ? s.gad7.sum : null, max: 21, unit: '/21', cut: { value: 10, label: labelCut('Corte (10)', 'Umbral (10)'), color: 'warn' } },
        { id: 'isi',          title: 'Evolución — ISI (Insomnio)', fn: s => s.isi ? s.isi.sum : null, max: 28, unit: '/28', cut: { value: 15, label: labelCut('Clín. (15)', 'Umbral (15)'), color: 'alert' } },
        { id: 'who5',         title: 'Evolución — WHO-5 (Bienestar OMS)', fn: s => s.who5 ? s.who5.pct : null, max: 100, unit: '%', cut: { value: 50, label: 'Umbral (50%)', color: 'warn' } }
      ];
      evoSeriesDefs.forEach(def => {
        if (!allow(def.id)) return;
        if (def.type === 'baars_combo') {
          const pI = [], pH = [], pS = [];
          pacSubs.forEach(ps => {
            if (!ps.sc.baars_actual) return;
            pI.push({ label: ps.dateStr, value: ps.sc.baars_actual.inat.count3 });
            pH.push({ label: ps.dateStr, value: ps.sc.baars_actual.hi.count3 });
            pS.push({ label: ps.dateStr, value: ps.sc.baars_actual.sct.count3 });
          });
          if (pI.length >= 2) {
            boxes.push({
              title: def.title,
              svg: C.svgMultiLineChart([
                { idx: 0, label: 'Inatención', points: pI },
                { idx: 1, label: 'Hiperact./Imp.', points: pH },
                { idx: 2, label: 'SCT / CDS', points: pS }
              ], def.max, def.unit, showCutoffs ? def.cut : null)
            });
          }
          return;
        }
        const pts = [];
        pacSubs.forEach(ps => {
          const v = def.fn(ps.sc);
          if (v !== null && v !== undefined) pts.push({ label: ps.dateStr, value: v });
        });
        if (pts.length >= 2) {
          boxes.push({ title: def.title, svg: C.svgLineChart(pts, def.max, def.unit, showCutoffs ? def.cut : null) });
        }
      });
    }

    // 2. Gráficos de perfil (con multi-informante en HC; solo paciente en Paciente; BDEFS-LF en HORIZONTAL)
    const getLatestScaleObj = (sid) => {
      for (let i = pacSubs.length - 1; i >= 0; i--) {
        if (pacSubs[i].sc[sid]) return { obj: pacSubs[i].sc[sid], dateStr: pacSubs[i].dateStr };
      }
      return null;
    };

    // BAARS-IV Infancia
    const biPac = getLatestScaleObj('baars_infancia');
    const biInf = !isPatientReport ? infSubs.filter(x => x.sc.baars_infancia_allegado) : [];
    if (allow('baars_infancia') && (biPac || biInf.length)) {
      const series = [];
      if (biPac) series.push({ idx: 0, label: `Paciente (${biPac.dateStr})`, values: [biPac.obj.inat.count3, biPac.obj.hi.count3], valLabels: [`${biPac.obj.inat.count3}/9`, `${biPac.obj.hi.count3}/9`] });
      biInf.forEach(x => { const b = x.sc.baars_infancia_allegado; series.push({ idx: x.idx, label: x.label, values: [b.inat.count3, b.hi.count3], valLabels: [`${b.inat.count3}/9`, `${b.hi.count3}/9`] }); });
      boxes.push({
        title: isPatientReport ? 'Antecedentes atencionales en la infancia (BAARS-IV)' : 'BAARS-IV Infancia (5 a 12 años)',
        svg: C.svgGroupedVerticalBars([{ label: 'Inatención infancia' }, { label: 'Hiperact./Imp. infancia' }], series, {
          maxVal: 9, height: 215, showLegend: series.length > 1,
          cutoffs: showCutoffs ? [{ value: 3, label: labelCut('Crit. B (≥3)', 'Ref. inicial (3)'), color: 'warn' }, { value: 6, label: labelCut('Infantil (≥6)', 'Umbral clínico (6)'), color: 'alert' }] : []
        })
      });
    }

    // BAARS-IV Actual (si es corte único o si hay allegados en HC)
    const baPac = getLatestScaleObj('baars_actual');
    const baInf = !isPatientReport ? infSubs.filter(x => x.sc.baars_actual_allegado) : [];
    if (allow('baars_actual') && (!isMulti || baInf.length) && (baPac || baInf.length)) {
      const series = [];
      // Si es multi-fecha con allegados basales, mostramos basal + último paciente para contraste fiel
      if (isMulti && firstPac && firstPac.sc.baars_actual && firstPac !== lastPac) {
        const bf0 = firstPac.sc.baars_actual;
        series.push({ idx: 0, label: `Paciente (${firstPac.dateStr})`, values: [bf0.inat.count3, bf0.hi.count3, bf0.sct.count3], valLabels: [`${bf0.inat.count3}/9`, `${bf0.hi.count3}/9`, `${bf0.sct.count3}/9`] });
      }
      if (baPac) series.push({ idx: isMulti ? 4 : 0, label: `Paciente (${baPac.dateStr})`, values: [baPac.obj.inat.count3, baPac.obj.hi.count3, baPac.obj.sct.count3], valLabels: [`${baPac.obj.inat.count3}/9`, `${baPac.obj.hi.count3}/9`, `${baPac.obj.sct.count3}/9`] });
      baInf.forEach(x => { const b = x.sc.baars_actual_allegado; series.push({ idx: x.idx, label: x.label, values: [b.inat.count3, b.hi.count3, b.sct.count3], valLabels: [`${b.inat.count3}/9`, `${b.hi.count3}/9`, `${b.sct.count3}/9`] }); });
      boxes.push({
        title: isPatientReport ? 'Atención y actividad actual (BAARS-IV)' : 'BAARS-IV Actual + SCT',
        svg: C.svgGroupedVerticalBars([{ label: 'Inatención' }, { label: 'Hiperact./Imp.' }, { label: 'SCT / CDS' }], series, {
          maxVal: 9, height: 215, showLegend: series.length > 1,
          cutoffs: showCutoffs ? [{ value: 5, label: labelCut('Corte adulto (≥5)', 'Umbral clínico (5)'), color: 'alert' }] : []
        })
      });
    }

    // BDEFS-LF — GRÁFICO HORIZONTAL (v1.7.0)
    const bdPac = getLatestScaleObj('bdefs_lf');
    const bdInf = !isPatientReport ? infSubs.filter(x => x.sc.bdefs_lf_allegado) : [];
    if (allow('bdefs_lf') && (bdPac || bdInf.length)) {
      const primary = (bdPac && bdPac.obj) || bdInf[0].sc.bdefs_lf_allegado;
      const series = [];
      if (isMulti && firstPac && firstPac.sc.bdefs_lf && firstPac !== lastPac) {
        const b0 = firstPac.sc.bdefs_lf;
        series.push({ idx: 0, label: `Paciente (${firstPac.dateStr})`, values: b0.dimensions.map(d => Number((d.mean || 0).toFixed(2))), valLabels: b0.dimensions.map(d => S.formatNum(d.mean, 2)) });
      }
      if (bdPac) series.push({ idx: isMulti ? 4 : 0, label: `Paciente (${bdPac.dateStr})`, values: bdPac.obj.dimensions.map(d => Number((d.mean || 0).toFixed(2))), valLabels: bdPac.obj.dimensions.map(d => S.formatNum(d.mean, 2)) });
      bdInf.forEach(x => { const b = x.sc.bdefs_lf_allegado; series.push({ idx: x.idx, label: x.label, values: b.dimensions.map(d => Number((d.mean || 0).toFixed(2))), valLabels: b.dimensions.map(d => S.formatNum(d.mean, 2)) }); });
      boxes.push({
        title: isPatientReport ? 'Funciones ejecutivas cotidianas — BDEFS-LF (escala 1 a 4)' : 'BDEFS-LF — Funciones Ejecutivas por dimensión (media 1–4)',
        svg: C.svgGroupedHorizontalBars(primary.dimensions.map(d => ({ label: d.label })), series, 4, {
          padL: 215, showLegend: series.length > 1, warnCut: 2.0, alertCut: 2.5,
          cutoffs: showCutoffs ? [{ value: 2.0, label: labelCut('Mod. (2,0)', 'Ref. moderada (2,0)'), color: 'warn' }, { value: 2.5, label: labelCut('Marc. (2,5)', 'Umbral clínico (2,5)'), color: 'alert' }] : []
        })
      });
    }

    // BFIS-LF — HORIZONTAL
    const bfPac = getLatestScaleObj('bfis_lf');
    const bfInf = !isPatientReport ? infSubs.filter(x => x.sc.bfis_lf_allegado) : [];
    if (allow('bfis_lf') && (bfPac || bfInf.length)) {
      const primary = (bfPac && bfPac.obj) || bfInf[0].sc.bfis_lf_allegado;
      const series = [];
      if (isMulti && firstPac && firstPac.sc.bfis_lf && firstPac !== lastPac) {
        const b0 = firstPac.sc.bfis_lf;
        series.push({ idx: 0, label: `Paciente (${firstPac.dateStr})`, values: b0.domains.map(d => d.value), isNo: b0.domains.map(d => d.isNo) });
      }
      if (bfPac) series.push({ idx: isMulti ? 4 : 0, label: `Paciente (${bfPac.dateStr})`, values: bfPac.obj.domains.map(d => d.value), isNo: bfPac.obj.domains.map(d => d.isNo) });
      bfInf.forEach(x => { const b = x.sc.bfis_lf_allegado; series.push({ idx: x.idx, label: x.label, values: b.domains.map(d => d.value), isNo: b.domains.map(d => d.isNo) }); });
      boxes.push({
        title: isPatientReport ? 'Impacto en la vida cotidiana — BFIS-LF (escala 0 a 9)' : 'BFIS-LF — Deterioro funcional por área (0–9)',
        svg: C.svgGroupedHorizontalBars(primary.domains.map(d => ({ label: d.name })), series, 9, {
          padL: 215, showLegend: series.length > 1,
          cutoffs: showCutoffs ? [{ value: 5, label: labelCut('Mod. (5)', 'Umbral moderado (5)'), color: 'warn' }, { value: 7, label: labelCut('Grave (7)', 'Umbral alto (7)'), color: 'alert' }] : []
        })
      });
    }

    // Perfil transversal de otras escalas del último corte
    const moodBars = [];
    const addBar = (id, label, val, max, warnAt, alertAt) => {
      if (!allow(id) || !scRef[id]) return;
      moodBars.push({ label, value: Math.round((val / max) * 100), valLabel: `${val}/${max}`, color: val >= alertAt ? 'alert' : (val >= warnAt ? 'warn' : 'var(--ch-p0)') });
    };
    if (scRef.phq9) addBar('phq9', 'PHQ-9 (Depresión)', scRef.phq9.sum, 27, 5, 10);
    if (scRef.gad7) addBar('gad7', 'GAD-7 (Ansiedad)', scRef.gad7.sum, 21, 5, 10);
    if (scRef.isi)  addBar('isi', 'ISI (Insomnio)', scRef.isi.sum, 28, 8, 15);
    if (scRef.spin) addBar('spin', 'SPIN (Ansiedad social)', scRef.spin.sum, 68, 19, 31);
    if (scRef.ocir) addBar('ocir', 'OCI-R (TOC)', scRef.ocir.sum, 72, 15, 21);
    if (scRef.pcl5) addBar('pcl5', 'PCL-5 (TEPT)', scRef.pcl5.sum, 80, 20, 33);
    if (scRef.ders_sf) addBar('ders_sf', 'DERS-SF (Regulación emoc.)', scRef.ders_sf.sum, 90, 45, 55);
    if (scRef.aq50) addBar('aq50', 'AQ-50 (Espectro autista)', scRef.aq50.sum, 50, 26, 32);
    if (scRef.raads14) addBar('raads14', 'RAADS-14', scRef.raads14.sum, 42, 10, 14);
    if (moodBars.length) {
      boxes.push({
        title: `Perfil transversal (${lastPac ? lastPac.dateStr : ''} · % del máximo de cada escala)`,
        svg: C.svgHorizontalBars(moodBars, 100, { padL: 215, cutoffs: showCutoffs ? [{ value: 38, label: 'Ref. clínica aprox.', color: 'warn' }] : [] })
      });
    }

    return boxes;
  }

  /**
   * Encabezado limpio (SIN "Dr.", SIN fecha/hora del navegador, SIN "Escalas Clínicas - Consultorio")
   */
  function buildCleanPrintHeader(title, reportCfg) {
    const profLine = [reportCfg.clinicianName, reportCfg.clinicianSubtitle, reportCfg.matricula].filter(Boolean).join(' · ');
    return `
      <div class="print-header-clean">
        <h1>${esc(title)}</h1>
        <p>${esc(profLine)}</p>
      </div>`;
  }

  /**
   * Pie de firma: imagen digital o espacio amplio (~4 cm) para firma y sello manual
   */
  function buildSignatureBlock(reportCfg, signatureImg, useDigitalSig) {
    const showImg = !!useDigitalSig && !!signatureImg;
    return `
      <div class="print-sig-row">
        <div class="print-sig-box ${showImg ? 'has-digital-sig' : 'manual-sig-space'}">
          ${showImg ? `<img src="${signatureImg}" alt="Firma y sello" class="print-sig-img">` : '<div class="print-sig-blank-area"></div>'}
          <div class="print-sig-line">
            <strong>${esc(reportCfg.clinicianName || 'Pablo Fleitas Rumak')}</strong>
            ${reportCfg.clinicianSubtitle ? `<div>${esc(reportCfg.clinicianSubtitle)}</div>` : ''}
            ${reportCfg.matricula ? `<div>${esc(reportCfg.matricula)}</div>` : ''}
          </div>
        </div>
      </div>`;
  }

  /**
   * Marco A4 con thead/tfoot espaciadores para suprimir URL y fecha/hora del navegador con @page margin: 0
   */
  function wrapPrintFrame(innerHtml) {
    return `
      <table class="print-sheet-frame">
        <thead><tr><td class="print-margin-top"></td></tr></thead>
        <tbody><tr><td class="print-sheet-body">${innerHtml}</td></tr></tbody>
        <tfoot><tr><td class="print-margin-bottom"></td></tr></tfoot>
      </table>`;
  }

  function buildEvolutionTableHtml(evCtx, isPatient) {
    const { pacSubs, orderedScales } = evCtx;
    if (!pacSubs.length) return '';
    const cols = pacSubs.map(ps => `<th>${esc(ps.dateStr)}</th>`).join('');
    const rows = [];
    orderedScales.forEach(sid => {
      const hasAny = pacSubs.some(ps => !!ps.sc[sid]);
      if (!hasAny) return;
      const meta = META_MAP[sid] || { name: sid };
      const lastObj = pacSubs.slice().reverse().map(ps => ps.sc[sid]).find(Boolean);
      const cells = pacSubs.map(ps => `<td>${ps.sc[sid] ? esc(getScaleShortScore(sid, ps.sc[sid])) : '—'}</td>`).join('');
      const reading = isPatient ? friendlyLevel(lastObj.level) : (lastObj.resultado || lastObj.levelLabel || lastObj.band || '');
      rows.push(`<tr><td><strong>${esc(meta.name)}</strong></td>${cells}<td>${esc(reading)}</td></tr>`);
    });
    if (!rows.length) return '';
    return `
      <table class="print-table">
        <thead><tr><th>Instrumento</th>${cols}<th>${isPatient ? 'Lectura actual' : 'Interpretación actual'}</th></tr></thead>
        <tbody>${rows.join('')}</tbody>
      </table>`;
  }

  function buildAnnexTableHtml(evCtx) {
    const { pacSubs, orderedScales } = evCtx;
    const latestMap = {};
    pacSubs.forEach(ps => {
      orderedScales.forEach(sid => {
        if (ps.sc[sid]) latestMap[sid] = { obj: ps.sc[sid], dateStr: ps.dateStr };
      });
    });
    const trList = [];
    orderedScales.forEach(sid => {
      if (!latestMap[sid]) return;
      const rows = getAnnexConceptRows(sid, latestMap[sid].obj);
      rows.forEach(r => {
        const cls = r.isMain ? 'annex-main-row' : (r.isRef ? 'annex-ref-row' : 'annex-sub-row');
        trList.push(`<tr class="${cls}"><td>${r.isMain ? `<strong>${esc(r.concepto)}</strong> <span class="annex-date">(${esc(latestMap[sid].dateStr)})</span>` : esc(r.concepto)}</td><td>${esc(r.valor)}</td><td>${esc(r.interpretacion)}</td></tr>`);
      });
    });
    if (!trList.length) return '';
    return `
      <table class="print-table print-annex-table">
        <thead><tr><th>Concepto / Dimensión</th><th>Resultado</th><th>Interpretación / Referencia</th></tr></thead>
        <tbody>${trList.join('')}</tbody>
      </table>`;
  }

  function buildHcPlainText(ctx, evCtx, opts) {
    const S = window.AppScoring, { patient, displayName } = ctx;
    const patLabel = opts.hideRealName ? patient.paciente_id : (displayName !== patient.paciente_id ? `${displayName} (${patient.paciente_id})` : patient.paciente_id);
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento);
    const lines = [
      (opts.reportCfg.hcTitle || 'INFORME DE EVALUACIÓN PSICOMÉTRICA').toUpperCase(),
      `${opts.reportCfg.clinicianName}${opts.reportCfg.clinicianSubtitle ? ' · ' + opts.reportCfg.clinicianSubtitle : ''}${opts.reportCfg.matricula ? ' · ' + opts.reportCfg.matricula : ''}`,
      `${evCtx.pf.Pac}: ${patLabel} | Edad: ${age !== null ? age + ' años' : 's/d'} | Baremo: ${patient.baremo_bdefs || patient.sexo || 'Combinado'}`,
      ''
    ];
    if (evCtx.alerts.length) { lines.push('ALERTAS DE SEGURIDAD:', ...evCtx.alerts.map(a => '• ' + a), ''); }
    if (opts.narrative) { lines.push(opts.narrative, ''); }
    if (opts.notes) { lines.push('OBSERVACIONES CLÍNICAS:', opts.notes, ''); }
    if (opts.reportCfg.methodNote) { lines.push(opts.reportCfg.methodNote); }
    return lines.join('\n');
  }

  function buildHcPrintHtml(ctx, evCtx, opts) {
    const S = window.AppScoring, { patient, displayName } = ctx;
    const patLabel = opts.hideRealName ? patient.paciente_id : (displayName !== patient.paciente_id ? `${displayName} (${patient.paciente_id})` : patient.paciente_id);
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento);
    const charts = opts.includeCharts ? buildChartsForPrint(evCtx, false, opts.showCutoffs) : [];
    const evoTable = buildEvolutionTableHtml(evCtx, false);
    const annexTable = buildAnnexTableHtml(evCtx);

    const inner = `
      ${buildCleanPrintHeader(opts.reportCfg.hcTitle || 'Informe de Evaluación Psicométrica', opts.reportCfg)}
      <div class="print-meta">
        <div><strong>${esc(evCtx.pf.Pac)}:</strong> ${esc(patLabel)} · <strong>Edad:</strong> ${age !== null ? age + ' años' : 's/d'} · <strong>Baremo:</strong> ${esc(patient.baremo_bdefs || patient.sexo || 'Combinado')}</div>
        <div><strong>Evaluaciones:</strong> ${evCtx.pacSubs.length ? evCtx.pacSubs.map(x => x.dateStr).join(' · ') : 'En consulta / Allegados'}</div>
      </div>

      ${evCtx.alerts.length ? `<div class="print-alert-box"><strong>ALERTA DE SEGURIDAD / RIESGO SUICIDA:</strong><ul style="margin:4px 0 0;padding-left:18px;">${evCtx.alerts.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}

      <div class="print-section">
        <h2>Síntesis clínica y evolución psicométrica</h2>
        <div class="print-narrative">${esc(opts.narrative)}</div>
      </div>

      ${evoTable ? `<div class="print-section"><h2>Tabla resumen por fecha</h2>${evoTable}</div>` : ''}

      ${charts.length ? `
        <div class="print-section print-charts-section">
          <h2>Perfil gráfico</h2>
          <div class="print-charts-stack">
            ${charts.map(b => `<div class="print-chart-box full-span"><div class="print-chart-title">${esc(b.title)}</div>${b.svg}</div>`).join('')}
          </div>
        </div>` : ''}

      ${annexTable ? `<div class="print-section"><h2>Detalle técnico por dimensión</h2>${annexTable}</div>` : ''}

      ${opts.notes ? `<div class="print-section"><h2>Observaciones clínicas</h2><div class="print-narrative">${esc(opts.notes)}</div></div>` : ''}

      ${opts.reportCfg.methodNote ? `<p class="print-method-note">${esc(opts.reportCfg.methodNote)}</p>` : ''}

      ${buildSignatureBlock(opts.reportCfg, ctx.signatureImg, opts.useDigitalSig)}`;

    return wrapPrintFrame(inner);
  }

  function buildPatientPrintHtml(ctx, evCtx, opts) {
    const S = window.AppScoring, { patient, displayName } = ctx;
    const patLabel = opts.hideRealName ? patient.paciente_id : (displayName !== patient.paciente_id ? `${displayName} (${patient.paciente_id})` : patient.paciente_id);
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento);
    const charts = opts.includeCharts ? buildChartsForPrint(evCtx, true, opts.showCutoffs) : [];
    const evoTable = buildEvolutionTableHtml(evCtx, true);
    const annexTable = opts.includeAnnex ? buildAnnexTableHtml(evCtx) : '';

    const inner = `
      ${buildCleanPrintHeader(opts.reportCfg.pacTitle || 'Informe de Devolución Clínica', opts.reportCfg)}
      <div class="print-meta">
        <div><strong>${esc(evCtx.pf.Pac)}:</strong> ${esc(patLabel)}${age !== null ? ` · ${age} años` : ''}</div>
        <div><strong>Fecha(s):</strong> ${evCtx.pacSubs.map(x => x.dateStr).join(' · ')}</div>
      </div>

      <div class="print-section">
        <h2>Resumen de tu evaluación</h2>
        <div class="print-narrative">${esc(opts.narrative)}</div>
      </div>

      ${evoTable ? `<div class="print-section"><h2>Resultados por escala</h2>${evoTable}</div>` : ''}

      ${charts.length ? `
        <div class="print-section print-charts-section">
          <h2>Perfil visual</h2>
          <div class="print-charts-stack">
            ${charts.map(b => `<div class="print-chart-box full-span"><div class="print-chart-title">${esc(b.title)}</div>${b.svg}</div>`).join('')}
          </div>
        </div>` : ''}

      ${opts.notes ? `<div class="print-section"><h2>Acuerdos y próximos pasos</h2><div class="print-narrative">${esc(opts.notes)}</div></div>` : ''}

      ${opts.reportCfg.methodNote ? `<p class="print-method-note">${esc(opts.reportCfg.methodNote)}</p>` : ''}

      ${buildSignatureBlock(opts.reportCfg, ctx.signatureImg, opts.useDigitalSig)}

      ${annexTable ? `
        <div class="print-page-break"></div>
        ${buildCleanPrintHeader('Anexo Técnico para Interconsulta', opts.reportCfg)}
        <div class="print-meta">
          <div><strong>${esc(evCtx.pf.Pac)}:</strong> ${esc(patLabel)}${age !== null ? ` · ${age} años` : ''}</div>
          <div><strong>Última evaluación:</strong> ${evCtx.pacSubs.length ? evCtx.pacSubs[evCtx.pacSubs.length - 1].dateStr : ''}</div>
        </div>
        <div class="print-section">
          <h2>Detalle de puntajes y dimensiones</h2>
          ${annexTable}
        </div>` : ''}`;

    return wrapPrintFrame(inner);
  }

  function openExportModal(ctx, showToast) {
    const S = window.AppScoring, API = window.AppAPI;
    const { patient, displayName, vaultUnlocked } = ctx;
    const reportCfg = ctx.reportConfig || API.getReportConfig();
    const signatureImg = ctx.signatureImg !== undefined ? ctx.signatureImg : API.getSignatureLocal();
    const hasRealName = vaultUnlocked && displayName !== patient.paciente_id;

    const allPacSubs = (ctx.allPacSubs || (ctx.submission ? [ctx.submission] : [])).slice().sort((a, b) => String(a.fecha_envio).localeCompare(String(b.fecha_envio)));
    const allInfSubs = S.sortInformantSubmissions(ctx.informantSubmissions || []);
    const allEnts = (ctx.interviews || []).slice().sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));

    let mode = 'hc';
    let hideRealName = false;
    let selPacTokens = allPacSubs.map(s => s.token);
    let selInfTokens = allInfSubs.map(s => String(s.sub_token || s.token));
    let selEntIds = allEnts.map(e => e.entrevista_id);
    let scaleOrder = (reportCfg.scaleOrder || API.DEFAULT_SCALE_ORDER).slice();

    const getPresentScaleIds = () => {
      const set = new Set();
      allPacSubs.filter(s => selPacTokens.indexOf(s.token) !== -1).forEach(s => {
        Object.keys(S.scoreSubmission(s)).forEach(k => { if (META_MAP[k]) set.add(k); });
      });
      if (mode === 'hc') {
        allInfSubs.filter(s => selInfTokens.indexOf(String(s.sub_token || s.token)) !== -1).forEach(s => {
          Object.keys(S.scoreSubmission(s)).forEach(k => {
            const base = k.replace('_allegado', '');
            if (META_MAP[base]) set.add(base);
          });
        });
      }
      return sortIdsByOrder(Array.from(set), scaleOrder);
    };

    let chosenHcScales = getPresentScaleIds();
    let chosenPacScales = getPresentScaleIds().filter(id => !(META_MAP[id] && META_MAP[id].sensitive));
    if (!chosenPacScales.length) chosenPacScales = getPresentScaleIds();

    let includeCharts = true, showCutoffs = true, pacIncludeAnnex = true;
    let useDigitalSig = reportCfg.useSignatureImage !== false && !!signatureImg;
    let extraNotesHc = '', extraNotesPac = '';

    const curEvCtx = (forMode) => buildEvolutionContext(
      ctx,
      selPacTokens,
      forMode === 'hc' ? selInfTokens : [],
      forMode === 'hc' ? selEntIds : [],
      forMode === 'hc' ? chosenHcScales : chosenPacScales,
      scaleOrder
    );

    let hcNarrativeCache = buildHcNarrative(ctx, curEvCtx('hc'), reportCfg);
    let pacNarrativeCache = allPacSubs.length ? buildPatientNarrative(ctx, curEvCtx('paciente'), reportCfg) : '';

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';

    function refreshNarratives() {
      hcNarrativeCache = buildHcNarrative(ctx, curEvCtx('hc'), reportCfg);
      if (allPacSubs.length) pacNarrativeCache = buildPatientNarrative(ctx, curEvCtx('paciente'), reportCfg);
    }

    function render(keepOpenSection) {
      const presentIds = getPresentScaleIds();
      const activeChosen = mode === 'hc' ? chosenHcScales : chosenPacScales;
      const totalDatesCount = allPacSubs.length + (mode === 'hc' ? (allInfSubs.length + allEnts.length) : 0);
      const selDatesCount = selPacTokens.length + (mode === 'hc' ? (selInfTokens.length + selEntIds.length) : 0);

      modal.innerHTML = `
        <div class="modal-card modal-card-sticky-foot" style="max-width:740px;">
          <div class="modal-sticky-head">
            <div class="card-header" style="margin-bottom:8px;">
              <div>
                <h3 class="card-title">Generar informe — ${esc(hideRealName ? patient.paciente_id : displayName)}</h3>
              </div>
              <button type="button" class="btn btn-sm btn-ghost" id="exp-x">✕</button>
            </div>
            <div class="subtabs-bar" role="tablist">
              <button type="button" class="subtab-btn ${mode === 'hc' ? 'active' : ''}" id="exp-mode-hc">Historia Clínica</button>
              <button type="button" class="subtab-btn ${mode === 'paciente' ? 'active' : ''}" id="exp-mode-pac" ${!allPacSubs.length ? 'disabled' : ''}>Para el paciente</button>
            </div>
          </div>

          <div class="modal-scroll-body">
            <div class="report-opts-strip">
              ${hasRealName ? `<label class="report-opt-chk"><input type="checkbox" id="exp-hide-name" ${hideRealName ? 'checked' : ''}><span>Ocultar nombre real (usar solo código)</span></label>` : ''}
              <label class="report-opt-chk"><input type="checkbox" id="exp-charts" ${includeCharts ? 'checked' : ''}><span>Incluir gráficos</span></label>
              <label class="report-opt-chk"><input type="checkbox" id="exp-cutoffs" ${showCutoffs ? 'checked' : ''} ${!includeCharts ? 'disabled' : ''}><span>Mostrar puntos de corte</span></label>
              ${mode === 'paciente' ? `<label class="report-opt-chk"><input type="checkbox" id="exp-pac-annex" ${pacIncludeAnnex ? 'checked' : ''}><span>Anexo técnico aparte</span></label>` : ''}
              ${signatureImg ? `<label class="report-opt-chk"><input type="checkbox" id="exp-dig-sig" ${useDigitalSig ? 'checked' : ''}><span>Insertar firma/sello digital</span></label>` : ''}
            </div>

            <div class="report-collapsibles">
              <details class="report-coll-box" ${keepOpenSection === 'dates' ? 'open' : ''}>
                <summary><span>Fechas incluidas</span><span class="badge badge-primary">${selDatesCount} de ${totalDatesCount}</span></summary>
                <div class="report-coll-body">
                  ${allPacSubs.length ? `
                    <div class="small muted" style="font-weight:700;margin-bottom:4px;">Tomas del paciente</div>
                    <div class="report-check-grid">${allPacSubs.map(s => `<label class="report-opt-chk"><input type="checkbox" data-rep-pac="${esc(s.token)}" ${selPacTokens.indexOf(s.token) !== -1 ? 'checked' : ''}><span>${S.formatDateAR(s.fecha_envio)} (${Object.keys(s.respuestas || {}).length} esc.)</span></label>`).join('')}</div>` : ''}
                  ${mode === 'hc' && allInfSubs.length ? `
                    <div class="small muted" style="font-weight:700;margin:8px 0 4px;">Allegados</div>
                    <div class="report-check-grid">${allInfSubs.map(s => { const k = String(s.sub_token || s.token); return `<label class="report-opt-chk"><input type="checkbox" data-rep-inf="${esc(k)}" ${selInfTokens.indexOf(k) !== -1 ? 'checked' : ''}><span>${esc(s.vinculo || 'Allegado')} (${S.formatDateAR(s.fecha_envio)})</span></label>`; }).join('')}</div>` : ''}
                  ${mode === 'hc' && allEnts.length ? `
                    <div class="small muted" style="font-weight:700;margin:8px 0 4px;">Entrevistas en consulta</div>
                    <div class="report-check-grid">${allEnts.map(e => `<label class="report-opt-chk"><input type="checkbox" data-rep-ent="${esc(e.entrevista_id)}" ${selEntIds.indexOf(e.entrevista_id) !== -1 ? 'checked' : ''}><span>${esc(e.instrumento_id.toUpperCase())} (${S.formatDateAR(e.fecha)})</span></label>`).join('')}</div>` : ''}
                </div>
              </details>

              <details class="report-coll-box" ${keepOpenSection === 'scales' ? 'open' : ''}>
                <summary><span>Escalas incluidas</span><span class="badge badge-primary">${presentIds.filter(id => activeChosen.indexOf(id) !== -1).length} de ${presentIds.length}</span></summary>
                <div class="report-coll-body">
                  <div class="report-check-grid">
                    ${presentIds.map(id => `<label class="report-opt-chk"><input type="checkbox" data-rep-sc="${esc(id)}" ${activeChosen.indexOf(id) !== -1 ? 'checked' : ''}><span>${esc((META_MAP[id] && META_MAP[id].name) || id)}</span></label>`).join('')}
                  </div>
                </div>
              </details>

              <details class="report-coll-box" ${keepOpenSection === 'order' ? 'open' : ''}>
                <summary><span>Orden de escalas</span><span class="small muted">Orden clínico</span></summary>
                <div class="report-coll-body">
                  <div class="order-editor-list" style="max-height:200px;overflow-y:auto;">
                    ${presentIds.map((id, idx) => `
                      <div class="order-editor-row">
                        <span class="order-idx">${idx + 1}.</span>
                        <span class="order-label">${esc((META_MAP[id] && META_MAP[id].name) || id)}</span>
                        <div style="display:flex;gap:4px;">
                          <button type="button" class="btn btn-sm" data-mord-id="${esc(id)}" data-mord-dir="-1" ${idx === 0 ? 'disabled' : ''}>↑</button>
                          <button type="button" class="btn btn-sm" data-mord-id="${esc(id)}" data-mord-dir="1" ${idx === presentIds.length - 1 ? 'disabled' : ''}>↓</button>
                        </div>
                      </div>`).join('')}
                  </div>
                  <div style="display:flex;justify-content:flex-end;margin-top:8px;">
                    <button type="button" class="btn btn-sm" id="exp-save-order">Guardar como orden predeterminado</button>
                  </div>
                </div>
              </details>
            </div>

            <div class="field" style="margin-top:10px;">
              <label>${mode === 'hc' ? 'Texto clínico evolutivo (editable)' : 'Resumen de devolución para el paciente (editable)'}</label>
              <textarea id="exp-narrative" class="textarea" rows="7">${esc(mode === 'hc' ? hcNarrativeCache : pacNarrativeCache)}</textarea>
            </div>
            <div class="field" style="margin-bottom:4px;">
              <label>${mode === 'hc' ? 'Observaciones clínicas adicionales (opcional)' : 'Acuerdos y próximos pasos (opcional)'}</label>
              <textarea id="exp-notes" class="textarea" rows="2" placeholder="${mode === 'hc' ? 'Diagnóstico diferencial, plan terapéutico...' : 'Objetivos, próximo control o sugerencias prácticas...'}">${esc(mode === 'hc' ? extraNotesHc : extraNotesPac)}</textarea>
            </div>
          </div>

          <div class="modal-sticky-foot">
            <button type="button" class="btn" id="exp-cancel">Cancelar</button>
            ${mode === 'hc' ? `<button type="button" class="btn btn-accent" id="exp-copy-hc">Copiar texto para HC</button>` : ''}
            <button type="button" class="btn btn-primary" id="exp-print-pdf">${mode === 'hc' ? 'Generar PDF Historia Clínica' : 'Generar PDF para Paciente'}</button>
          </div>
        </div>`;

      const close = () => modal.remove();
      modal.querySelector('#exp-x').addEventListener('click', close);
      modal.querySelector('#exp-cancel').addEventListener('click', close);
      modal.querySelector('#exp-mode-hc').addEventListener('click', () => { mode = 'hc'; render(); });
      modal.querySelector('#exp-mode-pac').addEventListener('click', () => { if (allPacSubs.length) { mode = 'paciente'; render(); } });

      const narEl = modal.querySelector('#exp-narrative');
      narEl.addEventListener('input', () => { if (mode === 'hc') hcNarrativeCache = narEl.value; else pacNarrativeCache = narEl.value; });
      const notesEl = modal.querySelector('#exp-notes');
      notesEl.addEventListener('input', () => { if (mode === 'hc') extraNotesHc = notesEl.value; else extraNotesPac = notesEl.value; });

      const hn = modal.querySelector('#exp-hide-name');
      if (hn) hn.addEventListener('change', () => { hideRealName = hn.checked; render(); });
      const ch = modal.querySelector('#exp-charts');
      if (ch) ch.addEventListener('change', () => { includeCharts = ch.checked; render(); });
      const co = modal.querySelector('#exp-cutoffs');
      if (co) co.addEventListener('change', () => { showCutoffs = co.checked; });
      const an = modal.querySelector('#exp-pac-annex');
      if (an) an.addEventListener('change', () => { pacIncludeAnnex = an.checked; });
      const ds = modal.querySelector('#exp-dig-sig');
      if (ds) ds.addEventListener('change', () => { useDigitalSig = ds.checked; });

      modal.querySelectorAll('[data-rep-pac]').forEach(cb => cb.addEventListener('change', () => {
        const t = cb.getAttribute('data-rep-pac');
        selPacTokens = cb.checked ? Array.from(new Set([...selPacTokens, t])) : selPacTokens.filter(x => x !== t);
        refreshNarratives(); render('dates');
      }));
      modal.querySelectorAll('[data-rep-inf]').forEach(cb => cb.addEventListener('change', () => {
        const k = cb.getAttribute('data-rep-inf');
        selInfTokens = cb.checked ? Array.from(new Set([...selInfTokens, k])) : selInfTokens.filter(x => x !== k);
        refreshNarratives(); render('dates');
      }));
      modal.querySelectorAll('[data-rep-ent]').forEach(cb => cb.addEventListener('change', () => {
        const id = cb.getAttribute('data-rep-ent');
        selEntIds = cb.checked ? Array.from(new Set([...selEntIds, id])) : selEntIds.filter(x => x !== id);
        refreshNarratives(); render('dates');
      }));
      modal.querySelectorAll('[data-rep-sc]').forEach(cb => cb.addEventListener('change', () => {
        const id = cb.getAttribute('data-rep-sc');
        if (mode === 'hc') chosenHcScales = cb.checked ? Array.from(new Set([...chosenHcScales, id])) : chosenHcScales.filter(x => x !== id);
        else chosenPacScales = cb.checked ? Array.from(new Set([...chosenPacScales, id])) : chosenPacScales.filter(x => x !== id);
        refreshNarratives(); render('scales');
      }));

      modal.querySelectorAll('[data-mord-id]').forEach(btn => btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-mord-id'), dir = Number(btn.getAttribute('data-mord-dir'));
        const vis = getPresentScaleIds();
        const vi = vis.indexOf(id), vt = vi + dir;
        if (vi < 0 || vt < 0 || vt >= vis.length) return;
        const otherId = vis[vt];
        const i1 = scaleOrder.indexOf(id), i2 = scaleOrder.indexOf(otherId);
        if (i1 >= 0 && i2 >= 0) {
          const tmp = scaleOrder[i1]; scaleOrder[i1] = scaleOrder[i2]; scaleOrder[i2] = tmp;
        }
        refreshNarratives(); render('order');
      }));

      const bSaveOrd = modal.querySelector('#exp-save-order');
      if (bSaveOrd) bSaveOrd.addEventListener('click', async () => {
        const nextCfg = API.saveReportConfigLocal({ scaleOrder });
        try { await API.clinicianSaveReportConfig(nextCfg); showToast('Orden predeterminado guardado.'); }
        catch (e) { showToast('Orden guardado en este dispositivo.'); }
      });

      const bCopyHc = modal.querySelector('#exp-copy-hc');
      if (bCopyHc) bCopyHc.addEventListener('click', () => {
        const ev = curEvCtx('hc');
        const txt = buildHcPlainText(ctx, ev, { hideRealName, narrative: narEl.value.trim(), notes: notesEl.value.trim(), reportCfg });
        API.copyText(txt).then(() => showToast('Resumen técnico copiado para Historia Clínica.'));
      });

      modal.querySelector('#exp-print-pdf').addEventListener('click', () => {
        const ev = curEvCtx(mode);
        const printOpts = {
          hideRealName, includeCharts, showCutoffs, includeAnnex: pacIncludeAnnex,
          useDigitalSig, narrative: narEl.value.trim(), notes: notesEl.value.trim(), reportCfg
        };
        document.getElementById('print-report').innerHTML = mode === 'hc'
          ? buildHcPrintHtml(ctx, ev, printOpts)
          : buildPatientPrintHtml(ctx, ev, printOpts);
        modal.remove();
        setTimeout(() => window.print(), 140);
      });
    }

    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    render();
  }

  return { openExportModal, SCALE_META };
})();
