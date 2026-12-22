/**
 * Escalas Clínicas — Motor de Informes Clínicos Dobles (v1.5.1)
 * 1) Historia Clínica (PDF adjunto + texto editable): lenguaje médico formal, encuadre
 *    de fechas e informantes, síntesis de dominios afectados («sintomatología compatible con...»),
 *    tabla completa y gráficos SVG con puntos de corte (incluyendo Paciente y allegados).
 * 2) Informe para el Paciente (PDF de 2 capas): redacción amena y seria sin alarmismo,
 *    gráficos de perfil optativos y Anexo técnico optativo para interconsulta profesional.
 */
window.AppReports = (function () {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  const SCALE_META = [
    { id: 'asrs_v11',       name: 'ASRS v1.1 (Tamizaje TDAH)',            group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'wurs25',         name: 'WURS-25 (Antecedentes infantiles)',    group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'baars_infancia', name: 'BAARS-IV Infancia (5–12 años)',        group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'baars_actual',   name: 'BAARS-IV Actual + SCT',                group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'aci_cds',        name: 'ACI (Desconexión Cognitiva / CDS)',    group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'bdefs_lf',       name: 'BDEFS-LF (Funciones Ejecutivas)',      group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'bfis_lf',        name: 'BFIS-LF (Impacto Funcional)',          group: 'TDAH y Funciones Ejecutivas', sensitive: false },
    { id: 'raads14',        name: 'RAADS-14 Screen (Espectro autista)',   group: 'Espectro autista (TEA / CEA)', sensitive: false },
    { id: 'aq50',           name: 'AQ-50 (Cociente Espectro Autista)',    group: 'Espectro autista (TEA / CEA)', sensitive: false },
    { id: 'raads_r',        name: 'RAADS-R (Escala Ritvo Revisada)',      group: 'Espectro autista (TEA / CEA)', sensitive: false },
    { id: 'cat_q',          name: 'CAT-Q (Camuflaje social)',             group: 'Espectro autista (TEA / CEA)', sensitive: false },
    { id: 'gsq',            name: 'GSQ (Perfil Sensorial de Glasgow)',    group: 'Espectro autista (TEA / CEA)', sensitive: false },
    { id: 'mdq',            name: 'MDQ (Trastornos del Ánimo)',           group: 'Ánimo y Espectro Bipolar', sensitive: true },
    { id: 'hcl32',          name: 'HCL-32 (Hipomanía)',                   group: 'Ánimo y Espectro Bipolar', sensitive: true },
    { id: 'bsds',           name: 'BSDS (Espectro Bipolar)',              group: 'Ánimo y Espectro Bipolar', sensitive: true },
    { id: 'phq9',           name: 'PHQ-9 (Estado de ánimo depresivo)',    group: 'Ánimo y Espectro Bipolar', sensitive: false },
    { id: 'gad7',           name: 'GAD-7 (Ansiedad generalizada)',        group: 'Ansiedad y TOC', sensitive: false },
    { id: 'spin',           name: 'SPIN (Ansiedad social)',               group: 'Ansiedad y TOC', sensitive: false },
    { id: 'pdss_sr',        name: 'PDSS-SR (Pánico y agorafobia)',        group: 'Ansiedad y TOC', sensitive: false },
    { id: 'ocir',           name: 'OCI-R (Síntomas obsesivo-compulsivos)',group: 'Ansiedad y TOC', sensitive: false },
    { id: 'isi',            name: 'ISI (Gravedad del insomnio)',          group: 'Sueño y Cronotipo', sensitive: false },
    { id: 'rmeq',           name: 'rMEQ (Cronotipo circadiano)',          group: 'Sueño y Cronotipo', sensitive: false },
    { id: 'ess',            name: 'Epworth ESS (Somnolencia diurna)',     group: 'Sueño y Cronotipo', sensitive: false },
    { id: 'pcl5',           name: 'PCL-5 (Estrés postraumático)',         group: 'Trauma y Regulación Emocional', sensitive: true },
    { id: 'itq',            name: 'ITQ (Trauma CIE-11)',                  group: 'Trauma y Regulación Emocional', sensitive: true },
    { id: 'ders_sf',        name: 'DERS-SF (Regulación emocional)',       group: 'Trauma y Regulación Emocional', sensitive: false },
    { id: 'msi_bpd',        name: 'MSI-BPD (Tamizaje TLP)',               group: 'Tamizajes Diferenciales', sensitive: true },
    { id: 'audit',          name: 'AUDIT (Consumo de alcohol)',           group: 'Tamizajes Diferenciales', sensitive: false },
    { id: 'dast10',         name: 'DAST-10 (Consumo de sustancias)',      group: 'Tamizajes Diferenciales', sensitive: true },
    { id: 'bes',            name: 'BES (Conducta alimentaria / atracones)',group: 'Tamizajes Diferenciales', sensitive: false },
    { id: 'who5',           name: 'WHO-5 (Índice de Bienestar OMS)',      group: 'Seguimiento Farmacológico y Bienestar', sensitive: false },
    { id: 'fibser',         name: 'FIBSER (Tolerabilidad medicación)',    group: 'Seguimiento Farmacológico y Bienestar', sensitive: false },
    { id: 'salsex',         name: 'PRSexDQ-SALSEX (Esfera sexual)',       group: 'Seguimiento Farmacológico y Bienestar', sensitive: false }
  ];

  function getScaleSummaryRow(sid, scObj) {
    const S = window.AppScoring, m = SCALE_META.find(x => x.id === sid) || { name: sid, group: 'Otras' };
    if (!scObj) return null;
    let scoreStr = '—';
    if (sid === 'asrs_v11')       scoreStr = `Parte A: ${scObj.partAShaded}/6 · Total: ${scObj.total.sum}/72`;
    else if (sid === 'baars_infancia') scoreStr = `Inat: ${scObj.inat.count3}/9 (bruto ${scObj.inat.sum}) · H/I: ${scObj.hi.count3}/9 (bruto ${scObj.hi.sum})`;
    else if (sid === 'baars_actual')   scoreStr = `Inat: ${scObj.inat.count3}/9 · H/I: ${scObj.hi.count3}/9 · SCT: ${scObj.sct.count3}/9`;
    else if (sid === 'bdefs_lf')  scoreStr = `Total ${scObj.total.sum}/356 (media ${S.formatNum(scObj.total.mean, 2)}/4)`;
    else if (sid === 'bfis_lf')   scoreStr = `Media ${S.formatNum(scObj.mean, 2)}/9 (${scObj.relCount} áreas ≥5 · ${scObj.severeCount} ≥7)`;
    else if (sid === 'aci_cds')   scoreStr = `Núcleo 10: ${scObj.core10.sum}/30 · Total: ${scObj.total.sum}/48`;
    else if (sid === 'wurs25')    scoreStr = `${scObj.sum} / 100`;
    else if (sid === 'raads14')   scoreStr = `${scObj.sum} / 42`;
    else if (sid === 'aq50')      scoreStr = `${scObj.sum} / 50`;
    else if (sid === 'raads_r')   scoreStr = `${scObj.sum} / 240`;
    else if (sid === 'cat_q')     scoreStr = `${scObj.sum} / 175`;
    else if (sid === 'gsq')       scoreStr = `${scObj.sum}/168 (Hiper ${scObj.hyperSum} · Hipo ${scObj.hypoSum})`;
    else if (sid === 'mdq')       scoreStr = `${scObj.yesCount}/13 Sí · P2: ${scObj.p2 || 's/d'} · P3: ${scObj.p3 || 's/d'}`;
    else if (sid === 'hcl32')     scoreStr = `${scObj.yesCount}/32 Sí (F1 ${scObj.f1Activo} · F2 ${scObj.f2Irritable})`;
    else if (sid === 'bsds')      scoreStr = `${scObj.sum} / 25`;
    else if (sid === 'phq9')      scoreStr = `${scObj.sum} / 27 (Ítem 9: ${scObj.item9}/3)`;
    else if (sid === 'gad7')      scoreStr = `${scObj.sum} / 21`;
    else if (sid === 'spin')      scoreStr = `${scObj.sum} / 68`;
    else if (sid === 'pdss_sr')   scoreStr = `${scObj.sum} / 28`;
    else if (sid === 'ocir')      scoreStr = `${scObj.sum} / 72`;
    else if (sid === 'isi')       scoreStr = `${scObj.sum} / 28`;
    else if (sid === 'rmeq')      scoreStr = `${scObj.sum} / 25`;
    else if (sid === 'ess')       scoreStr = `${scObj.sum} / 24`;
    else if (sid === 'pcl5')      scoreStr = `${scObj.sum} / 80 (${scObj.meetsClusters ? 'cumple clusters' : 'sin clusters completos'})`;
    else if (sid === 'itq')       scoreStr = `TEPT ${scObj.ptsdSym}/24 · DSO ${scObj.dsoSym}/24`;
    else if (sid === 'ders_sf')   scoreStr = `${scObj.sum} / 90 (media ${S.formatNum(scObj.mean, 2)}/5)`;
    else if (sid === 'msi_bpd')   scoreStr = `${scObj.yesCount} / 10 Sí`;
    else if (sid === 'audit')     scoreStr = `${scObj.sum} / 40 (AUDIT-C ${scObj.auditC}/12)`;
    else if (sid === 'dast10')    scoreStr = `${scObj.sum} / 10`;
    else if (sid === 'bes')       scoreStr = `${scObj.sum} / 46`;
    else if (sid === 'salsex')    scoreStr = `${scObj.sum} / 15 (Ítem 7: ${scObj.item7}/3)`;
    else if (sid === 'fibser')    scoreStr = `Frec ${scObj.freq} · Int ${scObj.inten} · Interf ${scObj.burden}/6`;
    else if (sid === 'who5')      scoreStr = `${scObj.pct}% (${scObj.raw}/25)`;
    return { sid, name: m.name, group: m.group, scoreStr, cutoff: scObj.cutoffText || '', level: scObj.level || 'esperable', levelLabel: scObj.levelLabel || scObj.band || '' };
  }

  function extractClinicalInsights(ctx) {
    const S = window.AppScoring, { submission, informantSubmissions, interviews } = ctx;
    const sc = submission ? S.scoreSubmission(submission) : {};
    const pf = S.getPronounForms(ctx.pronounCode || S.inferPronouns(ctx.patient));
    const prefs = window.AppAPI.getPrefs();
    const winDays = Number(ctx.windowDays || prefs.windowDays) > 0 ? Number(ctx.windowDays || prefs.windowDays) : 30;
    const allInfSorted = S.sortInformantSubmissions(informantSubmissions || []);
    const allInfScored = allInfSorted.map((inf, idx) => ({
      idx: idx + 1, inf, label: inf.vinculo || `Allegado ${idx + 1}`, dateStr: S.formatDateAR(inf.fecha_envio), sc: S.scoreSubmission(inf)
    }));
    const winRes = S.filterInformantsByWindow(allInfSorted, submission ? submission.fecha_envio : '', winDays, !!ctx.includeAllDates);
    const winSet = new Set(winRes.included.map(s => s.sub_token || s.token));
    const infScored = allInfScored.filter(x => winSet.has(x.inf.sub_token || x.inf.token));

    const compatibles = [], subumbral = [], negativos = [], affectedDomains = [], alerts = [];

    if (sc.phq9 && sc.phq9.alertSafety) alerts.push(`PHQ-9 (${S.formatDateAR(submission.fecha_envio)}): Ítem 9 = ${scObjVal(sc.phq9.item9)}/3 (ideación de muerte o autolesión).`);
    if (sc.bsds && sc.bsds.item6Flag) alerts.push(`BSDS (${S.formatDateAR(submission.fecha_envio)}): frase 6 positiva (desesperanza o ideación suicida en fases bajas).`);
    if (sc.msi_bpd && sc.msi_bpd.alertSafety) alerts.push(`MSI-BPD (${S.formatDateAR(submission.fecha_envio)}): Ítem 2 positivo (antecedente de autolesiones / intento suicida).`);
    (interviews || []).forEach(ev => {
      const r = S.scoreInterview(ev.instrumento_id, ev.datos);
      if (ev.instrumento_id === 'cssrs' && r.alertSafety) alerts.push(`C-SSRS (${S.formatDateAR(ev.fecha)}): ${r.label}.`);
      if (ev.instrumento_id === 'madrs' && r.alertSafety) alerts.push(`MADRS (${S.formatDateAR(ev.fecha)}): Ítem 10 = ${r.item10}/6.`);
    });

    // TDAH y funciones ejecutivas
    if (sc.baars_actual) {
      if (sc.baars_actual.inat.count3 >= 5 && sc.baars_actual.hi.count3 >= 5) compatibles.push('TDAH de presentación combinada');
      else if (sc.baars_actual.inat.count3 >= 5) compatibles.push('TDAH de presentación predominante inatenta');
      else if (sc.baars_actual.hi.count3 >= 5) compatibles.push('TDAH de presentación hiperactivo-impulsiva');
      else if (sc.baars_actual.level === 'subumbral') subumbral.push('síntomas atencionales o de desconexión cognitiva en rango subsindrómico');
      else negativos.push('TDAH actual');
      if (sc.baars_actual.inat.count3 >= 5) affectedDomains.push(`atención sostenida (${sc.baars_actual.inat.count3}/9)`);
      if (sc.baars_actual.hi.count3 >= 5) affectedDomains.push(`hiperactividad/impulsividad (${sc.baars_actual.hi.count3}/9)`);
      if (sc.baars_actual.sct.count3 >= 5) affectedDomains.push(`enlentecimiento/desconexión cognitiva (${sc.baars_actual.sct.count3}/9)`);
    } else if (sc.asrs_v11 && sc.asrs_v11.level === 'significativo') {
      compatibles.push('tamizaje positivo para TDAH adulto (ASRS v1.1)');
    }
    if (sc.bdefs_lf && sc.bdefs_lf.level !== 'esperable') {
      const topDims = sc.bdefs_lf.dimensions.filter(d => d.mean !== null && d.mean >= 2.0).sort((a, b) => b.mean - a.mean).slice(0, 3);
      if (topDims.length) affectedDomains.push(`funciones ejecutivas (${topDims.map(d => `${d.label.toLowerCase()} [${S.formatNum(d.mean, 2)}]`).join(', ')})`);
    }
    if (sc.bfis_lf && sc.bfis_lf.relCount > 0) {
      const topAreas = sc.bfis_lf.domains.filter(d => d.value !== null && d.value >= 5).sort((a, b) => b.value - a.value).slice(0, 4);
      if (topAreas.length) affectedDomains.push(`deterioro funcional en ${topAreas.map(a => `${a.name.toLowerCase()} (${a.value}/9)`).join(', ')}`);
    }
    if (sc.aci_cds && sc.aci_cds.level === 'significativo') compatibles.push('síndrome de desconexión cognitiva (CDS)');

    // TEA / CEA
    if ((sc.raads14 && sc.raads14.level === 'significativo') || (sc.aq50 && sc.aq50.level === 'significativo') || (sc.raads_r && sc.raads_r.level === 'significativo')) {
      compatibles.push('rasgos compatibles con condición del espectro autista (TEA/CEA)');
      if (sc.cat_q && sc.cat_q.level !== 'esperable') affectedDomains.push(`camuflaje social elevado (CAT-Q ${sc.cat_q.sum}/175)`);
      if (sc.gsq && sc.gsq.level !== 'esperable') {
        const topMods = sc.gsq.modalities.slice().sort((a, b) => b.sum - a.sum).slice(0, 2);
        affectedDomains.push(`reactividad sensorial atípica (${topMods.map(m => m.label.toLowerCase()).join(' y ')})`);
      }
    } else if (sc.raads14 || sc.aq50 || sc.raads_r) {
      negativos.push('espectro autista');
    }

    // Bipolar
    if ((sc.mdq && sc.mdq.positiveFull) || (sc.hcl32 && sc.hcl32.level === 'significativo') || (sc.bsds && sc.bsds.level === 'significativo')) {
      compatibles.push('sintomatología compatible con trastorno del espectro bipolar');
    } else if (sc.mdq || sc.hcl32 || sc.bsds) {
      if ((sc.mdq && sc.mdq.level === 'subumbral') || (sc.hcl32 && sc.hcl32.level === 'subumbral') || (sc.bsds && sc.bsds.level === 'subumbral')) subumbral.push('indicadores afectivos bipolares en rango limítrofe');
      else negativos.push('espectro bipolar');
    }

    // Depresión, Ansiedad, TOC, Sueño, Trauma, Diferenciales
    if (sc.phq9) {
      if (sc.phq9.sum >= 10) compatibles.push(`episodio depresivo de intensidad ${sc.phq9.band.toLowerCase()} (PHQ-9 ${sc.phq9.sum}/27)`);
      else if (sc.phq9.sum >= 5) subumbral.push('sintomatología depresiva leve');
      else negativos.push('depresión actual');
    }
    if (sc.gad7) {
      if (sc.gad7.sum >= 10) compatibles.push(`ansiedad generalizada de intensidad ${sc.gad7.band.toLowerCase()} (GAD-7 ${sc.gad7.sum}/21)`);
      else if (sc.gad7.sum >= 5) subumbral.push('ansiedad generalizada leve');
      else negativos.push('ansiedad generalizada');
    }
    if (sc.spin && sc.spin.level === 'significativo') compatibles.push(`ansiedad social clínica (SPIN ${sc.spin.sum}/68)`);
    if (sc.pdss_sr && sc.pdss_sr.level === 'significativo') compatibles.push(`trastorno de pánico (PDSS-SR ${sc.pdss_sr.sum}/28)`);
    if (sc.ocir && sc.ocir.level === 'significativo') {
      const topOc = sc.ocir.subscales.slice().sort((a, b) => b.sum - a.sum).slice(0, 2);
      compatibles.push(`sintomatología obsesivo-compulsiva (OCI-R ${sc.ocir.sum}/72, predominio en ${topOc.map(o => o.label.toLowerCase()).join(' y ')})`);
    }
    if (sc.isi && sc.isi.level === 'significativo') compatibles.push(`insomnio clínico (ISI ${sc.isi.sum}/28)`);
    else if (sc.isi && sc.isi.level === 'subumbral') subumbral.push('insomnio subsindrómico');
    if (sc.rmeq && sc.rmeq.level !== 'esperable') affectedDomains.push(`cronotipo vespertino / posible retraso de fase (rMEQ ${sc.rmeq.sum}/25)`);
    if (sc.ess && sc.ess.level === 'significativo') affectedDomains.push(`somnolencia diurna aumentada (ESS ${sc.ess.sum}/24)`);
    if (sc.itq && sc.itq.cptsdMet) compatibles.push('estrés postraumático complejo según algoritmo CIE-11 (ITQ)');
    else if ((sc.itq && sc.itq.ptsdMet) || (sc.pcl5 && sc.pcl5.level === 'significativo')) compatibles.push('trastorno de estrés postraumático (TEPT)');
    if (sc.ders_sf && sc.ders_sf.level !== 'esperable') affectedDomains.push(`desregulación emocional (DERS-SF ${sc.ders_sf.sum}/90)`);
    if (sc.msi_bpd && sc.msi_bpd.yesCount >= 7) compatibles.push(`rasgos límite de la personalidad en tamizaje (MSI-BPD ${sc.msi_bpd.yesCount}/10)`);
    if (sc.audit && sc.audit.level === 'significativo') compatibles.push(`consumo problemático de alcohol (AUDIT ${sc.audit.sum}/40)`);
    if (sc.dast10 && sc.dast10.level === 'significativo') compatibles.push(`consumo problemático de sustancias no alcohólicas (DAST-10 ${sc.dast10.sum}/10)`);
    if (sc.bes && sc.bes.level !== 'esperable') compatibles.push(`conductas alimentarias de atracón (BES ${sc.bes.sum}/46)`);

    // Concordancia con allegados
    let concordanceNote = '';
    if (infScored.length && sc.baars_actual) {
      const infBa = infScored.filter(x => x.sc.baars_actual_allegado);
      if (infBa.length) {
        const diffs = infBa.map(x => Math.abs(sc.baars_actual.inat.count3 - x.sc.baars_actual_allegado.inat.count3));
        const maxDiff = Math.max(...diffs);
        concordanceNote = maxDiff <= 2
          ? `Los heteroinformes de allegados (${infBa.map(x => x.label).join(', ')}) muestran adecuada concordancia con el autorreporte ${pf.delPac}.`
          : `Se observa discrepancia entre la percepción ${pf.delPac} y los heteroinformes de allegados (${infBa.map(x => x.label).join(', ')}), hallazgo a ponderar según el contexto de observación y grado de compensación.`;
      }
    }

    return { sc, infScored, allInfScored, winDays, pf, compatibles, subumbral, negativos, affectedDomains, alerts, concordanceNote };
  }
  function scObjVal(v) { return v === null || v === undefined ? '—' : v; }

  // ===========================================================================
  // 1. NARRATIVA MÉDICA FORMAL PARA HISTORIA CLÍNICA (EDITABLE)
  // ===========================================================================
  function buildHcNarrative(ctx) {
    const S = window.AppScoring;
    const { submission, prevSubmission, informantSubmissions, interviews, cgis } = ctx;
    const ins = extractClinicalInsights(ctx), pf = ins.pf;
    const paras = [];

    // Párrafo 1: Encuadre metodológico (fechas, escalas, quién respondió)
    const pacScaleNames = submission ? Object.keys(submission.respuestas || {}).map(sid => {
      const m = SCALE_META.find(x => x.id === sid); return m ? m.name.split(' (')[0] : sid;
    }) : [];
    let enc = '';
    if (submission) {
      enc += `El ${S.formatDateAR(submission.fecha_envio)} se administró una evaluación psicométrica estructurada mediante escalas de autorreporte completadas ${pf.porPac} (${pacScaleNames.join(', ')}).`;
    } else {
      enc += 'Evaluación psicométrica integrada a partir de heteroinformes y entrevistas clínicas registradas en consultorio.';
    }
    if (ins.allInfScored && ins.allInfScored.length) {
      const etapaTxt = { infancia: 'infancia', actual: 'actualidad', ambas: 'infancia y actualidad' };
      const infParts = ins.allInfScored.map(x => `${x.label} (${etapaTxt[x.inf.etapa_conocimiento] || 'ambas etapas'}, ${x.dateStr})`);
      enc += ` La evaluación fue complementada con heteroinformes de ${ins.allInfScored.length} allegado(s): ${infParts.join('; ')}.`;
    }
    if (interviews && interviews.length) {
      const intNames = { diva5: 'DIVA-5', cssrs: 'C-SSRS', madrs: 'MADRS', ymrs: 'YMRS', bipolarity_index: 'Bipolarity Index', ybocs: 'Y-BOCS', fast: 'FAST' };
      enc += ` Asimismo, se realizaron evaluaciones heteroadministradas en consulta: ${interviews.map(e => `${intNames[e.instrumento_id] || e.instrumento_id} (${S.formatDateAR(e.fecha)})`).join(', ')}.`;
    }
    if (prevSubmission) enc += ` Se dispone de toma previa del ${S.formatDateAR(prevSubmission.fecha_envio)} para valoración evolutiva.`;
    paras.push(enc);

    // Párrafo 2: Síntesis e impresión orientativa (sin emitir diagnóstico definitivo)
    let syn = '';
    if (ins.compatibles.length) {
      syn += `En el corte transversal evaluado, los resultados psicométricos ${pf.delPac} evidencian sintomatología compatible con ${ins.compatibles.join('; ')}.`;
    } else if (ins.subumbral.length) {
      syn += `En el corte transversal evaluado, no se superan umbrales clínicos mayores, registrándose únicamente ${ins.subumbral.join('; ')}.`;
    } else {
      syn += `En el corte transversal evaluado, los instrumentos administrados ${pf.alPac} se ubican dentro de rangos negativos o sin hallazgos psicopatológicos clínicamente significativos.`;
    }
    if (ins.affectedDomains.length) {
      syn += ` Los dominios con mayor compromiso corresponden a: ${ins.affectedDomains.join('; ')}.`;
    }
    if (ins.negativos.length) {
      syn += ` Los tamizajes resultaron negativos para ${ins.negativos.join(', ')}.`;
    }
    if (ins.concordanceNote) syn += ' ' + ins.concordanceNote;
    paras.push(syn);

    // Párrafo 3: Evolución y nota metodológica
    let cierre = '';
    if (cgis && cgis.length) {
      const l = cgis[0];
      cierre += `Último registro de Impresión Clínica Global (${S.formatDateAR(l.fecha)}): CGI-S ${l.cgi_s ? S.CGI_S_LABELS[l.cgi_s] : 's/d'}${l.cgi_i ? ' · CGI-I ' + S.CGI_I_LABELS[l.cgi_i] : ''}. `;
    }
    cierre += 'Las escalas psicométricas constituyen herramientas cuantitativas de apoyo y seguimiento; sus hallazgos no establecen un diagnóstico nosológico por sí solos y se interpretan integrados a la anamnesis longitudinal y el examen semiológico.';
    paras.push(cierre);

    return paras.join('\n\n');
  }

  function buildHcPlainText(ctx, narrativeText, extraNotes) {
    const S = window.AppScoring, { patient, submission, informantSubmissions, interviews, cgis, displayName, useRealName } = ctx;
    const ins = extractClinicalInsights(ctx);
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento, submission ? submission.fecha_envio : '');
    const idLabel = useRealName ? `${displayName} (${patient.paciente_id})` : patient.paciente_id;
    const lines = [
      'INFORME PSICOMÉTRICO PARA HISTORIA CLÍNICA',
      '=========================================',
      `${ins.pf.Pac}: ${idLabel} | Edad: ${age !== null ? age + ' años' : 's/d'} | Fecha nac.: ${S.formatDateAR(patient.fecha_nacimiento || patient.anio_nacimiento)} | Baremo: ${patient.baremo_bdefs || patient.sexo || 'Combinado'}`,
      `Fecha de emisión: ${S.formatDateAR(new Date().toISOString())}`,
      ''
    ];
    if (ins.alerts.length) {
      lines.push('ALERTAS DE SEGURIDAD:');
      ins.alerts.forEach(a => lines.push(`- ${a}`));
      lines.push('');
    }
    lines.push('SÍNTESIS CLÍNICA Y METODOLOGÍA:', narrativeText, '');
    lines.push('RESULTADOS POR INSTRUMENTO:');
    SCALE_META.forEach(m => {
      if (!ins.sc[m.id]) return;
      const r = getScaleSummaryRow(m.id, ins.sc[m.id]);
      lines.push(`- ${r.name}: ${r.scoreStr} — ${r.levelLabel}`);
    });
    if (interviews && interviews.length) {
      lines.push('', 'EVALUACIONES EN CONSULTA:');
      interviews.forEach(ev => {
        const r = S.scoreInterview(ev.instrumento_id, ev.datos);
        lines.push(`- ${ev.instrumento_id.toUpperCase()} (${S.formatDateAR(ev.fecha)}): ${r.total !== undefined ? r.total + '/' + r.max + ' — ' : ''}${r.diagnostico_label || r.label}`);
      });
    }
    if (informantSubmissions && informantSubmissions.length) {
      lines.push('', 'HETEROINFORMES DE ALLEGADOS:');
      ins.infScored.forEach(x => {
        const parts = [];
        if (x.sc.baars_infancia_allegado) parts.push(`BAARS Inf A=${x.sc.baars_infancia_allegado.inat.count3}/9 H/I=${x.sc.baars_infancia_allegado.hi.count3}/9`);
        if (x.sc.baars_actual_allegado) parts.push(`BAARS Act A=${x.sc.baars_actual_allegado.inat.count3}/9 H/I=${x.sc.baars_actual_allegado.hi.count3}/9`);
        if (x.sc.bdefs_lf_allegado) parts.push(`BDEFS media=${S.formatNum(x.sc.bdefs_lf_allegado.total.mean, 2)}/4`);
        if (x.sc.bfis_lf_allegado) parts.push(`BFIS media=${S.formatNum(x.sc.bfis_lf_allegado.mean, 2)}/9`);
        lines.push(`- ${x.label} (${S.formatDateAR(x.inf.fecha_envio)}): ${parts.join(' | ')}`);
      });
    }
    if (extraNotes) lines.push('', 'OBSERVACIONES CLÍNICAS:', extraNotes);
    return lines.join('\n').trim();
  }

  function buildChartsForPrint(ctx, chosenIds, isCalmPatient) {
    const S = window.AppScoring, C = window.AppCharts;
    const ins = extractClinicalInsights(ctx), sc = ins.sc, infScored = ins.infScored, allInfScored = ins.allInfScored;
    const allow = id => !chosenIds || chosenIds.indexOf(id) !== -1;
    const boxes = [];

    // BAARS-IV Actual (multi-informante)
    const baInf = infScored.filter(x => x.sc.baars_actual_allegado);
    if (allow('baars_actual') && (sc.baars_actual || (!isCalmPatient && baInf.length))) {
      const series = [];
      if (sc.baars_actual) series.push({ idx: 0, label: 'Paciente', values: [sc.baars_actual.inat.count3, sc.baars_actual.hi.count3, sc.baars_actual.sct.count3], valLabels: [`${sc.baars_actual.inat.count3}/9`, `${sc.baars_actual.hi.count3}/9`, `${sc.baars_actual.sct.count3}/9`] });
      if (!isCalmPatient) baInf.forEach(x => { const b = x.sc.baars_actual_allegado; series.push({ idx: x.idx, label: x.label, values: [b.inat.count3, b.hi.count3, b.sct.count3], valLabels: [`${b.inat.count3}/9`, `${b.hi.count3}/9`, `${b.sct.count3}/9`] }); });
      boxes.push({
        title: isCalmPatient ? 'Atención y actividad actual (últimos 6 meses)' : 'BAARS-IV Actual + SCT (corte adulto DSM-5-TR: ≥5/9)',
        svg: C.svgGroupedVerticalBars([{ label: 'Inatención' }, { label: 'Hiperact./Imp.' }, { label: 'SCT / CDS' }], series, {
          maxVal: 9, height: 195, showLegend: !isCalmPatient,
          cutoffs: isCalmPatient ? [] : [{ value: 5, label: 'Corte adulto (≥5)', color: 'alert' }]
        })
      });
    }

    // BAARS-IV Infancia
    const biInf = allInfScored.filter(x => x.sc.baars_infancia_allegado);
    if (allow('baars_infancia') && (sc.baars_infancia || (!isCalmPatient && biInf.length))) {
      const series = [];
      if (sc.baars_infancia) series.push({ idx: 0, label: 'Paciente', values: [sc.baars_infancia.inat.count3, sc.baars_infancia.hi.count3], valLabels: [`${sc.baars_infancia.inat.count3}/9`, `${sc.baars_infancia.hi.count3}/9`] });
      if (!isCalmPatient) biInf.forEach(x => { const b = x.sc.baars_infancia_allegado; series.push({ idx: x.idx, label: x.label, values: [b.inat.count3, b.hi.count3], valLabels: [`${b.inat.count3}/9`, `${b.hi.count3}/9`] }); });
      boxes.push({
        title: isCalmPatient ? 'Antecedentes atencionales en la infancia' : 'BAARS-IV Infancia (Criterio B ≥3 · Umbral infantil ≥6)',
        svg: C.svgGroupedVerticalBars([{ label: 'Inatención infancia' }, { label: 'Hiperact./Imp. infancia' }], series, {
          maxVal: 9, height: 195, showLegend: !isCalmPatient,
          cutoffs: isCalmPatient ? [] : [{ value: 3, label: 'Crit. B (≥3)', color: 'warn' }, { value: 6, label: 'Infantil (≥6)', color: 'alert' }]
        })
      });
    }

    // BDEFS-LF (columnas)
    const bdInf = infScored.filter(x => x.sc.bdefs_lf_allegado);
    if (allow('bdefs_lf') && (sc.bdefs_lf || (!isCalmPatient && bdInf.length))) {
      const primary = sc.bdefs_lf || bdInf[0].sc.bdefs_lf_allegado;
      const series = [];
      if (sc.bdefs_lf) series.push({ idx: 0, label: 'Paciente', values: sc.bdefs_lf.dimensions.map(d => Number((d.mean || 0).toFixed(2))), valLabels: sc.bdefs_lf.dimensions.map(d => S.formatNum(d.mean, 2)) });
      if (!isCalmPatient) bdInf.forEach(x => { const b = x.sc.bdefs_lf_allegado; series.push({ idx: x.idx, label: x.label, values: b.dimensions.map(d => Number((d.mean || 0).toFixed(2))), valLabels: b.dimensions.map(d => S.formatNum(d.mean, 2)) }); });
      boxes.push({
        title: isCalmPatient ? 'Funciones ejecutivas cotidianas (escala 1 a 4)' : 'BDEFS-LF — Funciones Ejecutivas por dimensión (media 1–4)',
        full: true,
        svg: C.svgGroupedVerticalBars(primary.dimensions.map(d => ({ label: d.label.replace(' y Prob.', '\ny Prob.').replace(' Emocional', '\nEmoc.').replace(' del ', '\n') })), series, {
          maxVal: 4, height: 205, showLegend: !isCalmPatient,
          cutoffs: isCalmPatient ? [] : [{ value: 2.0, label: 'Mod. (2,0)', color: 'warn' }, { value: 2.5, label: 'Marc. (2,5)', color: 'alert' }]
        })
      });
    }

    // BFIS-LF
    const bfInf = infScored.filter(x => x.sc.bfis_lf_allegado);
    if (allow('bfis_lf') && (sc.bfis_lf || (!isCalmPatient && bfInf.length))) {
      const primary = sc.bfis_lf || bfInf[0].sc.bfis_lf_allegado;
      const series = [];
      if (sc.bfis_lf) series.push({ idx: 0, label: 'Paciente', values: sc.bfis_lf.domains.map(d => d.value), isNo: sc.bfis_lf.domains.map(d => d.isNo) });
      if (!isCalmPatient) bfInf.forEach(x => { const b = x.sc.bfis_lf_allegado; series.push({ idx: x.idx, label: x.label, values: b.domains.map(d => d.value), isNo: b.domains.map(d => d.isNo) }); });
      boxes.push({
        title: isCalmPatient ? 'Impacto en áreas de la vida cotidiana (0 a 9)' : 'BFIS-LF — Deterioro funcional por área (cortes 5 y 7)',
        full: true,
        svg: C.svgGroupedHorizontalBars(primary.domains.map(d => ({ label: d.name })), series, 9, {
          showLegend: !isCalmPatient, singlePalette: isCalmPatient ? 'calm' : '',
          cutoffs: isCalmPatient ? [] : [{ value: 5, label: 'Mod. (5)', color: 'warn' }, { value: 7, label: 'Grave (7)', color: 'alert' }]
        })
      });
    }

    // Gráficos compactos de otras escalas relevantes (Ánimo, Ansiedad, TOC, TEA, Sueño, Trauma)
    if (!isCalmPatient) {
      if (allow('aq50') && sc.aq50) {
        boxes.push({
          title: `AQ-50 — Dominios (Total ${sc.aq50.sum}/50 · corte ≥26 / ≥32)`,
          svg: C.svgVerticalBars(sc.aq50.subscales.map(s => ({ label: s.label.replace(' ', '\n'), v1: s.sum, valLabel1: `${s.sum}/10`, color: s.sum >= 6 ? 'alert' : 'var(--ch-p0)' })), { maxVal: 10, height: 195, cutoffs: [{ value: 6, label: 'Ref. (6)', color: 'warn' }] })
        });
      }
      if (allow('ocir') && sc.ocir) {
        boxes.push({
          title: `OCI-R — Dimensiones TOC (Total ${sc.ocir.sum}/72 · corte ≥21)`,
          svg: C.svgVerticalBars(sc.ocir.subscales.map(s => ({ label: s.label.replace(' / ', '\n'), v1: s.sum, valLabel1: `${s.sum}/12`, color: s.sum >= 6 ? 'alert' : 'var(--ch-p0)' })), { maxVal: 12, height: 195, cutoffs: [{ value: 6, label: 'Elev. (6)', color: 'warn' }] })
        });
      }
      const moodBars = [];
      if (allow('phq9') && sc.phq9) moodBars.push({ label: 'PHQ-9 (Depresión /27)', value: Math.round((sc.phq9.sum / 27) * 100), valLabel: `${sc.phq9.sum}/27`, color: sc.phq9.sum >= 10 ? 'alert' : (sc.phq9.sum >= 5 ? 'warn' : 'ok') });
      if (allow('gad7') && sc.gad7) moodBars.push({ label: 'GAD-7 (Ansiedad /21)', value: Math.round((sc.gad7.sum / 21) * 100), valLabel: `${sc.gad7.sum}/21`, color: sc.gad7.sum >= 10 ? 'alert' : (sc.gad7.sum >= 5 ? 'warn' : 'ok') });
      if (allow('isi') && sc.isi)   moodBars.push({ label: 'ISI (Insomnio /28)', value: Math.round((sc.isi.sum / 28) * 100), valLabel: `${sc.isi.sum}/28`, color: sc.isi.sum >= 15 ? 'alert' : (sc.isi.sum >= 8 ? 'warn' : 'ok') });
      if (allow('spin') && sc.spin) moodBars.push({ label: 'SPIN (Ans. social /68)', value: Math.round((sc.spin.sum / 68) * 100), valLabel: `${sc.spin.sum}/68`, color: sc.spin.sum >= 31 ? 'alert' : (sc.spin.sum >= 19 ? 'warn' : 'ok') });
      if (allow('pcl5') && sc.pcl5) moodBars.push({ label: 'PCL-5 (TEPT /80)', value: Math.round((sc.pcl5.sum / 80) * 100), valLabel: `${sc.pcl5.sum}/80`, color: sc.pcl5.sum >= 33 ? 'alert' : 'ok' });
      if (allow('ders_sf') && sc.ders_sf) moodBars.push({ label: 'DERS-SF (Regul. emoc. /90)', value: Math.round((sc.ders_sf.sum / 90) * 100), valLabel: `${sc.ders_sf.sum}/90`, color: sc.ders_sf.sum >= 55 ? 'alert' : (sc.ders_sf.sum >= 45 ? 'warn' : 'ok') });
      if (moodBars.length) {
        boxes.push({ title: 'Perfil sintomático transversal (% del máximo de cada escala)', full: true, svg: C.svgHorizontalBars(moodBars, 100, { cutoffs: [{ value: 38, label: 'Ref. clínica aprox.', color: 'warn' }] }) });
      }
    }
    return boxes;
  }

  function buildHcPrintHtml(ctx, opts) {
    const S = window.AppScoring, { patient, submission, interviews, cgis, displayName } = ctx;
    const ins = extractClinicalInsights({ ...ctx, pronounCode: opts.pronounCode || ctx.pronounCode });
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento, submission ? submission.fecha_envio : '');
    const patLabel = opts.useRealName ? `${displayName} (${patient.paciente_id})` : patient.paciente_id;

    const intOrd = ['diva5', 'cssrs', 'madrs', 'bipolarity_index', 'ymrs', 'fast', 'ybocs'];
    const sortedEnts = (interviews || []).slice().sort((a, b) => (intOrd.indexOf(a.instrumento_id) === -1 ? 99 : intOrd.indexOf(a.instrumento_id)) - (intOrd.indexOf(b.instrumento_id) === -1 ? 99 : intOrd.indexOf(b.instrumento_id)));
    const tableRows = [];
    sortedEnts.forEach(ev => {
      const r = S.scoreInterview(ev.instrumento_id, ev.datos);
      tableRows.push(`<tr><td><strong>${esc(ev.instrumento_id.toUpperCase())} (Consulta · ${S.formatDateAR(ev.fecha)})</strong></td><td>${r.total !== undefined ? `${r.total}/${r.max}` : (r.adulto_a !== undefined ? `Adulto A:${r.adulto_a}/9 H/I:${r.adulto_hi}/9` : esc(r.riesgo || 'Registrada'))}</td><td>${esc(r.diagnostico_label || r.label)}</td><td style="font-size:7.8pt;color:#475569;">Evaluación heteroadministrada (${esc(ev.estado)})</td></tr>`);
    });
    SCALE_META.forEach(m => {
      if (!ins.sc[m.id]) return;
      const r = getScaleSummaryRow(m.id, ins.sc[m.id]);
      tableRows.push(`<tr><td><strong>${esc(r.name)}</strong><div style="font-size:7.8pt;color:#64748B;">${esc(r.group)}</div></td><td>${esc(r.scoreStr)}</td><td>${esc(r.levelLabel)}</td><td style="font-size:7.8pt;color:#475569;">${esc(r.cutoff)}</td></tr>`);
    });

    const chartBoxes = opts.includeCharts ? buildChartsForPrint(ctx, null, false) : [];

    return `
      <div class="print-header">
        <h1>Informe de Evaluación Psicométrica — Historia Clínica</h1>
        <p>${esc(window.APP_CONFIG.CLINICIAN_NAME)} · ${esc(window.APP_CONFIG.CLINICIAN_SUBTITLE)} · Emisión: ${S.formatDateAR(new Date().toISOString())}</p>
      </div>
      <div class="print-meta">
        <div><strong>${esc(ins.pf.Pac)}:</strong> ${esc(patLabel)} · <strong>Edad:</strong> ${age !== null ? age + ' años' : 's/d'} (${S.formatDateAR(patient.fecha_nacimiento || patient.anio_nacimiento)})</div>
        <div><strong>Baremo de referencia:</strong> ${esc(patient.baremo_bdefs || patient.sexo || 'Combinado')}</div>
      </div>
      ${ins.alerts.length ? `<div class="print-alert-box"><strong>ALERTAS CLÍNICAS Y DE SEGURIDAD:</strong><ul style="margin:4px 0 0;padding-left:18px;">${ins.alerts.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
      <div class="print-section-box">
        <h2 style="margin:0 0 6px;font-size:10.5pt;color:#1E3A5F;">Encuadre metodológico e interpretación clínica</h2>
        <p class="print-narrative">${esc(opts.narrative)}</p>
      </div>
      ${tableRows.length ? `
        <div class="print-section">
          <h2>Resultados detallados por instrumento</h2>
          <table class="print-table">
            <thead><tr><th>Instrumento</th><th>Resultado</th><th>Interpretación psicométrica</th><th>Criterio / Puntos de corte</th></tr></thead>
            <tbody>${tableRows.join('')}</tbody>
          </table>
        </div>
      ` : ''}
      ${chartBoxes.length ? `
        <div class="print-section">
          <h2>Perfiles gráficos y puntos de corte</h2>
          <div class="print-charts-grid">
            ${chartBoxes.map(b => `<div class="print-chart-box ${b.full ? 'full-span' : ''}"><div class="print-chart-title">${esc(b.title)}</div>${b.svg}</div>`).join('')}
          </div>
        </div>
      ` : ''}
      ${opts.notes ? `<div class="print-section-box"><h2 style="margin:0 0 6px;font-size:10pt;color:#1E3A5F;">Observaciones clínicas adicionales</h2><p class="print-narrative">${esc(opts.notes)}</p></div>` : ''}
      <div class="print-sig-row"><div class="print-sig-box"><strong>${esc(window.APP_CONFIG.CLINICIAN_NAME)}</strong><br>${esc(window.APP_CONFIG.CLINICIAN_SUBTITLE)}</div></div>`;
  }

  // ===========================================================================
  // 2. INFORME PARA EL PACIENTE (AMENO, SERIO + ANEXO TÉCNICO OPTATIVO)
  // ===========================================================================
  function translateLevelFriendly(level) {
    if (level === 'esperable') return 'Sin dificultades llamativas en el período evaluado';
    if (level === 'subumbral') return 'Indicadores leves o presentes de forma intermitente';
    return 'Área con dificultades frecuentes / prioritaria para abordar';
  }

  function buildPatientNarrative(ctx, chosenIds) {
    const S = window.AppScoring, { submission } = ctx;
    const ins = extractClinicalInsights(ctx), sc = ins.sc;
    const allow = id => chosenIds.indexOf(id) !== -1;

    const focusAreas = [], mildAreas = [], preservedAreas = [];
    const labelMap = {
      asrs_v11: 'atención y organización diaria', baars_actual: 'atención sostenida y nivel de actividad',
      baars_infancia: 'antecedentes atencionales en la infancia', bdefs_lf: 'funciones ejecutivas (gestión del tiempo, organización y autorregulación)',
      bfis_lf: 'desempeño en actividades cotidianas', aci_cds: 'velocidad de procesamiento y energía mental',
      raads14: 'estilo de comunicación social y sensibilidad sensorial', aq50: 'rasgos del espectro autista',
      cat_q: 'esfuerzo de adaptación o camuflaje social', gsq: 'sensibilidad sensorial cotidiana',
      phq9: 'estado de ánimo y energía vital', gad7: 'preocupación y tensión ansiosa',
      spin: 'comodidad en situaciones sociales', pdss_sr: 'episodios de ansiedad aguda / pánico',
      ocir: 'pensamientos intrusivos y rutinas de comprobación', isi: 'calidad y continuidad del sueño',
      rmeq: 'ritmo biológico y horarios de descanso', ess: 'nivel de alerta y descanso diurno',
      ders_sf: 'manejo cotidiano de las emociones', bes: 'relación con la alimentación y el impulso de comer',
      who5: 'bienestar subjetivo general', fibser: 'tolerabilidad del tratamiento actual', salsex: 'bienestar en la esfera sexual'
    };

    chosenIds.forEach(sid => {
      if (!sc[sid] || !labelMap[sid]) return;
      const lvl = sc[sid].level;
      if (lvl === 'significativo' || lvl === 'alerta') focusAreas.push(labelMap[sid]);
      else if (lvl === 'subumbral') mildAreas.push(labelMap[sid]);
      else preservedAreas.push(labelMap[sid]);
    });

    const paras = [];
    paras.push(`Este informe resume los cuestionarios completados ${ins.pf.porPac} el ${S.formatDateAR(submission ? submission.fecha_envio : new Date().toISOString())} como parte del proceso de evaluación y seguimiento clínico. Su objetivo es ordenar con claridad qué aspectos hoy exigen mayor esfuerzo cotidiano y qué áreas funcionan como recursos o fortalezas.`);

    if (focusAreas.length) {
      paras.push(`Principales focos para trabajar en conjunto: en el período evaluado aparecieron dificultades más frecuentes en ${focusAreas.join(', ')}. Identificar estos puntos con precisión nos permite diseñar estrategias prácticas y objetivos concretos en consulta.`);
    }
    if (mildAreas.length) {
      paras.push(`Aspectos con indicadores leves o intermitentes: se registraron señales moderadas o puntuales en ${mildAreas.join(', ')}, que conviene monitorear a lo largo del seguimiento.`);
    }
    if (preservedAreas.length) {
      paras.push(`Áreas preservadas: no se observaron dificultades llamativas en ${preservedAreas.join(', ')}, lo cual constituye una base favorable para el plan terapéutico.`);
    }
    paras.push(`Estos cuestionarios reflejan la experiencia ${ins.pf.delPac} en un período determinado: no constituyen por sí solos un diagnóstico definitivo, sino un mapa de trabajo que siempre interpretamos en diálogo dentro de la consulta.`);
    return paras.join('\n\n');
  }

  function buildPatientPrintHtml(ctx, opts) {
    const S = window.AppScoring, { patient, submission, displayName } = ctx;
    const sc = submission ? S.scoreSubmission(submission) : {};
    const ins = { pf: S.getPronounForms(opts.pronounCode || ctx.pronounCode || S.inferPronouns(patient)) };
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento, submission ? submission.fecha_envio : '');
    const patLabel = opts.useRealName ? `${displayName} (${patient.paciente_id})` : patient.paciente_id;
    const chartBoxes = opts.includeCharts ? buildChartsForPrint(ctx, opts.scales, true) : [];

    // Resumen descriptivo ameno (sin alertas crudas de suicidio)
    const summaryCards = opts.scales.filter(sid => !!sc[sid]).map(sid => {
      const m = SCALE_META.find(x => x.id === sid) || { name: sid };
      const friendly = translateLevelFriendly(sc[sid].level);
      return `<tr><td><strong>${esc(m.name)}</strong></td><td>${esc(friendly)}</td></tr>`;
    });

    // Anexo técnico optativo para otro profesional
    const annexRows = opts.includeAnnex ? opts.scales.filter(sid => !!sc[sid]).map(sid => {
      const r = getScaleSummaryRow(sid, sc[sid]);
      // En el informe al paciente, evitamos mostrar texto crudo de riesgo suicida en la tabla del anexo (solo el puntaje numérico)
      const safeInterp = String(r.levelLabel || '').replace(/·\s*Riesgo.*$/i, '').trim();
      return `<tr><td><strong>${esc(r.name)}</strong></td><td>${esc(r.scoreStr)}</td><td>${esc(safeInterp)}</td><td style="font-size:7.6pt;color:#475569;">${esc(r.cutoff)}</td></tr>`;
    }) : [];

    return `
      <div class="print-header">
        <h1>Informe de Devolución Clínica</h1>
        <p>${esc(window.APP_CONFIG.CLINICIAN_NAME)} · ${esc(window.APP_CONFIG.CLINICIAN_SUBTITLE)}</p>
      </div>
      <div class="print-meta">
        <div><strong>${esc(ins.pf.Pac)}:</strong> ${esc(patLabel)}${age !== null ? ` · ${age} años` : ''}</div>
        <div><strong>Fecha de evaluación:</strong> ${S.formatDateAR(submission ? submission.fecha_envio : new Date().toISOString())}</div>
      </div>

      <div class="print-section-box">
        <h2 style="margin:0 0 6px;font-size:10.5pt;color:#1E3A5F;">Resumen general</h2>
        <p class="print-narrative">${esc(opts.narrative)}</p>
      </div>

      ${summaryCards.length ? `
        <div class="print-section">
          <h2>Panorama por área evaluada</h2>
          <table class="print-table">
            <thead><tr><th>Dimensión evaluada</th><th>Lectura orientativa</th></tr></thead>
            <tbody>${summaryCards.join('')}</tbody>
          </table>
        </div>
      ` : ''}

      ${chartBoxes.length ? `
        <div class="print-section">
          <h2>Perfil visual</h2>
          <div class="print-charts-grid">
            ${chartBoxes.map(b => `<div class="print-chart-box ${b.full ? 'full-span' : ''}"><div class="print-chart-title">${esc(b.title)}</div>${b.svg}</div>`).join('')}
          </div>
        </div>
      ` : ''}

      ${opts.notes ? `<div class="print-section-box"><h2 style="margin:0 0 6px;font-size:10pt;color:#1E3A5F;">Observaciones y acuerdos de trabajo</h2><p class="print-narrative">${esc(opts.notes)}</p></div>` : ''}

      <div class="print-footer"><strong>Encuadre clínico:</strong> Los cuestionarios autoadministrados son herramientas de apoyo y seguimiento que complementan la entrevista médica; no reemplazan la valoración profesional integral.</div>

      ${annexRows.length ? `
        <div class="print-page-break"></div>
        <div class="print-header">
          <h1>Anexo Técnico — Resumen de Puntajes para Interconsulta</h1>
          <p>${esc(patLabel)} · Evaluación del ${S.formatDateAR(submission ? submission.fecha_envio : new Date().toISOString())} · ${esc(window.APP_CONFIG.CLINICIAN_NAME)}</p>
        </div>
        <p style="font-size:8.8pt;color:#475569;margin:0 0 10px;">Síntesis cuantitativa destinada a profesionales tratantes o equipos interdisciplinarios intervinientes.</p>
        <table class="print-table">
          <thead><tr><th>Instrumento</th><th>Puntaje</th><th>Categoría orientativa</th><th>Referencias del instrumento</th></tr></thead>
          <tbody>${annexRows.join('')}</tbody>
        </table>
        <div class="print-sig-row"><div class="print-sig-box"><strong>${esc(window.APP_CONFIG.CLINICIAN_NAME)}</strong><br>${esc(window.APP_CONFIG.CLINICIAN_SUBTITLE)}</div></div>
      ` : ''}`;
  }

  // ===========================================================================
  // MODAL UNIFICADO DE EXPORTACIÓN
  // ===========================================================================
  function openExportModal(ctx, showToast) {
    const S = window.AppScoring;
    const { patient, submission, displayName, vaultUnlocked } = ctx;
    const sc = submission ? S.scoreSubmission(submission) : {};
    const hasRealName = vaultUnlocked && displayName !== patient.paciente_id;
    let mode = 'hc';
    let pronounCode = ctx.pronounCode || S.inferPronouns(patient);
    const availScales = SCALE_META.filter(m => !!sc[m.id]);
    let chosenPacScales = availScales.filter(m => !m.sensitive).map(m => m.id);
    if (!chosenPacScales.length) chosenPacScales = availScales.map(m => m.id);
    const curCtx = () => ({ ...ctx, pronounCode });
    let hcNarrativeCache = buildHcNarrative(curCtx());
    let pacNarrativeCache = submission ? buildPatientNarrative(curCtx(), chosenPacScales) : '';
    let pacIncludeCharts = true, pacIncludeAnnex = true, hcIncludeCharts = true;
    const modal = document.createElement('div'); modal.className = 'modal-backdrop';

    function render() {
      const pronounSelectHtml = `<div class="field"><label>Pronombres en el informe</label><select id="exp-pronoun" class="select"><option value="M" ${pronounCode === 'M' ? 'selected' : ''}>Masculino (el paciente)</option><option value="F" ${pronounCode === 'F' ? 'selected' : ''}>Femenino (la paciente)</option><option value="X" ${pronounCode === 'X' ? 'selected' : ''}>Neutro (le paciente)</option></select></div>`;
      modal.innerHTML = `<div class="modal-card" style="max-width:740px;">
        <div class="card-header" style="margin-bottom:10px;">
          <div><h3 class="card-title">Exportar — ${esc(displayName)}</h3><p class="card-desc">Podés ajustar los pronombres, editar el texto antes de imprimir o descargar los datos crudos de este paciente.</p></div>
          <button type="button" class="btn btn-sm btn-ghost" id="exp-x">✕</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">
          <button type="button" class="btn btn-sm ${mode === 'hc' ? 'btn-primary' : ''}" id="exp-mode-hc" style="flex:1;min-width:130px;">Historia Clínica</button>
          <button type="button" class="btn btn-sm ${mode === 'paciente' ? 'btn-primary' : ''}" id="exp-mode-pac" style="flex:1;min-width:130px;" ${!submission ? 'disabled' : ''}>Para el paciente</button>
          <button type="button" class="btn btn-sm ${mode === 'raw' ? 'btn-primary' : ''}" id="exp-mode-raw" style="flex:1;min-width:130px;">Datos crudos</button>
        </div>
        ${mode === 'hc' ? `
          <div class="form-grid"><div class="field"><label>Identificación</label><select id="exp-hc-id" class="select">${hasRealName ? `<option value="name">Nombre real (${esc(displayName)}) y código</option>` : ''}<option value="code">Solo código (${esc(patient.paciente_id)})</option></select></div>${pronounSelectHtml}</div>
          <div style="margin-bottom:10px;"><label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:0.86rem;font-weight:600;"><input type="checkbox" id="exp-hc-charts" ${hcIncludeCharts ? 'checked' : ''}> Incluir gráficos con puntos de corte en el PDF</label></div>
          <div class="field"><label>Encuadre metodológico e interpretación clínica (editable)</label><textarea id="exp-hc-narrative" class="textarea" rows="8">${esc(hcNarrativeCache)}</textarea></div>
          <div class="field"><label>Observaciones clínicas adicionales (opcional)</label><textarea id="exp-hc-notes" class="textarea" rows="2" placeholder="Diagnóstico diferencial, plan terapéutico o indicaciones..."></textarea></div>
          <div class="modal-actions"><button type="button" class="btn" id="exp-cancel">Cancelar</button><button type="button" class="btn btn-accent" id="exp-copy-hc">Copiar texto para HC</button><button type="button" class="btn btn-primary" id="exp-print-hc">Generar PDF Historia Clínica</button></div>
        ` : mode === 'paciente' ? `
          <div class="form-grid"><div class="field"><label>Identificación</label><select id="exp-pac-id" class="select">${hasRealName ? `<option value="name">Nombre real (${esc(displayName)}) y código</option>` : ''}<option value="code">Solo código (${esc(patient.paciente_id)})</option></select></div>${pronounSelectHtml}</div>
          <div class="field"><label>Escalas incluidas en la devolución <span class="small muted">(los tamizajes sensibles vienen destildados por defecto)</span></label>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:5px;max-height:150px;overflow:auto;padding:6px;border:1px solid var(--border);border-radius:8px;background:var(--surface-alt);">${availScales.map(m => `<label style="display:flex;align-items:center;gap:6px;font-size:0.8rem;cursor:pointer;"><input type="checkbox" name="exp-pac-sc" value="${esc(m.id)}" ${chosenPacScales.indexOf(m.id) !== -1 ? 'checked' : ''}><span>${esc(m.name)}</span></label>`).join('')}</div>
          </div>
          <div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:10px;">
            <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;font-weight:600;cursor:pointer;"><input type="checkbox" id="exp-pac-charts" ${pacIncludeCharts ? 'checked' : ''}> Incluir gráficos de perfil</label>
            <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;font-weight:600;cursor:pointer;"><input type="checkbox" id="exp-pac-annex" ${pacIncludeAnnex ? 'checked' : ''}> Incluir anexo técnico de puntajes para interconsulta</label>
          </div>
          <div class="field"><label>Texto de devolución para el paciente (editable)</label><textarea id="exp-pac-narrative" class="textarea" rows="7">${esc(pacNarrativeCache)}</textarea></div>
          <div class="field"><label>Observaciones y acuerdos de trabajo (opcional)</label><textarea id="exp-pac-notes" class="textarea" rows="2" placeholder="Objetivos terapéuticos, próximo control o sugerencias prácticas..."></textarea></div>
          <div class="modal-actions"><button type="button" class="btn" id="exp-cancel">Cancelar</button><button type="button" class="btn btn-primary" id="exp-print-pac">Generar PDF para Paciente</button></div>
        ` : `
          <div class="card-subtle" style="margin-bottom:12px;"><p class="small" style="margin:0;">Descargá toda la información registrada únicamente para <strong>${esc(patient.paciente_id)}</strong> (todas sus tomas, allegados, entrevistas y CGI, anonimizada sin nombres reales descifrados).</p></div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <button type="button" class="btn btn-primary" id="exp-raw-json">Descargar respaldo completo de este paciente (.JSON)</button>
            <button type="button" class="btn" id="exp-raw-csv">Descargar CSV Resumen de puntajes</button>
            <button type="button" class="btn" id="exp-raw-items-csv">Descargar CSV Detalle ítem por ítem y comentarios</button>
          </div>
          <div class="modal-actions"><button type="button" class="btn" id="exp-cancel">Cerrar</button></div>
        `}
      </div>`;

      modal.querySelector('#exp-x').addEventListener('click', () => modal.remove());
      modal.querySelector('#exp-cancel').addEventListener('click', () => modal.remove());
      modal.querySelector('#exp-mode-hc').addEventListener('click', () => { mode = 'hc'; render(); });
      modal.querySelector('#exp-mode-pac').addEventListener('click', () => { if (submission) { mode = 'paciente'; render(); } });
      modal.querySelector('#exp-mode-raw').addEventListener('click', () => { mode = 'raw'; render(); });
      const prSel = modal.querySelector('#exp-pronoun');
      if (prSel) prSel.addEventListener('change', () => { pronounCode = prSel.value; hcNarrativeCache = buildHcNarrative(curCtx()); if (submission) pacNarrativeCache = buildPatientNarrative(curCtx(), chosenPacScales); render(); });
      if (mode === 'hc') {
        const chChk = modal.querySelector('#exp-hc-charts'), narBox = modal.querySelector('#exp-hc-narrative');
        chChk.addEventListener('change', () => { hcIncludeCharts = chChk.checked; });
        narBox.addEventListener('input', () => { hcNarrativeCache = narBox.value; });
        modal.querySelector('#exp-copy-hc').addEventListener('click', () => {
          const useReal = modal.querySelector('#exp-hc-id').value === 'name';
          window.AppAPI.copyText(buildHcPlainText({ ...curCtx(), useRealName: useReal }, narBox.value.trim(), modal.querySelector('#exp-hc-notes').value.trim())).then(() => showToast('Resumen técnico copiado para Historia Clínica.'));
        });
        modal.querySelector('#exp-print-hc').addEventListener('click', () => {
          const useReal = modal.querySelector('#exp-hc-id').value === 'name';
          document.getElementById('print-report').innerHTML = buildHcPrintHtml(curCtx(), { useRealName: useReal, pronounCode, includeCharts: chChk.checked, narrative: narBox.value.trim(), notes: modal.querySelector('#exp-hc-notes').value.trim() });
          modal.remove(); setTimeout(() => window.print(), 140);
        });
      } else if (mode === 'paciente') {
        const narBox = modal.querySelector('#exp-pac-narrative');
        narBox.addEventListener('input', () => { pacNarrativeCache = narBox.value; });
        modal.querySelector('#exp-pac-charts').addEventListener('change', e => { pacIncludeCharts = e.target.checked; });
        modal.querySelector('#exp-pac-annex').addEventListener('change', e => { pacIncludeAnnex = e.target.checked; });
        modal.querySelectorAll('input[name="exp-pac-sc"]').forEach(cb => cb.addEventListener('change', () => {
          chosenPacScales = Array.from(modal.querySelectorAll('input[name="exp-pac-sc"]:checked')).map(el => el.value);
          pacNarrativeCache = buildPatientNarrative(curCtx(), chosenPacScales); narBox.value = pacNarrativeCache;
        }));
        modal.querySelector('#exp-print-pac').addEventListener('click', () => {
          const useReal = modal.querySelector('#exp-pac-id').value === 'name';
          document.getElementById('print-report').innerHTML = buildPatientPrintHtml(curCtx(), { scales: chosenPacScales, useRealName: useReal, pronounCode, includeCharts: pacIncludeCharts, includeAnnex: pacIncludeAnnex, narrative: narBox.value.trim(), notes: modal.querySelector('#exp-pac-notes').value.trim() });
          modal.remove(); setTimeout(() => window.print(), 140);
        });
      } else {
        const stWrap = { data: ctx.fullData || { pacientes: [patient], asignaciones: [], respuestas: [submission, ...(ctx.informantSubmissions || [])].filter(Boolean), evaluaciones_clinicas: ctx.cgis || [], entrevistas_clinicas: ctx.interviews || [] } };
        modal.querySelector('#exp-raw-json').addEventListener('click', () => { window.SettingsUI.exportJsonForIds(stWrap, [patient.paciente_id]); showToast('Respaldo JSON del paciente descargado.'); });
        modal.querySelector('#exp-raw-csv').addEventListener('click', () => { window.SettingsUI.exportSummaryCsvForIds(stWrap, [patient.paciente_id]); showToast('CSV resumen descargado.'); });
        modal.querySelector('#exp-raw-items-csv').addEventListener('click', () => { window.SettingsUI.exportItemsCsvForIds(stWrap, [patient.paciente_id]); showToast('CSV ítem por ítem descargado.'); });
      }
    }
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    render();
  }

  return { openExportModal, buildHcNarrative, buildPatientNarrative };
})();
