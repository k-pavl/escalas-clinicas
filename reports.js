/**
 * Escalas Clínicas — Generación de Informes Evolutivos A4 y Texto para HC (v1.8.0)
 * - Diferenciación explícita de fuentes en ambos informes (HC y Paciente / Interconsulta):
 *   1) Instrumentos heteroadministrados en consulta, 2) Escalas autoadministradas, 3) Heteroinformes de allegados.
 * - Informe Paciente / Interconsulta en tercera persona formal, incluyendo las tres fuentes
 *   (sin comentarios textuales literales de allegados) y con C-SSRS destildada por defecto.
 * - Orden maestro único (jerarquía de Ghaemi) con agrupación de gráficos Opción 2 (contraste → evolución por escala).
 * - Regla gráfica estricta: evolución temporal (≥2 fechas) solo en líneas; barras multi-informante comparando
 *   allegados exclusivamente contra la toma contemporánea del paciente (ventana temporal).
 * - Redacción y nota metodológica condicionales según disponibilidad longitudinal, heteroinformes y validación.
 */
window.AppReports = (function () {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // 40 instrumentos (7 heteroadministrados en consulta + 33 autoadministrados) en orden maestro de Ghaemi
  const SCALE_META = [
    // 1. Trastorno bipolar
    { id: 'bipolarity_index', name: 'Bipolarity Index (BI)',                  group: 'Trastorno bipolar', modality: 'hetero' },
    { id: 'ymrs',             name: 'YMRS (Escala de Manía de Young)',        group: 'Trastorno bipolar', modality: 'hetero' },
    { id: 'fast',             name: 'FAST (Funcionamiento en Ánimo)',         group: 'Trastorno bipolar', modality: 'hetero' },
    { id: 'mdq',              name: 'MDQ (Trastornos del Ánimo)',             group: 'Trastorno bipolar', modality: 'auto' },
    { id: 'hcl32',            name: 'HCL-32 (Hipomanía)',                     group: 'Trastorno bipolar', modality: 'auto' },
    { id: 'bsds',             name: 'BSDS (Espectro Bipolar)',                group: 'Trastorno bipolar', modality: 'auto' },
    // 2. Depresión y riesgo
    { id: 'cssrs',            name: 'C-SSRS (Escala Columbia de Riesgo)',     group: 'Depresión y riesgo', modality: 'hetero', defaultOffPatient: true },
    { id: 'madrs',            name: 'MADRS (Depresión Montgomery-Åsberg)',    group: 'Depresión y riesgo', modality: 'hetero' },
    { id: 'phq9',             name: 'PHQ-9 (Depresión)',                      group: 'Depresión y riesgo', modality: 'auto' },
    // 3. Sueño y cronotipo
    { id: 'isi',              name: 'ISI (Gravedad del Insomnio)',            group: 'Sueño y cronotipo', modality: 'auto' },
    { id: 'ess',              name: 'Epworth ESS (Somnolencia Diurna)',       group: 'Sueño y cronotipo', modality: 'auto' },
    { id: 'rmeq',             name: 'rMEQ (Cronotipo Circadiano)',            group: 'Sueño y cronotipo', modality: 'auto' },
    // 4. Ansiedad
    { id: 'gad7',             name: 'GAD-7 (Ansiedad Generalizada)',          group: 'Ansiedad', modality: 'auto' },
    { id: 'spin',             name: 'SPIN (Ansiedad Social)',                 group: 'Ansiedad', modality: 'auto' },
    { id: 'pdss_sr',          name: 'PDSS-SR (Pánico y Agorafobia)',          group: 'Ansiedad', modality: 'auto' },
    // 5. TOC
    { id: 'ybocs',            name: 'Y-BOCS (Yale-Brown TOC)',                group: 'TOC', modality: 'hetero' },
    { id: 'ocir',             name: 'OCI-R (Obsesivo-Compulsivo)',            group: 'TOC', modality: 'auto' },
    // 6. Trauma y regulación emocional
    { id: 'pcl5',             name: 'PCL-5 (Estrés Postraumático DSM-5)',     group: 'Trauma y regulación emocional', modality: 'auto' },
    { id: 'itq',              name: 'ITQ (Trauma CIE-11)',                    group: 'Trauma y regulación emocional', modality: 'auto' },
    { id: 'ders_sf',          name: 'DERS-SF (Regulación Emocional)',         group: 'Trauma y regulación emocional', modality: 'auto' },
    // 7. Espectro autista (TEA / CEA)
    { id: 'raads14',          name: 'RAADS-14 Screen (Espectro Autista)',     group: 'Espectro autista (TEA / CEA)', modality: 'auto' },
    { id: 'aq50',             name: 'AQ-50 (Cociente Espectro Autista)',      group: 'Espectro autista (TEA / CEA)', modality: 'auto' },
    { id: 'raads_r',          name: 'RAADS-R (Escala Ritvo Revisada)',        group: 'Espectro autista (TEA / CEA)', modality: 'auto' },
    { id: 'cat_q',            name: 'CAT-Q (Camuflaje Social)',               group: 'Espectro autista (TEA / CEA)', modality: 'auto' },
    { id: 'gsq',              name: 'GSQ (Perfil Sensorial de Glasgow)',      group: 'Espectro autista (TEA / CEA)', modality: 'auto' },
    // 8. TDAH y Desconexión Cognitiva
    { id: 'diva5',            name: 'DIVA-5 (Entrevista Diagnóstica TDAH)',   group: 'TDAH y Desconexión Cognitiva', modality: 'hetero' },
    { id: 'asrs_v11',         name: 'ASRS v1.1 (Tamizaje TDAH)',              group: 'TDAH y Desconexión Cognitiva', modality: 'auto' },
    { id: 'wurs25',           name: 'WURS-25 (Antecedentes Infantiles)',      group: 'TDAH y Desconexión Cognitiva', modality: 'auto' },
    { id: 'baars_infancia',   name: 'BAARS-IV Infancia (5–12 años)',          group: 'TDAH y Desconexión Cognitiva', modality: 'auto' },
    { id: 'baars_actual',     name: 'BAARS-IV Actual + SCT',                  group: 'TDAH y Desconexión Cognitiva', modality: 'auto' },
    { id: 'aci_cds',          name: 'ACI (Desconexión Cognitiva / CDS)',      group: 'TDAH y Desconexión Cognitiva', modality: 'auto' },
    { id: 'bdefs_lf',         name: 'BDEFS-LF (Funciones Ejecutivas)',        group: 'TDAH y Desconexión Cognitiva', modality: 'auto' },
    { id: 'bfis_lf',          name: 'BFIS-LF (Deterioro Funcional)',          group: 'TDAH y Desconexión Cognitiva', modality: 'auto' },
    // 9. Tamizajes diferenciales y alimentación
    { id: 'audit',            name: 'AUDIT (Consumo de Alcohol)',             group: 'Tamizajes diferenciales y alimentación', modality: 'auto' },
    { id: 'dast10',           name: 'DAST-10 (Consumo de Sustancias)',        group: 'Tamizajes diferenciales y alimentación', modality: 'auto' },
    { id: 'msi_bpd',          name: 'MSI-BPD (Tamizaje TLP)',                 group: 'Tamizajes diferenciales y alimentación', modality: 'auto' },
    { id: 'bes',              name: 'BES (Atracones Alimentarios)',           group: 'Tamizajes diferenciales y alimentación', modality: 'auto' },
    // 10. Seguimiento psicofarmacológico y bienestar
    { id: 'who5',             name: 'WHO-5 (Índice de Bienestar OMS)',        group: 'Seguimiento psicofarmacológico y bienestar', modality: 'auto' },
    { id: 'fibser',           name: 'FIBSER (Efectos Adversos)',              group: 'Seguimiento psicofarmacológico y bienestar', modality: 'auto' },
    { id: 'salsex',           name: 'PRSexDQ-SALSEX (Esfera Sexual)',         group: 'Seguimiento psicofarmacológico y bienestar', modality: 'auto' }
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

  function getInterviewShortScore(instId, r) {
    if (!r) return '—';
    if (instId === 'diva5') return `Adultez A ${r.adulto_a}/9, H/I ${r.adulto_hi}/9 · Infancia A ${r.infancia_a}/9, H/I ${r.infancia_hi}/9`;
    if (instId === 'cssrs') return r.riesgo || 'Registrada';
    if (instId === 'ybocs') return `${r.total}/40 (Obs. ${r.obs}/20 · Comp. ${r.comp}/20)`;
    if (r.total !== undefined) return `${r.total}/${r.max}`;
    return 'Registrada';
  }

  function getInterviewAnnexRows(ev) {
    const S = window.AppScoring, inst = ev.instrumento_id, r = S.scoreInterview(inst, ev.datos);
    const meta = META_MAP[inst] || { name: inst.toUpperCase() };
    const dateStr = S.formatDateAR(ev.fecha);
    const rows = [{ concepto: meta.name, valor: getInterviewShortScore(inst, r), interpretacion: r.diagnostico_label || r.label || '', isMain: true, dateStr }];
    if (inst === 'diva5') {
      rows.push({ concepto: '  · Criterios en adultez (últimos 6 meses)', valor: `Inatención ${r.adulto_a}/9 · H/I ${r.adulto_hi}/9`, interpretacion: (r.adulto_a >= 5 || r.adulto_hi >= 5) ? 'Cumple umbral adulto DSM-5 (≥5/9)' : 'Bajo umbral adulto' });
      rows.push({ concepto: '  · Criterios en infancia (5–12 años)', valor: `Inatención ${r.infancia_a}/9 · H/I ${r.infancia_hi}/9`, interpretacion: r.critA_infancia ? 'Criterio B positivo (≥3 síntomas)' : 'Bajo umbral infantil' });
      if (r.gravedad) rows.push({ concepto: '  · Gravedad clínica', valor: r.gravedad + (r.remision_parcial ? ' (en remisión parcial)' : ''), interpretacion: '' });
    } else if (inst === 'bipolarity_index' && r.domains) {
      const dm = r.domains;
      rows.push({ concepto: '  · Características del episodio', valor: `${dm.episodio ?? '—'}/20`, interpretacion: '' });
      rows.push({ concepto: '  · Edad de inicio', valor: `${dm.inicio ?? '—'}/20`, interpretacion: '' });
      rows.push({ concepto: '  · Curso evolutivo', valor: `${dm.curso ?? '—'}/20`, interpretacion: '' });
      rows.push({ concepto: '  · Respuesta a tratamiento', valor: `${dm.respuesta ?? '—'}/20`, interpretacion: '' });
      rows.push({ concepto: '  · Antecedentes familiares', valor: `${dm.familia ?? '—'}/20`, interpretacion: '' });
    } else if (inst === 'fast' && Array.isArray(r.domains)) {
      r.domains.forEach(d => rows.push({ concepto: `  · ${d.label}`, valor: `${d.sum}/${d.max}`, interpretacion: '' }));
    } else if (inst === 'ybocs') {
      rows.push({ concepto: '  · Obsesiones', valor: `${r.obs}/20`, interpretacion: '' });
      rows.push({ concepto: '  · Compulsiones', valor: `${r.comp}/20`, interpretacion: '' });
    } else if (inst === 'madrs' && r.item10 > 0) {
      rows.push({ concepto: '  · Ítem 10 (pensamientos suicidas)', valor: `${r.item10}/6`, interpretacion: r.item10 >= 2 ? 'Requiere seguimiento de seguridad' : '' });
    } else if (inst === 'cssrs') {
      const pos = [];
      if (r.q1) pos.push('P1 deseo de muerte');
      if (r.q2) pos.push('P2 ideación activa');
      if (r.q3) pos.push('P3 método');
      if (r.q4) pos.push('P4 intención');
      if (r.q5) pos.push('P5 plan');
      if (r.q6v) pos.push(r.q6_3m ? 'P6 conducta (≤3 meses)' : 'P6 conducta (>3 meses)');
      rows.push({ concepto: '  · Ítems positivos', valor: pos.length ? pos.join(', ') : 'Ninguno', interpretacion: '' });
    }
    return rows;
  }

  function getAnnexConceptRows(sid, scObj, dateStr) {
    const S = window.AppScoring, meta = META_MAP[sid] || { name: sid };
    const rows = [];
    if (!scObj) return rows;
    const baseState = scObj.resultado || scObj.levelLabel || scObj.band || '';
    rows.push({ concepto: meta.name, valor: getScaleShortScore(sid, scObj), interpretacion: baseState, isMain: true, dateStr });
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

  function formalLevel(level) {
    if (level === 'alerta') return 'Indicador prioritario de seguridad';
    if (level === 'significativo') return 'Clínicamente significativo';
    if (level === 'subumbral') return 'Subsindrómico / leve';
    return 'Dentro de rango esperable';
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
      .map(s => ({ sub: s, dateIso: String(s.fecha_envio || '').slice(0, 10), dateStr: S.formatDateAR(s.fecha_envio), sc: S.scoreSubmission(s) }));

    const allInf = S.sortInformantSubmissions(ctx.informantSubmissions || []);
    const infSubs = allInf
      .filter(s => selInfTokens.indexOf(String(s.sub_token || s.token)) !== -1)
      .map((s, idx) => ({ idx: idx + 1, sub: s, label: s.vinculo || `Allegado ${idx + 1}`, dateIso: String(s.fecha_envio || '').slice(0, 10), dateStr: S.formatDateAR(s.fecha_envio), sc: S.scoreSubmission(s) }));

    const orderedScales = sortIdsByOrder(chosenScaleIds, scaleOrder);
    const allowedSet = new Set(orderedScales);

    const ents = (ctx.interviews || [])
      .filter(e => selEntIds.indexOf(e.entrevista_id) !== -1 && allowedSet.has(e.instrumento_id))
      .sort((a, b) => {
        const ia = orderedScales.indexOf(a.instrumento_id), ib = orderedScales.indexOf(b.instrumento_id);
        if (ia !== ib) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        return String(a.fecha).localeCompare(String(b.fecha));
      });

    const pf = S.getPronounForms(S.inferPronouns(ctx.patient));
    const windowDays = Number(ctx.windowDays) > 0 ? Number(ctx.windowDays) : 30;

    // Alertas de seguridad sobre las evaluaciones seleccionadas
    const alerts = [];
    pacSubs.forEach(ps => {
      if (allowedSet.has('phq9') && ps.sc.phq9 && ps.sc.phq9.alertSafety) alerts.push(`PHQ-9 (${ps.dateStr}): ítem 9 = ${ps.sc.phq9.item9}/3 (ideación de muerte o autolesión).`);
      if (allowedSet.has('bsds') && ps.sc.bsds && ps.sc.bsds.item6Flag) alerts.push(`BSDS (${ps.dateStr}): marcó frase 6 (desesperanza o ideación suicida).`);
      if (allowedSet.has('msi_bpd') && ps.sc.msi_bpd && ps.sc.msi_bpd.alertSafety) alerts.push(`MSI-BPD (${ps.dateStr}): ítem 2 positivo (autolesiones o intento suicida).`);
    });
    ents.forEach(ev => {
      if (ev.instrumento_id === 'cssrs') {
        const r = S.scoreInterview('cssrs', ev.datos);
        if (r.level === 'alerta') alerts.push(`C-SSRS (${S.formatDateAR(ev.fecha)}): ${r.label}.`);
      }
      if (ev.instrumento_id === 'madrs') {
        const r = S.scoreInterview('madrs', ev.datos);
        if (r.item10 >= 2) alerts.push(`MADRS (${S.formatDateAR(ev.fecha)}): ítem 10 = ${r.item10}/6.`);
      }
    });

    const hasMultiPac = pacSubs.length > 1;
    const hasMultiEnt = (() => {
      const cnt = {};
      ents.forEach(e => { cnt[e.instrumento_id] = (cnt[e.instrumento_id] || 0) + 1; });
      return Object.values(cnt).some(n => n > 1);
    })();
    const isLongitudinal = hasMultiPac || hasMultiEnt || (ctx.cgis && ctx.cgis.length > 1);

    return { pacSubs, infSubs, ents, orderedScales, pf, alerts, windowDays, isLongitudinal, cgis: ctx.cgis || [] };
  }

  /**
   * Nota metodológica condicional: agrega la segunda oración sobre adaptaciones/baremos
   * únicamente si alguna escala incluida NO cuenta con validación local completa.
   */
  function buildMethodNote(evCtx, reportCfg) {
    const S = window.AppScoring;
    const base = String(reportCfg.methodNote || '').trim();
    const adapt = String(reportCfg.methodNoteAdapt || '').trim();
    if (!base && !adapt) return '';
    if (!adapt) return base;
    const valMap = (S && S.SCALE_VALIDATION_STATUS) || {};
    const activeIds = new Set();
    evCtx.ents.forEach(e => activeIds.add(e.instrumento_id));
    evCtx.pacSubs.forEach(ps => evCtx.orderedScales.forEach(sid => { if (ps.sc[sid]) activeIds.add(sid); }));
    evCtx.infSubs.forEach(inf => evCtx.orderedScales.forEach(sid => { if (inf.sc[sid + '_allegado']) activeIds.add(sid); }));
    const needsAdaptNote = Array.from(activeIds).some(id => valMap[id] !== 'validacion_local');
    return needsAdaptNote ? (base ? base + ' ' + adapt : adapt) : base;
  }

  /**
   * Narrativa clínica para Historia Clínica (estilo médico-psiquiátrico, condicional, fuentes diferenciadas)
   */
  function buildHcNarrative(ctx, evCtx, reportCfg) {
    const S = window.AppScoring, { pacSubs, infSubs, ents, orderedScales, pf, isLongitudinal } = evCtx;
    const paras = [];
    if (reportCfg.hcIntroBase) paras.push(reportCfg.hcIntroBase);

    const encParts = [];
    if (ents.length) {
      encParts.push(`En consulta se administraron instrumentos heteroadministrados: ${ents.map(e => `${(META_MAP[e.instrumento_id] && META_MAP[e.instrumento_id].name.split(' (')[0]) || e.instrumento_id.toUpperCase()} (${S.formatDateAR(e.fecha)})`).join(', ')}.`);
    }
    if (pacSubs.length === 1) {
      encParts.push(`El ${pacSubs[0].dateStr} se registró una evaluación transversal mediante escalas autoadministradas completadas ${pf.porPac}.`);
    } else if (pacSubs.length > 1) {
      encParts.push(`Se analizaron ${pacSubs.length} tomas longitudinales de escalas autoadministradas completadas ${pf.porPac} (${pacSubs.map(x => x.dateStr).join(', ')}).`);
    }
    if (infSubs.length) {
      encParts.push(`La evaluación se complementó con heteroinformes de ${infSubs.length} allegado(s): ${infSubs.map(x => `${x.label} (${x.dateStr})`).join('; ')}.`);
    }
    if (encParts.length) paras.push(encParts.join(' '));

    // Bloque 1: Heteroadministradas en consulta
    if (ents.length) {
      const byInst = {};
      ents.forEach(ev => { if (!byInst[ev.instrumento_id]) byInst[ev.instrumento_id] = []; byInst[ev.instrumento_id].push(ev); });
      const entLines = [];
      orderedScales.forEach(sid => {
        const list = byInst[sid]; if (!list || !list.length) return;
        const meta = META_MAP[sid] || { name: sid.toUpperCase() };
        if (list.length === 1) {
          const ev = list[0], r = S.scoreInterview(sid, ev.datos);
          entLines.push(`• ${meta.name} (${S.formatDateAR(ev.fecha)}): ${getInterviewShortScore(sid, r)} — ${r.diagnostico_label || r.label}.`);
        } else {
          const chain = list.map(ev => {
            const r = S.scoreInterview(sid, ev.datos);
            return `${S.formatDateAR(ev.fecha)}: ${getInterviewShortScore(sid, r)} (${r.diagnostico_label || r.label})`;
          }).join(' → ');
          entLines.push(`• ${meta.name}: ${chain}.`);
        }
      });
      if (entLines.length) paras.push('Instrumentos heteroadministrados (evaluación clínica en consulta):\n' + entLines.join('\n'));
    }

    // Bloque 2: Autoadministradas del paciente
    const autoLines = [];
    orderedScales.forEach(sid => {
      const meta = META_MAP[sid];
      if (!meta || meta.modality === 'hetero') return;
      const points = pacSubs.filter(ps => !!ps.sc[sid]).map(ps => ({ dateStr: ps.dateStr, obj: ps.sc[sid] }));
      if (!points.length) return;
      if (points.length === 1) {
        const p0 = points[0];
        autoLines.push(`• ${meta.name} (${p0.dateStr}): ${getScaleShortScore(sid, p0.obj)} — ${p0.obj.resultado || p0.obj.levelLabel || p0.obj.band}.`);
      } else {
        const pFirst = points[0], pLast = points[points.length - 1];
        const midStr = points.length > 2 ? ' → ' + points.slice(1, -1).map(m => `${m.dateStr}: ${getScaleShortScore(sid, m.obj)}`).join(' → ') : '';
        autoLines.push(`• ${meta.name}: basal (${pFirst.dateStr}) ${getScaleShortScore(sid, pFirst.obj)} (${pFirst.obj.resultado || pFirst.obj.levelLabel || pFirst.obj.band})${midStr} → último control (${pLast.dateStr}) ${getScaleShortScore(sid, pLast.obj)} (${pLast.obj.resultado || pLast.obj.levelLabel || pLast.obj.band}).`);
      }
    });
    if (autoLines.length) {
      paras.push((isLongitudinal ? 'Escalas autoadministradas (autorreporte — evolución):\n' : 'Escalas autoadministradas (autorreporte):\n') + autoLines.join('\n'));
    }

    // Bloque 3: Heteroinformes de allegados
    if (infSubs.length) {
      const infLines = [];
      ['baars_infancia', 'baars_actual', 'bdefs_lf', 'bfis_lf'].forEach(sid => {
        if (orderedScales.indexOf(sid) === -1) return;
        const infKey = sid + '_allegado';
        const matches = infSubs.filter(x => !!x.sc[infKey]);
        if (!matches.length) return;
        const meta = META_MAP[sid] || { name: sid };
        const txt = matches.map(x => `${x.label} (${x.dateStr}): ${getScaleShortScore(sid, x.sc[infKey])} — ${x.sc[infKey].levelLabel}`).join('; ');
        infLines.push(`• ${meta.name}: ${txt}.`);
      });
      if (infLines.length) paras.push('Heteroinformes de allegados:\n' + infLines.join('\n'));
    }

    // CGI
    if (ctx.cgis && ctx.cgis.length) {
      const sortedCgi = ctx.cgis.slice().sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
      const cgiTxt = sortedCgi.map(c => `${S.formatDateAR(c.fecha)} (CGI-S ${c.cgi_s || '—'}${c.cgi_i ? ', CGI-I ' + c.cgi_i : ''})`).join(' → ');
      paras.push(`Impresión Clínica Global (CGI): ${cgiTxt}.`);
    }

    return paras.join('\n\n');
  }

  /**
   * Narrativa formal en TERCERA PERSONA para Paciente / Interconsulta (integra las 3 fuentes sin citas textuales de allegados)
   */
  function buildPatientNarrative(ctx, evCtx, reportCfg) {
    const S = window.AppScoring, { pacSubs, infSubs, ents, orderedScales, pf, isLongitudinal } = evCtx;
    const paras = [];
    if (reportCfg.pacIntroBase) paras.push(reportCfg.pacIntroBase);

    // Encuadre de fuentes en tercera persona formal
    const fuentes = [];
    if (ents.length) fuentes.push(`evaluación clínica heteroadministrada en consulta (${ents.map(e => `${(META_MAP[e.instrumento_id] && META_MAP[e.instrumento_id].name.split(' (')[0]) || e.instrumento_id.toUpperCase()} — ${S.formatDateAR(e.fecha)}`).join(', ')})`);
    if (pacSubs.length === 1) fuentes.push(`escalas autoadministradas completadas ${pf.porPac} el ${pacSubs[0].dateStr}`);
    else if (pacSubs.length > 1) fuentes.push(`${pacSubs.length} evaluaciones longitudinales autoadministradas completadas ${pf.porPac} (${pacSubs.map(x => x.dateStr).join(', ')})`);
    if (infSubs.length) fuentes.push(`heteroinformes aportados por ${infSubs.length} allegado(s) (${infSubs.map(x => `${x.label}, ${x.dateStr}`).join('; ')})`);
    if (fuentes.length) {
      paras.push(`La evaluación comprendió: ${fuentes.join('; ')}.`);
    }

    // Hallazgos en instrumentos heteroadministrados en consulta
    if (ents.length) {
      const entSummaries = ents.map(ev => {
        const r = S.scoreInterview(ev.instrumento_id, ev.datos);
        const m = META_MAP[ev.instrumento_id] || { name: ev.instrumento_id.toUpperCase() };
        return `${m.name} (${S.formatDateAR(ev.fecha)}): ${r.diagnostico_label || r.label}`;
      });
      paras.push(`En los instrumentos heteroadministrados en consulta se registró: ${entSummaries.join('; ')}.`);
    }

    // Hallazgos en escalas autoadministradas (transversal o longitudinal)
    if (pacSubs.length) {
      const first = pacSubs[0], last = pacSubs[pacSubs.length - 1], isMulti = pacSubs.length > 1;
      const basalPos = [], currentPos = [], improved = [];
      orderedScales.forEach(sid => {
        const m = META_MAP[sid]; if (!m || m.modality === 'hetero') return;
        const oFirst = first.sc[sid], oLast = last.sc[sid];
        if (oFirst && (oFirst.level === 'significativo' || oFirst.level === 'alerta')) basalPos.push(m.name);
        if (oLast && (oLast.level === 'significativo' || oLast.level === 'alerta')) currentPos.push(m.name);
        if (isMulti && oFirst && oLast) {
          const rMap = { esperable: 1, subumbral: 2, significativo: 3, alerta: 4 };
          if ((rMap[oFirst.level] || 1) > (rMap[oLast.level] || 1)) improved.push(m.name);
        }
      });

      if (isMulti) {
        let evTxt = `En las escalas autoadministradas, entre la evaluación inicial (${first.dateStr}) y el último control (${last.dateStr})`;
        if (improved.length) evTxt += ` se objetiva una evolución favorable en ${improved.join(', ')}.`;
        else if (currentPos.length) evTxt += ` persisten indicadores clínicamente significativos en ${currentPos.join(', ')}.`;
        else evTxt += ` los puntajes se mantuvieron dentro de rangos esperables.`;
        if (basalPos.length && !currentPos.length) {
          evTxt += ` Los indicadores inicialmente elevados (${basalPos.join(', ')}) remitieron hacia rangos esperables.`;
        } else if (currentPos.length && improved.length) {
          evTxt += ` Actualmente permanecen como focos clínicos prioritarios: ${currentPos.join(', ')}.`;
        }
        paras.push(evTxt);
      } else {
        if (currentPos.length) {
          paras.push(`En las escalas autoadministradas del ${last.dateStr}, se observaron puntajes clínicamente significativos en: ${currentPos.join(', ')}.`);
        } else {
          paras.push(`En las escalas autoadministradas del ${last.dateStr}, las dimensiones evaluadas se ubicaron dentro de rangos esperables o leves.`);
        }
      }
    }

    // Síntesis sobria de heteroinformes (sin comentarios literales)
    if (infSubs.length) {
      const infPosScales = [];
      ['baars_infancia', 'baars_actual', 'bdefs_lf', 'bfis_lf'].forEach(sid => {
        if (orderedScales.indexOf(sid) === -1) return;
        const k = sid + '_allegado';
        const matches = infSubs.filter(x => !!x.sc[k]);
        if (!matches.length) return;
        const pos = matches.filter(x => x.sc[k].level === 'significativo' || x.sc[k].level === 'alerta');
        const m = META_MAP[sid] || { name: sid };
        if (pos.length) infPosScales.push(`${m.name} (${pos.map(x => x.label).join(', ')})`);
      });
      if (infPosScales.length) {
        paras.push(`En el contraste mediante heteroinformes de allegados se informaron indicadores significativos en: ${infPosScales.join('; ')}.`);
      } else {
        paras.push(`En el contraste mediante heteroinformes de allegados los puntajes reportados se ubicaron en rangos leves o esperables.`);
      }
    }

    return paras.join('\n\n');
  }

  /**
   * Busca la toma del paciente contemporánea a los allegados (regla gráfica estricta:
   * las barras multi-informante comparan solo tomas de la misma ventana temporal; nunca basal + control en barras).
   */
  function pickContemporaneousPacSub(pacSubs, infList, sid, windowDays) {
    const S = window.AppScoring;
    const withScale = pacSubs.filter(ps => !!ps.sc[sid]);
    if (!withScale.length) return null;
    if (!infList.length) return withScale[withScale.length - 1];
    // Encontrar la toma del paciente que maximiza allegados dentro de windowDays (y en empate la más cercana al promedio de fechas de allegados)
    let best = null, bestCount = -1, bestDist = Infinity;
    withScale.forEach(ps => {
      let inWin = 0, totalDist = 0;
      infList.forEach(inf => {
        const d = S.daysDiffIso(ps.dateIso, inf.dateIso);
        if (d !== null && d <= windowDays) inWin++;
        totalDist += (d !== null ? d : 9999);
      });
      if (inWin > bestCount || (inWin === bestCount && totalDist < bestDist)) {
        best = ps; bestCount = inWin; bestDist = totalDist;
      }
    });
    return best;
  }

  /**
   * Gráficos para PDF siguiendo el ORDEN MAESTRO ÚNICO y OPCIÓN 2:
   * Para cada escala en orderedScales:
   *   1) Contraste multi-informante (solo ventana contemporánea) o perfil dimensional de corte
   *   2) Curva de evolución longitudinal (solo cuando hay ≥2 fechas)
   */
  function buildChartsForPrint(evCtx, isPatientReport, showCutoffs) {
    const S = window.AppScoring, C = window.AppCharts;
    const { pacSubs, infSubs, ents, orderedScales, windowDays, cgis } = evCtx;
    const boxes = [];

    const getLatestPac = (sid) => {
      for (let i = pacSubs.length - 1; i >= 0; i--) {
        if (pacSubs[i].sc[sid]) return pacSubs[i];
      }
      return null;
    };

    const EVO_SINGLE_DEFS = {
      // Heteroadministradas
      bipolarity_index: { kind: 'ent', title: 'Evolución — Bipolarity Index (En consulta)', max: 100, unit: '/100', cut: { value: 50, label: 'Alta prob. (50)', color: 'warn' } },
      ymrs:             { kind: 'ent', title: 'Evolución — YMRS (En consulta)', max: 60, unit: '/60', cut: { value: 13, label: 'Hipo. (13)', color: 'warn' } },
      fast:             { kind: 'ent', title: 'Evolución — FAST (En consulta)', max: 72, unit: '/72', cut: { value: 21, label: 'Mod. (21)', color: 'warn' } },
      madrs:            { kind: 'ent', title: 'Evolución — MADRS (En consulta)', max: 60, unit: '/60', cut: { value: 20, label: 'Mod. (20)', color: 'warn' } },
      ybocs:            { kind: 'ent', title: 'Evolución — Y-BOCS (En consulta)', max: 40, unit: '/40', cut: { value: 16, label: 'Mod. (16)', color: 'warn' } },
      // Autoadministradas
      phq9:             { kind: 'pac', title: 'Evolución — PHQ-9 (Depresión)', fn: s => s.phq9 ? s.phq9.sum : null, max: 27, unit: '/27', cut: { value: 10, label: 'Corte (10)', color: 'warn' } },
      isi:              { kind: 'pac', title: 'Evolución — ISI (Insomnio)', fn: s => s.isi ? s.isi.sum : null, max: 28, unit: '/28', cut: { value: 15, label: 'Clín. (15)', color: 'alert' } },
      ess:              { kind: 'pac', title: 'Evolución — Epworth ESS (Somnolencia)', fn: s => s.ess ? s.ess.sum : null, max: 24, unit: '/24', cut: { value: 11, label: 'Leve (11)', color: 'warn' } },
      gad7:             { kind: 'pac', title: 'Evolución — GAD-7 (Ansiedad)', fn: s => s.gad7 ? s.gad7.sum : null, max: 21, unit: '/21', cut: { value: 10, label: 'Corte (10)', color: 'warn' } },
      spin:             { kind: 'pac', title: 'Evolución — SPIN (Ansiedad social)', fn: s => s.spin ? s.spin.sum : null, max: 68, unit: '/68', cut: { value: 19, label: 'Tamiz. (19)', color: 'warn' } },
      pdss_sr:          { kind: 'pac', title: 'Evolución — PDSS-SR (Pánico)', fn: s => s.pdss_sr ? s.pdss_sr.sum : null, max: 28, unit: '/28', cut: { value: 6, label: 'Corte (6)', color: 'warn' } },
      ocir:             { kind: 'pac', title: 'Evolución — OCI-R (TOC)', fn: s => s.ocir ? s.ocir.sum : null, max: 72, unit: '/72', cut: { value: 21, label: 'Corte (21)', color: 'warn' } },
      pcl5:             { kind: 'pac', title: 'Evolución — PCL-5 (TEPT)', fn: s => s.pcl5 ? s.pcl5.sum : null, max: 80, unit: '/80', cut: { value: 33, label: 'Corte (33)', color: 'alert' } },
      ders_sf:          { kind: 'pac', title: 'Evolución — DERS-SF (Regulación emocional)', fn: s => s.ders_sf ? s.ders_sf.sum : null, max: 90, unit: '/90', cut: { value: 55, label: 'Marc. (55)', color: 'warn' } },
      asrs_v11:         { kind: 'pac', title: 'Evolución — ASRS v1.1 (Parte A)', fn: s => s.asrs_v11 ? s.asrs_v11.partAShaded : null, max: 6, unit: '/6', cut: { value: 4, label: 'Corte (≥4)', color: 'alert' } },
      aci_cds:          { kind: 'pac', title: 'Evolución — ACI (Núcleo CDS)', fn: s => s.aci_cds ? s.aci_cds.core10.sum : null, max: 30, unit: '/30', cut: { value: 15, label: 'Mod. (15)', color: 'warn' } },
      bdefs_lf:         { kind: 'pac', title: 'Evolución — BDEFS-LF (Puntaje total)', fn: s => s.bdefs_lf ? s.bdefs_lf.total.sum : null, max: 356, unit: '', cut: { value: 222, label: 'Ref. (222)', color: 'warn' } },
      bfis_lf:          { kind: 'pac', title: 'Evolución — BFIS-LF (Deterioro medio)', fn: s => s.bfis_lf && s.bfis_lf.mean !== null ? Number(s.bfis_lf.mean.toFixed(2)) : null, max: 9, unit: '/9', cut: { value: 5, label: 'Mod. (5)', color: 'warn' } },
      audit:            { kind: 'pac', title: 'Evolución — AUDIT (Alcohol)', fn: s => s.audit ? s.audit.sum : null, max: 40, unit: '/40', cut: { value: 8, label: 'Riesgo (8)', color: 'warn' } },
      dast10:           { kind: 'pac', title: 'Evolución — DAST-10 (Sustancias)', fn: s => s.dast10 ? s.dast10.sum : null, max: 10, unit: '/10', cut: { value: 3, label: 'Mod. (3)', color: 'warn' } },
      msi_bpd:          { kind: 'pac', title: 'Evolución — MSI-BPD', fn: s => s.msi_bpd ? s.msi_bpd.yesCount : null, max: 10, unit: '/10', cut: { value: 7, label: 'Corte (7)', color: 'alert' } },
      bes:              { kind: 'pac', title: 'Evolución — BES (Atracones)', fn: s => s.bes ? s.bes.sum : null, max: 46, unit: '/46', cut: { value: 18, label: 'Mod. (18)', color: 'warn' } },
      who5:             { kind: 'pac', title: 'Evolución — WHO-5 (Bienestar OMS)', fn: s => s.who5 ? s.who5.pct : null, max: 100, unit: '%', cut: { value: 50, label: 'Umbral (50%)', color: 'warn' } },
      fibser:           { kind: 'pac', title: 'Evolución — FIBSER (Interferencia RAM)', fn: s => s.fibser ? s.fibser.burden : null, max: 6, unit: '/6', cut: { value: 3, label: 'Revisar (3)', color: 'warn' } },
      salsex:           { kind: 'pac', title: 'Evolución — PRSexDQ-SALSEX (Esfera sexual)', fn: s => s.salsex ? s.salsex.sum : null, max: 15, unit: '/15', cut: { value: 6, label: 'Mod. (6)', color: 'warn' } }
    };

    const transversalBars = [];
    const addTransversal = (label, val, max, warnAt, alertAt) => {
      transversalBars.push({ label, value: Math.round((val / max) * 100), valLabel: `${val}/${max}`, color: val >= alertAt ? 'alert' : (val >= warnAt ? 'warn' : 'var(--ch-p0)') });
    };

    orderedScales.forEach(sid => {
      const meta = META_MAP[sid];
      if (!meta) return;

      // --- A. Instrumentos heteroadministrados en consulta ---
      if (meta.modality === 'hetero') {
        const list = ents.filter(e => e.instrumento_id === sid);
        if (!list.length) return;
        const latest = list[list.length - 1];
        const r = S.scoreInterview(sid, latest.datos);
        if (sid === 'bipolarity_index' && r.domains) {
          const dm = r.domains;
          boxes.push({
            title: `Bipolarity Index — Heteroadministrada (${S.formatDateAR(latest.fecha)})`,
            svg: C.svgHorizontalBars([
              { label: 'Características episodio', value: dm.episodio, valLabel: `${dm.episodio ?? '—'}/20`, color: 'var(--ch-p0)' },
              { label: 'Edad de inicio', value: dm.inicio, valLabel: `${dm.inicio ?? '—'}/20`, color: 'var(--ch-p1)' },
              { label: 'Curso evolutivo', value: dm.curso, valLabel: `${dm.curso ?? '—'}/20`, color: 'var(--ch-p0)' },
              { label: 'Respuesta a tratamiento', value: dm.respuesta, valLabel: `${dm.respuesta ?? '—'}/20`, color: 'var(--ch-p1)' },
              { label: 'Antecedentes familiares', value: dm.familia, valLabel: `${dm.familia ?? '—'}/20`, color: 'var(--ch-p0)' }
            ], 20, { padL: 215, cutoffs: showCutoffs ? [{ value: 10, label: 'Ref. (10)', color: 'warn' }] : [] })
          });
        } else if (sid === 'fast' && Array.isArray(r.domains)) {
          boxes.push({
            title: `FAST — Funcionamiento · Heteroadministrada (${S.formatDateAR(latest.fecha)})`,
            svg: C.svgHorizontalBars(r.domains.map(d => ({ label: d.label, value: Math.round((d.sum / d.max) * 100), valLabel: `${d.sum}/${d.max}`, color: (d.sum / d.max) >= 0.5 ? 'alert' : ((d.sum / d.max) >= 0.25 ? 'warn' : 'var(--ch-p0)') })), 100, { padL: 215, cutoffs: showCutoffs ? [{ value: 30, label: 'Ref. 30%', color: 'warn' }] : [] })
          });
        } else if (sid === 'ybocs') {
          boxes.push({
            title: `Y-BOCS — Obsesiones y Compulsiones · Heteroadministrada (${S.formatDateAR(latest.fecha)})`,
            svg: C.svgHorizontalBars([
              { label: 'Obsesiones', value: r.obs, valLabel: `${r.obs}/20`, color: r.obs >= 12 ? 'alert' : (r.obs >= 8 ? 'warn' : 'var(--ch-p0)') },
              { label: 'Compulsiones', value: r.comp, valLabel: `${r.comp}/20`, color: r.comp >= 12 ? 'alert' : (r.comp >= 8 ? 'warn' : 'var(--ch-p1)') }
            ], 20, { padL: 215, cutoffs: showCutoffs ? [{ value: 8, label: 'Mod. (8)', color: 'warn' }] : [] })
          });
        }
        // Curva evolutiva de la entrevista si tiene ≥2 fechas
        const edef = EVO_SINGLE_DEFS[sid];
        if (edef && list.length >= 2) {
          const pts = list.map(ev => ({ label: S.formatDateAR(ev.fecha), value: S.scoreInterview(sid, ev.datos).total })).filter(p => p.value !== undefined && p.value !== null);
          if (pts.length >= 2) boxes.push({ title: edef.title, svg: C.svgLineChart(pts, edef.max, edef.unit, showCutoffs ? edef.cut : null) });
        }
        return;
      }

      // --- B. Escalas autoadministradas (y multi-informante) ---
      if (sid === 'baars_infancia') {
        const biPac = getLatestPac('baars_infancia');
        const biInf = infSubs.filter(x => x.sc.baars_infancia_allegado);
        if (biPac || biInf.length) {
          const series = [];
          if (biPac) series.push({ idx: 0, label: `Paciente (${biPac.dateStr})`, values: [biPac.sc.baars_infancia.inat.count3, biPac.sc.baars_infancia.hi.count3], valLabels: [`${biPac.sc.baars_infancia.inat.count3}/9`, `${biPac.sc.baars_infancia.hi.count3}/9`] });
          biInf.forEach(x => { const b = x.sc.baars_infancia_allegado; series.push({ idx: x.idx, label: `${x.label} (${x.dateStr})`, values: [b.inat.count3, b.hi.count3], valLabels: [`${b.inat.count3}/9`, `${b.hi.count3}/9`] }); });
          boxes.push({
            title: 'BAARS-IV Infancia (5 a 12 años) — Contraste multi-informante',
            svg: C.svgGroupedVerticalBars([{ label: 'Inatención infancia' }, { label: 'Hiperact./Imp. infancia' }], series, {
              maxVal: 9, height: 220, showLegend: series.length > 1,
              cutoffs: showCutoffs ? [{ value: 3, label: 'Crit. B (≥3)', color: 'warn' }, { value: 6, label: 'Infantil (≥6)', color: 'alert' }] : []
            })
          });
        }
        return;
      }

      if (sid === 'baars_actual') {
        const baInfAll = infSubs.filter(x => x.sc.baars_actual_allegado);
        const refPac = pickContemporaneousPacSub(pacSubs, baInfAll, 'baars_actual', windowDays);
        const baInfWin = refPac ? baInfAll.filter(x => { const d = S.daysDiffIso(refPac.dateIso, x.dateIso); return d === null || d <= windowDays; }) : baInfAll;
        const pacCount = pacSubs.filter(ps => !!ps.sc.baars_actual).length;

        // 1) Contraste multi-informante (o perfil de corte si es toma única)
        if ((refPac && (baInfWin.length || pacCount === 1)) || (!refPac && baInfWin.length)) {
          const series = [];
          if (refPac) {
            const o = refPac.sc.baars_actual;
            series.push({ idx: 0, label: `Paciente (${refPac.dateStr})`, values: [o.inat.count3, o.hi.count3, o.sct.count3], valLabels: [`${o.inat.count3}/9`, `${o.hi.count3}/9`, `${o.sct.count3}/9`] });
          }
          baInfWin.forEach(x => {
            const b = x.sc.baars_actual_allegado;
            series.push({ idx: x.idx, label: `${x.label} (${x.dateStr})`, values: [b.inat.count3, b.hi.count3, b.sct.count3], valLabels: [`${b.inat.count3}/9`, `${b.hi.count3}/9`, `${b.sct.count3}/9`] });
          });
          boxes.push({
            title: baInfWin.length ? `BAARS-IV Actual + SCT — Contraste multi-informante (${refPac ? refPac.dateStr : ''})` : `BAARS-IV Actual + SCT (${refPac.dateStr})`,
            svg: C.svgGroupedVerticalBars([{ label: 'Inatención' }, { label: 'Hiperact./Imp.' }, { label: 'SCT / CDS' }], series, {
              maxVal: 9, height: 220, showLegend: series.length > 1,
              cutoffs: showCutoffs ? [{ value: 5, label: 'Corte adulto (≥5)', color: 'alert' }] : []
            })
          });
        }
        // 2) Curva evolutiva longitudinal si hay ≥2 tomas
        if (pacCount >= 2) {
          const pI = [], pH = [], pS = [];
          pacSubs.forEach(ps => {
            if (!ps.sc.baars_actual) return;
            pI.push({ label: ps.dateStr, value: ps.sc.baars_actual.inat.count3 });
            pH.push({ label: ps.dateStr, value: ps.sc.baars_actual.hi.count3 });
            pS.push({ label: ps.dateStr, value: ps.sc.baars_actual.sct.count3 });
          });
          boxes.push({
            title: 'Evolución longitudinal — BAARS-IV Actual + SCT (autorreporte)',
            svg: C.svgMultiLineChart([
              { idx: 0, label: 'Inatención', points: pI },
              { idx: 1, label: 'Hiperact./Imp.', points: pH },
              { idx: 2, label: 'SCT / CDS', points: pS }
            ], 9, '/9', showCutoffs ? { value: 5, label: 'Corte adulto (≥5)', color: 'alert' } : null)
          });
        }
        return;
      }

      if (sid === 'bdefs_lf') {
        const bdInfAll = infSubs.filter(x => x.sc.bdefs_lf_allegado);
        const refPac = pickContemporaneousPacSub(pacSubs, bdInfAll, 'bdefs_lf', windowDays);
        const bdInfWin = refPac ? bdInfAll.filter(x => { const d = S.daysDiffIso(refPac.dateIso, x.dateIso); return d === null || d <= windowDays; }) : bdInfAll;
        const pacCount = pacSubs.filter(ps => !!ps.sc.bdefs_lf).length;

        // 1) Contraste multi-informante contemporáneo o perfil dimensional actual (horizontal, ancho completo)
        if (refPac || bdInfWin.length) {
          const primary = (refPac && refPac.sc.bdefs_lf) || bdInfWin[0].sc.bdefs_lf_allegado;
          const series = [];
          if (refPac) {
            const b = refPac.sc.bdefs_lf;
            series.push({ idx: 0, label: `Paciente (${refPac.dateStr})`, values: b.dimensions.map(d => Number((d.mean || 0).toFixed(2))), valLabels: b.dimensions.map(d => S.formatNum(d.mean, 2)) });
          }
          bdInfWin.forEach(x => {
            const b = x.sc.bdefs_lf_allegado;
            series.push({ idx: x.idx, label: `${x.label} (${x.dateStr})`, values: b.dimensions.map(d => Number((d.mean || 0).toFixed(2))), valLabels: b.dimensions.map(d => S.formatNum(d.mean, 2)) });
          });
          boxes.push({
            title: bdInfWin.length ? `BDEFS-LF — Funciones Ejecutivas · Contraste multi-informante (${refPac ? refPac.dateStr : ''})` : `BDEFS-LF — Funciones Ejecutivas por dimensión (${refPac.dateStr})`,
            svg: C.svgGroupedHorizontalBars(primary.dimensions.map(d => ({ label: d.label })), series, 4, {
              padL: 215, showLegend: series.length > 1, warnCut: 2.0, alertCut: 2.5,
              cutoffs: showCutoffs ? [{ value: 2.0, label: 'Mod. (2,0)', color: 'warn' }, { value: 2.5, label: 'Marc. (2,5)', color: 'alert' }] : []
            })
          });
        }
        // 2) Curva evolutiva longitudinal si hay ≥2 tomas
        if (pacCount >= 2) {
          const pts = pacSubs.filter(ps => !!ps.sc.bdefs_lf).map(ps => ({ label: ps.dateStr, value: ps.sc.bdefs_lf.total.sum }));
          boxes.push({
            title: 'Evolución longitudinal — BDEFS-LF (Puntaje total · autorreporte)',
            svg: C.svgLineChart(pts, 356, '', showCutoffs ? { value: 222, label: 'Ref. (222)', color: 'warn' } : null)
          });
        }
        return;
      }

      if (sid === 'bfis_lf') {
        const bfInfAll = infSubs.filter(x => x.sc.bfis_lf_allegado);
        const refPac = pickContemporaneousPacSub(pacSubs, bfInfAll, 'bfis_lf', windowDays);
        const bfInfWin = refPac ? bfInfAll.filter(x => { const d = S.daysDiffIso(refPac.dateIso, x.dateIso); return d === null || d <= windowDays; }) : bfInfAll;
        const pacCount = pacSubs.filter(ps => !!ps.sc.bfis_lf).length;

        // 1) Contraste multi-informante contemporáneo o perfil actual (horizontal, ancho completo)
        if (refPac || bfInfWin.length) {
          const primary = (refPac && refPac.sc.bfis_lf) || bfInfWin[0].sc.bfis_lf_allegado;
          const series = [];
          if (refPac) {
            const b = refPac.sc.bfis_lf;
            series.push({ idx: 0, label: `Paciente (${refPac.dateStr})`, values: b.domains.map(d => d.value), isNo: b.domains.map(d => d.isNo) });
          }
          bfInfWin.forEach(x => {
            const b = x.sc.bfis_lf_allegado;
            series.push({ idx: x.idx, label: `${x.label} (${x.dateStr})`, values: b.domains.map(d => d.value), isNo: b.domains.map(d => d.isNo) });
          });
          boxes.push({
            title: bfInfWin.length ? `BFIS-LF — Deterioro funcional · Contraste multi-informante (${refPac ? refPac.dateStr : ''})` : `BFIS-LF — Deterioro funcional por área (${refPac.dateStr})`,
            svg: C.svgGroupedHorizontalBars(primary.domains.map(d => ({ label: d.name })), series, 9, {
              padL: 215, showLegend: series.length > 1,
              cutoffs: showCutoffs ? [{ value: 5, label: 'Mod. (5)', color: 'warn' }, { value: 7, label: 'Grave (7)', color: 'alert' }] : []
            })
          });
        }
        // 2) Curva evolutiva longitudinal si hay ≥2 tomas
        if (pacCount >= 2) {
          const pts = pacSubs.filter(ps => ps.sc.bfis_lf && ps.sc.bfis_lf.mean !== null).map(ps => ({ label: ps.dateStr, value: Number(ps.sc.bfis_lf.mean.toFixed(2)) }));
          if (pts.length >= 2) {
            boxes.push({
              title: 'Evolución longitudinal — BFIS-LF (Deterioro medio · autorreporte)',
              svg: C.svgLineChart(pts, 9, '/9', showCutoffs ? { value: 5, label: 'Mod. (5)', color: 'warn' } : null)
            });
          }
        }
        return;
      }

      // Perfiles multidimensionales de otras escalas (última toma) + su evolución si tiene ≥2 tomas
      const latestPs = getLatestPac(sid);
      const scObj = latestPs ? latestPs.sc[sid] : null;
      if (scObj) {
        if (sid === 'gsq') {
          boxes.push({
            title: `GSQ — Perfil Sensorial de Glasgow (${latestPs.dateStr})`,
            svg: C.svgGroupedVerticalBars(scObj.modalities.map(md => ({ label: md.label.slice(0, 6) + '.' })), [
              { idx: 0, label: 'Hipersensibilidad', values: scObj.modalities.map(md => md.hyper), valLabels: scObj.modalities.map(md => String(md.hyper)) },
              { idx: 1, label: 'Hiposensibilidad', values: scObj.modalities.map(md => md.hypo), valLabels: scObj.modalities.map(md => String(md.hypo)) }
            ], { maxVal: 12, height: 220, showLegend: true, cutoffs: showCutoffs ? [{ value: 7, label: 'Elev. (7/12)', color: 'warn' }] : [] })
          });
        } else if (sid === 'aq50') {
          boxes.push({
            title: `AQ-50 — Dominios del Espectro Autista (${latestPs.dateStr})`,
            svg: C.svgHorizontalBars(scObj.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/10`, color: s.sum >= 6 ? 'alert' : 'var(--ch-p0)' })), 10, { padL: 215, cutoffs: showCutoffs ? [{ value: 6, label: 'Ref. (6)', color: 'warn' }] : [] })
          });
        } else if (sid === 'raads_r') {
          boxes.push({
            title: `RAADS-R — Dominios (${latestPs.dateStr})`,
            svg: C.svgHorizontalBars(scObj.subscales.map(s => ({ label: s.label, value: s.pct, valLabel: `${s.sum}/${s.max}`, color: s.sum >= s.cut ? 'alert' : 'var(--ch-p0)' })), 100, { padL: 215, cutoffs: showCutoffs ? [{ value: 30, label: 'Ref. ~30%', color: 'warn' }] : [] })
          });
        } else if (sid === 'ocir') {
          boxes.push({
            title: `OCI-R — Subescalas (${latestPs.dateStr})`,
            svg: C.svgHorizontalBars(scObj.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/12`, color: s.sum >= 6 ? 'alert' : (s.sum >= 4 ? 'warn' : 'var(--ch-p0)') })), 12, { padL: 215, cutoffs: showCutoffs ? [{ value: 6, label: 'Elev. (6)', color: 'warn' }] : [] })
          });
        } else if (sid === 'pcl5') {
          boxes.push({
            title: `PCL-5 — Clusters DSM-5 (${latestPs.dateStr})`,
            svg: C.svgHorizontalBars([{ label: 'Total PCL-5', value: scObj.sum, valLabel: `${scObj.sum}/80`, color: scObj.sum >= 33 ? 'alert' : (scObj.sum >= 20 ? 'warn' : 'var(--ch-p0)') }, ...scObj.clusters.map(c => ({ label: c.label, value: Math.round((c.sum / c.max) * 80), valLabel: `${c.sum}/${c.max}`, color: c.count >= c.req ? 'var(--ch-p0)' : 'muted' }))], 80, { padL: 215, cutoffs: showCutoffs ? [{ value: 33, label: 'Corte (33)', color: 'alert' }] : [] })
          });
        } else if (sid === 'itq') {
          boxes.push({
            title: `ITQ — Clusters CIE-11 (${latestPs.dateStr})`,
            svg: C.svgHorizontalBars(scObj.clusters.map(c => ({ label: c.label, value: c.sum, valLabel: `${c.sum}/8${c.met ? ' ✓' : ''}`, color: c.met ? 'alert' : 'muted' })), 8, { padL: 215, cutoffs: showCutoffs ? [{ value: 2, label: 'Umbral (2)', color: 'warn' }] : [] })
          });
        } else if (sid === 'ders_sf') {
          boxes.push({
            title: `DERS-SF — Dimensiones de Regulación Emocional (${latestPs.dateStr})`,
            svg: C.svgHorizontalBars(scObj.subscales.map(s => ({ label: s.label, value: s.sum, valLabel: `${s.sum}/15`, color: s.sum >= 10 ? 'alert' : (s.sum >= 8 ? 'warn' : 'var(--ch-p0)') })), 15, { padL: 215, cutoffs: showCutoffs ? [{ value: 9, label: 'Elev. (9)', color: 'warn' }] : [] })
          });
        } else if (sid === 'phq9') addTransversal('PHQ-9 (Depresión)', scObj.sum, 27, 5, 10);
        else if (sid === 'gad7') addTransversal('GAD-7 (Ansiedad)', scObj.sum, 21, 5, 10);
        else if (sid === 'isi')  addTransversal('ISI (Insomnio)', scObj.sum, 28, 8, 15);
        else if (sid === 'ess')  addTransversal('Epworth ESS', scObj.sum, 24, 11, 13);
        else if (sid === 'spin') addTransversal('SPIN (Ansiedad social)', scObj.sum, 68, 19, 31);
        else if (sid === 'pdss_sr') addTransversal('PDSS-SR (Pánico)', scObj.sum, 28, 2, 6);
        else if (sid === 'raads14') addTransversal('RAADS-14', scObj.sum, 42, 10, 14);
        else if (sid === 'cat_q') addTransversal('CAT-Q (Camuflaje)', scObj.sum, 175, 100, 125);
        else if (sid === 'asrs_v11') addTransversal('ASRS v1.1 (Parte A)', scObj.partAShaded, 6, 3, 4);
        else if (sid === 'wurs25') addTransversal('WURS-25', scObj.sum, 100, 36, 46);
        else if (sid === 'aci_cds') addTransversal('ACI (Núcleo CDS)', scObj.core10.sum, 30, 15, 20);
        else if (sid === 'audit') addTransversal('AUDIT (Alcohol)', scObj.sum, 40, 8, 16);
        else if (sid === 'dast10') addTransversal('DAST-10 (Sustancias)', scObj.sum, 10, 1, 3);
        else if (sid === 'msi_bpd') addTransversal('MSI-BPD', scObj.yesCount, 10, 5, 7);
        else if (sid === 'bes') addTransversal('BES (Atracones)', scObj.sum, 46, 18, 27);
        else if (sid === 'salsex') addTransversal('PRSexDQ-SALSEX', scObj.sum, 15, 1, 6);
      }

      // Curva evolutiva de cualquier escala autoadministrada repetida (≥2 fechas)
      const edef = EVO_SINGLE_DEFS[sid];
      if (edef && edef.kind === 'pac') {
        const pts = [];
        pacSubs.forEach(ps => {
          const v = edef.fn(ps.sc);
          if (v !== null && v !== undefined) pts.push({ label: ps.dateStr, value: v });
        });
        if (pts.length >= 2) {
          boxes.push({ title: edef.title, svg: C.svgLineChart(pts, edef.max, edef.unit, showCutoffs ? edef.cut : null) });
        }
      }
    });

    // Perfil transversal compacto para escalas de puntaje único
    if (transversalBars.length) {
      const lastPac = pacSubs[pacSubs.length - 1];
      boxes.push({
        title: `Perfil transversal de escalas autoadministradas (${lastPac ? lastPac.dateStr : ''} · % del máximo)`,
        svg: C.svgHorizontalBars(transversalBars, 100, { padL: 215, cutoffs: showCutoffs ? [{ value: 38, label: 'Ref. clínica aprox.', color: 'warn' }] : [] })
      });
    }

    // Curva CGI-S si hay ≥2 registros en HC
    if (!isPatientReport && cgis && cgis.length >= 2) {
      const cgiPts = cgis.filter(c => c.cgi_s).slice().sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))).map(c => ({ label: S.formatDateAR(c.fecha), value: Number(c.cgi_s) }));
      if (cgiPts.length >= 2) {
        boxes.push({ title: 'Evolución — Impresión Clínica Global (CGI-S)', svg: C.svgLineChart(cgiPts, 7, '/7', null) });
      }
    }

    return boxes;
  }

  function buildCleanPrintHeader(title, reportCfg) {
    const profLine = [reportCfg.clinicianName, reportCfg.clinicianSubtitle, reportCfg.matricula].filter(Boolean).join(' · ');
    return `
      <div class="print-header-clean">
        <h1>${esc(title)}</h1>
        <p>${esc(profLine)}</p>
      </div>`;
  }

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

  function wrapPrintFrame(innerHtml) {
    return `
      <table class="print-sheet-frame">
        <thead><tr><td class="print-margin-top"></td></tr></thead>
        <tbody><tr><td class="print-sheet-body">${innerHtml}</td></tr></tbody>
        <tfoot><tr><td class="print-margin-bottom"></td></tr></tfoot>
      </table>`;
  }

  /**
   * Tabla 1: Instrumentos heteroadministrados en consulta
   */
  function buildInterviewsTableHtml(evCtx) {
    const S = window.AppScoring, { ents, orderedScales } = evCtx;
    if (!ents.length) return '';
    const dates = Array.from(new Set(ents.map(e => String(e.fecha).slice(0, 10)))).sort();
    const cols = dates.map(d => `<th>${esc(S.formatDateAR(d))}</th>`).join('');
    const rows = [];
    orderedScales.forEach(sid => {
      const meta = META_MAP[sid];
      if (!meta || meta.modality !== 'hetero') return;
      const list = ents.filter(e => e.instrumento_id === sid);
      if (!list.length) return;
      const latest = list[list.length - 1], latestR = S.scoreInterview(sid, latest.datos);
      const cells = dates.map(d => {
        const m = list.find(e => String(e.fecha).slice(0, 10) === d);
        return `<td>${m ? esc(getInterviewShortScore(sid, S.scoreInterview(sid, m.datos))) : '—'}</td>`;
      }).join('');
      rows.push(`<tr><td><strong>${esc(meta.name)}</strong></td>${cells}<td>${esc(latestR.diagnostico_label || latestR.label || '')}</td></tr>`);
    });
    if (!rows.length) return '';
    return `
      <div class="print-subtable-title">Instrumentos heteroadministrados (evaluación clínica en consulta)</div>
      <table class="print-table">
        <thead><tr><th>Instrumento</th>${cols}<th>Interpretación</th></tr></thead>
        <tbody>${rows.join('')}</tbody>
      </table>`;
  }

  /**
   * Tabla 2: Escalas autoadministradas (autorreporte)
   */
  function buildAutoTableHtml(evCtx, isPatient) {
    const { pacSubs, orderedScales } = evCtx;
    if (!pacSubs.length) return '';
    const cols = pacSubs.map(ps => `<th>${esc(ps.dateStr)}</th>`).join('');
    const rows = [];
    orderedScales.forEach(sid => {
      const meta = META_MAP[sid];
      if (!meta || meta.modality === 'hetero') return;
      const hasAny = pacSubs.some(ps => !!ps.sc[sid]);
      if (!hasAny) return;
      const lastObj = pacSubs.slice().reverse().map(ps => ps.sc[sid]).find(Boolean);
      const cells = pacSubs.map(ps => `<td>${ps.sc[sid] ? esc(getScaleShortScore(sid, ps.sc[sid])) : '—'}</td>`).join('');
      const reading = isPatient ? (lastObj.resultado || lastObj.levelLabel || lastObj.band || formalLevel(lastObj.level)) : (lastObj.resultado || lastObj.levelLabel || lastObj.band || '');
      rows.push(`<tr><td><strong>${esc(meta.name)}</strong></td>${cells}<td>${esc(reading)}</td></tr>`);
    });
    if (!rows.length) return '';
    return `
      <div class="print-subtable-title">Escalas autoadministradas (autorreporte)</div>
      <table class="print-table">
        <thead><tr><th>Instrumento</th>${cols}<th>Interpretación actual</th></tr></thead>
        <tbody>${rows.join('')}</tbody>
      </table>`;
  }

  /**
   * Tabla 3: Heteroinformes de allegados (sin comentarios literales)
   */
  function buildInformantsTableHtml(evCtx) {
    const { infSubs, orderedScales } = evCtx;
    if (!infSubs.length) return '';
    const rows = [];
    orderedScales.forEach(sid => {
      const meta = META_MAP[sid];
      if (!meta || meta.modality === 'hetero') return;
      const infKey = sid + '_allegado';
      const matches = infSubs.filter(x => !!x.sc[infKey]);
      if (!matches.length) return;
      matches.forEach(x => {
        const obj = x.sc[infKey];
        rows.push(`<tr><td><strong>${esc(meta.name)}</strong></td><td>${esc(x.label)}</td><td>${esc(x.dateStr)}</td><td>${esc(getScaleShortScore(sid, obj))}</td><td>${esc(obj.levelLabel || '')}</td></tr>`);
      });
    });
    if (!rows.length) return '';
    return `
      <div class="print-subtable-title">Heteroinformes de allegados</div>
      <table class="print-table">
        <thead><tr><th>Instrumento</th><th>Vínculo</th><th>Fecha</th><th>Resultado</th><th>Interpretación</th></tr></thead>
        <tbody>${rows.join('')}</tbody>
      </table>`;
  }

  /**
   * Anexo técnico diferenciado en 3 bloques (un concepto por fila)
   */
  function buildAnnexTableHtml(evCtx) {
    const { pacSubs, infSubs, ents, orderedScales } = evCtx;
    const trList = [];

    // 1. Heteroadministradas en consulta
    const entRows = [];
    orderedScales.forEach(sid => {
      const list = ents.filter(e => e.instrumento_id === sid);
      if (!list.length) return;
      const latest = list[list.length - 1];
      getInterviewAnnexRows(latest).forEach(r => entRows.push(r));
    });
    if (entRows.length) {
      trList.push(`<tr class="annex-group-row"><td colspan="3">INSTRUMENTOS HETEROADMINISTRADOS (EVALUACIÓN CLÍNICA EN CONSULTA)</td></tr>`);
      entRows.forEach(r => {
        const cls = r.isMain ? 'annex-main-row' : 'annex-sub-row';
        trList.push(`<tr class="${cls}"><td>${r.isMain ? `<strong>${esc(r.concepto)}</strong> <span class="annex-date">(${esc(r.dateStr)})</span>` : esc(r.concepto)}</td><td>${esc(r.valor)}</td><td>${esc(r.interpretacion)}</td></tr>`);
      });
    }

    // 2. Autoadministradas
    const latestMap = {};
    pacSubs.forEach(ps => {
      orderedScales.forEach(sid => {
        if (ps.sc[sid]) latestMap[sid] = { obj: ps.sc[sid], dateStr: ps.dateStr };
      });
    });
    const autoRows = [];
    orderedScales.forEach(sid => {
      if (!latestMap[sid]) return;
      getAnnexConceptRows(sid, latestMap[sid].obj, latestMap[sid].dateStr).forEach(r => autoRows.push(r));
    });
    if (autoRows.length) {
      trList.push(`<tr class="annex-group-row"><td colspan="3">ESCALAS AUTOADMINISTRADAS (AUTORREPORTE)</td></tr>`);
      autoRows.forEach(r => {
        const cls = r.isMain ? 'annex-main-row' : (r.isRef ? 'annex-ref-row' : 'annex-sub-row');
        trList.push(`<tr class="${cls}"><td>${r.isMain ? `<strong>${esc(r.concepto)}</strong> <span class="annex-date">(${esc(r.dateStr)})</span>` : esc(r.concepto)}</td><td>${esc(r.valor)}</td><td>${esc(r.interpretacion)}</td></tr>`);
      });
    }

    // 3. Heteroinformes de allegados
    const infRows = [];
    orderedScales.forEach(sid => {
      const infKey = sid + '_allegado';
      const matches = infSubs.filter(x => !!x.sc[infKey]);
      matches.forEach(x => {
        const meta = META_MAP[sid] || { name: sid };
        const obj = x.sc[infKey];
        infRows.push({ concepto: `${meta.name} — ${x.label}`, dateStr: x.dateStr, valor: getScaleShortScore(sid, obj), interpretacion: obj.levelLabel || '', isMain: true });
      });
    });
    if (infRows.length) {
      trList.push(`<tr class="annex-group-row"><td colspan="3">HETEROINFORMES DE ALLEGADOS</td></tr>`);
      infRows.forEach(r => {
        trList.push(`<tr class="annex-main-row"><td><strong>${esc(r.concepto)}</strong> <span class="annex-date">(${esc(r.dateStr)})</span></td><td>${esc(r.valor)}</td><td>${esc(r.interpretacion)}</td></tr>`);
      });
    }

    if (!trList.length) return '';
    return `
      <table class="print-table print-annex-table">
        <thead><tr><th>Concepto / Dimensión</th><th>Resultado</th><th>Interpretación / Referencia</th></tr></thead>
        <tbody>${trList.join('')}</tbody>
      </table>`;
  }

  function buildMetaDatesLine(evCtx) {
    const S = window.AppScoring;
    const parts = [];
    if (evCtx.pacSubs.length) parts.push(`Autorreporte: ${evCtx.pacSubs.map(x => x.dateStr).join(', ')}`);
    if (evCtx.ents.length) parts.push(`En consulta: ${Array.from(new Set(evCtx.ents.map(e => S.formatDateAR(e.fecha)))).join(', ')}`);
    if (evCtx.infSubs.length) parts.push(`Allegados: ${evCtx.infSubs.length}`);
    return parts.join(' · ') || 'Sin fechas registradas';
  }

  function buildHcPlainText(ctx, evCtx, opts) {
    const S = window.AppScoring, { patient, displayName } = ctx;
    const patLabel = opts.hideRealName ? patient.paciente_id : (displayName !== patient.paciente_id ? `${displayName} (${patient.paciente_id})` : patient.paciente_id);
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento);
    const methodTxt = buildMethodNote(evCtx, opts.reportCfg);
    const lines = [
      (opts.reportCfg.hcTitle || 'INFORME DE EVALUACIÓN PSICOMÉTRICA').toUpperCase(),
      `${opts.reportCfg.clinicianName}${opts.reportCfg.clinicianSubtitle ? ' · ' + opts.reportCfg.clinicianSubtitle : ''}${opts.reportCfg.matricula ? ' · ' + opts.reportCfg.matricula : ''}`,
      `${evCtx.pf.Pac}: ${patLabel} | Edad: ${age !== null ? age + ' años' : 's/d'} | Baremo: ${patient.baremo_bdefs || patient.sexo || 'Combinado'}`,
      ''
    ];
    if (evCtx.alerts.length) { lines.push('ALERTAS DE SEGURIDAD:', ...evCtx.alerts.map(a => '• ' + a), ''); }
    if (opts.narrative) { lines.push(opts.narrative, ''); }
    if (opts.notes) { lines.push('OBSERVACIONES CLÍNICAS:', opts.notes, ''); }
    if (methodTxt) { lines.push(methodTxt); }
    return lines.join('\n');
  }

  function buildHcPrintHtml(ctx, evCtx, opts) {
    const S = window.AppScoring, { patient, displayName } = ctx;
    const patLabel = opts.hideRealName ? patient.paciente_id : (displayName !== patient.paciente_id ? `${displayName} (${patient.paciente_id})` : patient.paciente_id);
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento);
    const charts = opts.includeCharts ? buildChartsForPrint(evCtx, false, opts.showCutoffs) : [];
    const entTable = buildInterviewsTableHtml(evCtx);
    const autoTable = buildAutoTableHtml(evCtx, false);
    const infTable = buildInformantsTableHtml(evCtx);
    const annexTable = buildAnnexTableHtml(evCtx);
    const methodTxt = buildMethodNote(evCtx, opts.reportCfg);

    const inner = `
      ${buildCleanPrintHeader(opts.reportCfg.hcTitle || 'Informe de Evaluación Psicométrica', opts.reportCfg)}
      <div class="print-meta">
        <div><strong>${esc(evCtx.pf.Pac)}:</strong> ${esc(patLabel)} · <strong>Edad:</strong> ${age !== null ? age + ' años' : 's/d'} · <strong>Baremo:</strong> ${esc(patient.baremo_bdefs || patient.sexo || 'Combinado')}</div>
        <div><strong>Evaluaciones:</strong> ${esc(buildMetaDatesLine(evCtx))}</div>
      </div>

      ${evCtx.alerts.length ? `<div class="print-alert-box"><strong>ALERTA DE SEGURIDAD / RIESGO SUICIDA:</strong><ul style="margin:4px 0 0;padding-left:18px;">${evCtx.alerts.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}

      <div class="print-section">
        <h2>${evCtx.isLongitudinal ? 'Síntesis clínica y evolución psicométrica' : 'Síntesis clínica psicométrica'}</h2>
        <div class="print-narrative">${esc(opts.narrative)}</div>
      </div>

      ${(entTable || autoTable || infTable) ? `
        <div class="print-section">
          <h2>${evCtx.isLongitudinal ? 'Tablas resumen por fuente y fecha' : 'Tablas resumen por fuente'}</h2>
          ${entTable}${autoTable}${infTable}
        </div>` : ''}

      ${charts.length ? `
        <div class="print-section print-charts-section">
          <h2>Perfil gráfico</h2>
          <div class="print-charts-stack">
            ${charts.map(b => `<div class="print-chart-box full-span"><div class="print-chart-title">${esc(b.title)}</div>${b.svg}</div>`).join('')}
          </div>
        </div>` : ''}

      ${annexTable ? `<div class="print-section"><h2>Detalle técnico por dimensión</h2>${annexTable}</div>` : ''}

      ${opts.notes ? `<div class="print-section"><h2>Observaciones clínicas</h2><div class="print-narrative">${esc(opts.notes)}</div></div>` : ''}

      ${methodTxt ? `<p class="print-method-note">${esc(methodTxt)}</p>` : ''}

      ${buildSignatureBlock(opts.reportCfg, ctx.signatureImg, opts.useDigitalSig)}`;

    return wrapPrintFrame(inner);
  }

  function buildPatientPrintHtml(ctx, evCtx, opts) {
    const S = window.AppScoring, { patient, displayName } = ctx;
    const patLabel = opts.hideRealName ? patient.paciente_id : (displayName !== patient.paciente_id ? `${displayName} (${patient.paciente_id})` : patient.paciente_id);
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento);
    const charts = opts.includeCharts ? buildChartsForPrint(evCtx, true, opts.showCutoffs) : [];
    const entTable = buildInterviewsTableHtml(evCtx);
    const autoTable = buildAutoTableHtml(evCtx, true);
    const infTable = buildInformantsTableHtml(evCtx);
    const annexTable = opts.includeAnnex ? buildAnnexTableHtml(evCtx) : '';
    const methodTxt = buildMethodNote(evCtx, opts.reportCfg);

    const inner = `
      ${buildCleanPrintHeader(opts.reportCfg.pacTitle || 'Informe de Devolución Clínica e Interconsulta', opts.reportCfg)}
      <div class="print-meta">
        <div><strong>${esc(evCtx.pf.Pac)}:</strong> ${esc(patLabel)}${age !== null ? ` · ${age} años` : ''}</div>
        <div><strong>Evaluaciones:</strong> ${esc(buildMetaDatesLine(evCtx))}</div>
      </div>

      <div class="print-section">
        <h2>${evCtx.isLongitudinal ? 'Resumen de la evaluación y evolución' : 'Resumen de la evaluación'}</h2>
        <div class="print-narrative">${esc(opts.narrative)}</div>
      </div>

      ${(entTable || autoTable || infTable) ? `
        <div class="print-section">
          <h2>Resultados por instrumento y fuente</h2>
          ${entTable}${autoTable}${infTable}
        </div>` : ''}

      ${charts.length ? `
        <div class="print-section print-charts-section">
          <h2>Perfil gráfico</h2>
          <div class="print-charts-stack">
            ${charts.map(b => `<div class="print-chart-box full-span"><div class="print-chart-title">${esc(b.title)}</div>${b.svg}</div>`).join('')}
          </div>
        </div>` : ''}

      ${opts.notes ? `<div class="print-section"><h2>Consideraciones clínicas y plan de seguimiento</h2><div class="print-narrative">${esc(opts.notes)}</div></div>` : ''}

      ${methodTxt ? `<p class="print-method-note">${esc(methodTxt)}</p>` : ''}

      ${buildSignatureBlock(opts.reportCfg, ctx.signatureImg, opts.useDigitalSig)}

      ${annexTable ? `
        <div class="print-page-break"></div>
        ${buildCleanPrintHeader('Anexo Técnico — Detalle por Dimensión', opts.reportCfg)}
        <div class="print-meta">
          <div><strong>${esc(evCtx.pf.Pac)}:</strong> ${esc(patLabel)}${age !== null ? ` · ${age} años` : ''}</div>
          <div><strong>Evaluaciones:</strong> ${esc(buildMetaDatesLine(evCtx))}</div>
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
    let selEntIdsHc = allEnts.map(e => e.entrevista_id);
    // En Para el paciente / Interconsulta: todas las entrevistas tildadas por defecto SALVO C-SSRS
    let selEntIdsPac = allEnts.filter(e => e.instrumento_id !== 'cssrs').map(e => e.entrevista_id);
    let scaleOrder = (reportCfg.scaleOrder || API.DEFAULT_SCALE_ORDER).slice();

    const getPresentScaleIds = (forMode) => {
      const m = forMode || mode;
      const set = new Set();
      allPacSubs.filter(s => selPacTokens.indexOf(s.token) !== -1).forEach(s => {
        Object.keys(S.scoreSubmission(s)).forEach(k => { if (META_MAP[k]) set.add(k); });
      });
      allInfSubs.filter(s => selInfTokens.indexOf(String(s.sub_token || s.token)) !== -1).forEach(s => {
        Object.keys(S.scoreSubmission(s)).forEach(k => {
          const base = k.replace('_allegado', '');
          if (META_MAP[base]) set.add(base);
        });
      });
      const activeEntIds = m === 'hc' ? selEntIdsHc : selEntIdsPac;
      allEnts.filter(e => activeEntIds.indexOf(e.entrevista_id) !== -1).forEach(e => {
        if (META_MAP[e.instrumento_id]) set.add(e.instrumento_id);
      });
      return sortIdsByOrder(Array.from(set), scaleOrder);
    };

    const allPossibleIds = (() => {
      const s = new Set();
      allPacSubs.forEach(x => Object.keys(S.scoreSubmission(x)).forEach(k => { if (META_MAP[k]) s.add(k); }));
      allInfSubs.forEach(x => Object.keys(S.scoreSubmission(x)).forEach(k => { const b = k.replace('_allegado', ''); if (META_MAP[b]) s.add(b); }));
      allEnts.forEach(e => { if (META_MAP[e.instrumento_id]) s.add(e.instrumento_id); });
      return sortIdsByOrder(Array.from(s), scaleOrder);
    })();

    let chosenHcScales = allPossibleIds.slice();
    // Paciente / Interconsulta: todo tildado por defecto SALVO C-SSRS
    let chosenPacScales = allPossibleIds.filter(id => !(META_MAP[id] && META_MAP[id].defaultOffPatient));

    let includeCharts = true, showCutoffs = true, pacIncludeAnnex = true;
    let useDigitalSig = reportCfg.useSignatureImage !== false && !!signatureImg;
    let extraNotesHc = '', extraNotesPac = '';

    const curEvCtx = (forMode) => buildEvolutionContext(
      ctx,
      selPacTokens,
      selInfTokens,
      forMode === 'hc' ? selEntIdsHc : selEntIdsPac,
      forMode === 'hc' ? chosenHcScales : chosenPacScales,
      scaleOrder
    );

    let hcNarrativeCache = buildHcNarrative(ctx, curEvCtx('hc'), reportCfg);
    let pacNarrativeCache = buildPatientNarrative(ctx, curEvCtx('paciente'), reportCfg);

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';

    function refreshNarratives() {
      hcNarrativeCache = buildHcNarrative(ctx, curEvCtx('hc'), reportCfg);
      pacNarrativeCache = buildPatientNarrative(ctx, curEvCtx('paciente'), reportCfg);
    }

    function formatEvalSummaryBadge(activeEntIds) {
      const parts = [];
      if (allPacSubs.length) parts.push(`${selPacTokens.length} paciente`);
      if (allInfSubs.length) parts.push(`${selInfTokens.length} allegados`);
      if (allEnts.length) parts.push(`${activeEntIds.length} en consulta`);
      return parts.join(' · ') || 'Sin evaluaciones';
    }

    function render(keepOpenSection) {
      const presentIds = getPresentScaleIds(mode);
      const activeChosen = mode === 'hc' ? chosenHcScales : chosenPacScales;
      const activeEntIds = mode === 'hc' ? selEntIdsHc : selEntIdsPac;
      const evalBadgeTxt = formatEvalSummaryBadge(activeEntIds);

      modal.innerHTML = `
        <div class="modal-card modal-card-sticky-foot" style="max-width:760px;">
          <div class="modal-sticky-head">
            <div class="card-header" style="margin-bottom:8px;">
              <div>
                <h3 class="card-title">Generar informe — ${esc(hideRealName ? patient.paciente_id : displayName)}</h3>
              </div>
              <button type="button" class="btn btn-sm btn-ghost" id="exp-x">✕</button>
            </div>
            <div class="subtabs-bar" role="tablist">
              <button type="button" class="subtab-btn ${mode === 'hc' ? 'active' : ''}" id="exp-mode-hc">Historia Clínica</button>
              <button type="button" class="subtab-btn ${mode === 'paciente' ? 'active' : ''}" id="exp-mode-pac">Para el paciente / Interconsulta</button>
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
                <summary><span>Evaluaciones incluidas</span><span class="badge badge-primary">${esc(evalBadgeTxt)}</span></summary>
                <div class="report-coll-body">
                  ${allEnts.length ? `
                    <div class="small muted" style="font-weight:700;margin-bottom:4px;">Heteroadministradas (en consulta)</div>
                    <div class="report-check-grid">${allEnts.map(e => `<label class="report-opt-chk"><input type="checkbox" data-rep-ent="${esc(e.entrevista_id)}" ${activeEntIds.indexOf(e.entrevista_id) !== -1 ? 'checked' : ''}><span>${esc((META_MAP[e.instrumento_id] && META_MAP[e.instrumento_id].name.split(' (')[0]) || e.instrumento_id.toUpperCase())} (${S.formatDateAR(e.fecha)})</span></label>`).join('')}</div>` : ''}
                  ${allPacSubs.length ? `
                    <div class="small muted" style="font-weight:700;margin:${allEnts.length ? '8px' : '0'} 0 4px;">Autoadministradas (paciente)</div>
                    <div class="report-check-grid">${allPacSubs.map(s => `<label class="report-opt-chk"><input type="checkbox" data-rep-pac="${esc(s.token)}" ${selPacTokens.indexOf(s.token) !== -1 ? 'checked' : ''}><span>${S.formatDateAR(s.fecha_envio)} (${Object.keys(s.respuestas || {}).length} esc.)</span></label>`).join('')}</div>` : ''}
                  ${allInfSubs.length ? `
                    <div class="small muted" style="font-weight:700;margin:8px 0 4px;">Heteroinformes (allegados)</div>
                    <div class="report-check-grid">${allInfSubs.map(s => { const k = String(s.sub_token || s.token); return `<label class="report-opt-chk"><input type="checkbox" data-rep-inf="${esc(k)}" ${selInfTokens.indexOf(k) !== -1 ? 'checked' : ''}><span>${esc(s.vinculo || 'Allegado')} (${S.formatDateAR(s.fecha_envio)})</span></label>`; }).join('')}</div>` : ''}
                </div>
              </details>

              <details class="report-coll-box" ${keepOpenSection === 'scales' ? 'open' : ''}>
                <summary><span>Escalas e instrumentos incluidos</span><span class="badge badge-primary">${presentIds.filter(id => activeChosen.indexOf(id) !== -1).length} de ${presentIds.length}</span></summary>
                <div class="report-coll-body">
                  <div class="report-check-grid">
                    ${presentIds.map(id => {
                      const m = META_MAP[id] || { name: id, modality: 'auto' };
                      const tag = m.modality === 'hetero' ? ' · Heteroadm.' : '';
                      return `<label class="report-opt-chk"><input type="checkbox" data-rep-sc="${esc(id)}" ${activeChosen.indexOf(id) !== -1 ? 'checked' : ''}><span>${esc(m.name)}<span class="small muted">${tag}</span></span></label>`;
                    }).join('')}
                  </div>
                </div>
              </details>

              <details class="report-coll-box" ${keepOpenSection === 'order' ? 'open' : ''}>
                <summary><span>Orden de escalas</span><span class="small muted">Jerarquía clínica (Ghaemi)</span></summary>
                <div class="report-coll-body">
                  <div class="order-editor-list" style="max-height:220px;overflow-y:auto;">
                    ${presentIds.map((id, idx) => {
                      const m = META_MAP[id] || { name: id, modality: 'auto' };
                      return `<div class="order-editor-row">
                        <span class="order-idx">${idx + 1}.</span>
                        <span class="order-label">${esc(m.name)} ${m.modality === 'hetero' ? '<span class="badge-consult" style="margin-left:4px;">Heteroadm.</span>' : ''}</span>
                        <div style="display:flex;gap:4px;">
                          <button type="button" class="btn btn-sm" data-mord-id="${esc(id)}" data-mord-dir="-1" ${idx === 0 ? 'disabled' : ''}>↑</button>
                          <button type="button" class="btn btn-sm" data-mord-id="${esc(id)}" data-mord-dir="1" ${idx === presentIds.length - 1 ? 'disabled' : ''}>↓</button>
                        </div>
                      </div>`;
                    }).join('')}
                  </div>
                  <div style="display:flex;justify-content:flex-end;margin-top:8px;">
                    <button type="button" class="btn btn-sm" id="exp-save-order">Guardar como orden predeterminado</button>
                  </div>
                </div>
              </details>
            </div>

            <div class="field" style="margin-top:10px;">
              <label>${mode === 'hc' ? 'Texto clínico para Historia Clínica (editable)' : 'Resumen formal en tercera persona — Paciente / Interconsulta (editable)'}</label>
              <textarea id="exp-narrative" class="textarea" rows="7">${esc(mode === 'hc' ? hcNarrativeCache : pacNarrativeCache)}</textarea>
            </div>
            <div class="field" style="margin-bottom:4px;">
              <label>${mode === 'hc' ? 'Observaciones clínicas adicionales (opcional)' : 'Consideraciones clínicas y plan de seguimiento (opcional)'}</label>
              <textarea id="exp-notes" class="textarea" rows="2" placeholder="${mode === 'hc' ? 'Diagnóstico diferencial, plan terapéutico...' : 'Objetivos, indicaciones o comentarios para interconsulta...'}">${esc(mode === 'hc' ? extraNotesHc : extraNotesPac)}</textarea>
            </div>
          </div>

          <div class="modal-sticky-foot">
            <button type="button" class="btn" id="exp-cancel">Cancelar</button>
            ${mode === 'hc' ? `<button type="button" class="btn btn-accent" id="exp-copy-hc">Copiar texto para HC</button>` : ''}
            <button type="button" class="btn btn-primary" id="exp-print-pdf">${mode === 'hc' ? 'Generar PDF Historia Clínica' : 'Generar PDF Paciente / Interconsulta'}</button>
          </div>
        </div>`;

      const close = () => modal.remove();
      modal.querySelector('#exp-x').addEventListener('click', close);
      modal.querySelector('#exp-cancel').addEventListener('click', close);
      modal.querySelector('#exp-mode-hc').addEventListener('click', () => { mode = 'hc'; render(); });
      modal.querySelector('#exp-mode-pac').addEventListener('click', () => { mode = 'paciente'; render(); });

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
        const ev = allEnts.find(e => e.entrevista_id === id);
        if (mode === 'hc') {
          selEntIdsHc = cb.checked ? Array.from(new Set([...selEntIdsHc, id])) : selEntIdsHc.filter(x => x !== id);
          if (cb.checked && ev && chosenHcScales.indexOf(ev.instrumento_id) === -1) chosenHcScales.push(ev.instrumento_id);
        } else {
          selEntIdsPac = cb.checked ? Array.from(new Set([...selEntIdsPac, id])) : selEntIdsPac.filter(x => x !== id);
          if (cb.checked && ev && chosenPacScales.indexOf(ev.instrumento_id) === -1) chosenPacScales.push(ev.instrumento_id);
        }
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
        const vis = getPresentScaleIds(mode);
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
