/**
 * Escalas Clínicas — Motor Psicométrico y de Puntos de Corte (v1.1.0)
 * - Nunca imputa "1" ante ítems sin responder: calcula media real, conteo de omisiones
 *   y puntaje prorrateado orientativo (si faltan ≤20% de los ítems de la subescala).
 * - Calcula edad exacta a partir de fecha_nacimiento (con respaldo a anio_nacimiento).
 * - Incluye cálculo completo de DIVA-5 (Criterios DSM-5 A–E y presentación sugerida).
 */
window.AppScoring = (function () {
  'use strict';

  const CGI_S_LABELS = {
    1: '1 — Normal, no enfermo',
    2: '2 — En el límite',
    3: '3 — Levemente enfermo',
    4: '4 — Moderadamente enfermo',
    5: '5 — Marcadamente enfermo',
    6: '6 — Gravemente enfermo',
    7: '7 — Entre los más gravemente enfermos'
  };

  const CGI_I_LABELS = {
    1: '1 — Muchísimo mejor',
    2: '2 — Mucho mejor',
    3: '3 — Mínimamente mejor',
    4: '4 — Sin cambios',
    5: '5 — Mínimamente peor',
    6: '6 — Mucho peor',
    7: '7 — Muchísimo peor'
  };

  function formatNum(val, decimals) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    const d = decimals !== undefined ? decimals : 2;
    return Number(val).toFixed(d).replace('.', ',');
  }

  function formatPct(ratio) {
    if (ratio === null || ratio === undefined || Number.isNaN(Number(ratio))) return '—';
    return Math.round(Number(ratio) * 100) + '%';
  }

  function formatDateAR(iso) {
    if (!iso) return '—';
    const s = String(iso).slice(0, 10);
    const parts = s.split('-');
    if (parts.length === 3 && parts[0].length === 4) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return String(iso);
  }

  function calcExactAge(fechaNac, anioNac, refIso) {
    const ref = refIso ? new Date(String(refIso).slice(0, 10) + 'T12:00:00') : new Date();
    if (fechaNac && /^\d{4}-\d{2}-\d{2}/.test(String(fechaNac))) {
      const p = String(fechaNac).slice(0, 10).split('-').map(Number);
      let age = ref.getFullYear() - p[0];
      const mDiff = (ref.getMonth() + 1) - p[1];
      if (mDiff < 0 || (mDiff === 0 && ref.getDate() < p[2])) age--;
      return age >= 0 && age < 130 ? age : null;
    }
    if (anioNac && Number(anioNac) > 1900) {
      return ref.getFullYear() - Number(anioNac);
    }
    return null;
  }

  function formatAmbitos(val) {
    if (Array.isArray(val)) return val.length ? val.join(', ') : 'Ninguno';
    if (!val) return '';
    return String(val);
  }

  function parseFlexibleNumber(str) {
    if (str === null || str === undefined || str === '') return null;
    if (typeof str === 'number') return Number.isNaN(str) ? null : str;
    const clean = String(str).trim().replace(',', '.');
    if (clean === '' || clean.toUpperCase() === 'NO') return null;
    const n = Number(clean);
    return Number.isNaN(n) ? null : n;
  }

  function getNums(scaleResp, start, end) {
    const out = [];
    const total = end - start + 1;
    if (!scaleResp) return { vals: out, total, answered: 0, missing: total, missingPct: 1 };
    for (let i = start; i <= end; i++) {
      const v = parseFlexibleNumber(scaleResp['i' + i]);
      if (v !== null) out.push(v);
    }
    const answered = out.length;
    const missing = total - answered;
    return { vals: out, total, answered, missing, missingPct: total ? missing / total : 0 };
  }

  function sum(arr) { return arr.reduce((a, b) => a + b, 0); }
  function avg(arr) { return arr.length ? sum(arr) / arr.length : null; }
  function countGe(arr, threshold) { return arr.filter(x => x >= threshold).length; }

  function calcSubscale(scaleResp, start, end, thresholdGe) {
    const g = getNums(scaleResp, start, end);
    const s = sum(g.vals);
    const m = avg(g.vals);
    const prorated = (g.missing > 0 && g.missingPct <= 0.2 && m !== null) ? Math.round(m * g.total) : null;
    return {
      sum: s, mean: m, proratedSum: prorated,
      count3: thresholdGe !== undefined ? countGe(g.vals, thresholdGe) : undefined,
      answered: g.answered, total: g.total, missing: g.missing,
      missingPct: g.missingPct, caution: g.missingPct > 0.2
    };
  }

  function scoreBaarsInfancia(resp) {
    if (!resp) return null;
    const inat = calcSubscale(resp, 1, 9, 3);
    const hi   = calcSubscale(resp, 10, 18, 3);
    const all  = calcSubscale(resp, 1, 18, 3);
    const maxSym = Math.max(inat.count3, hi.count3);
    let level = 'esperable', levelLabel = 'Bajo umbral retrospectivo';
    if (maxSym >= 6) { level = 'significativo'; levelLabel = 'Cumple umbral infantil (≥6)'; }
    else if (maxSym >= 3) { level = 'subumbral'; levelLabel = 'Varios síntomas (<12 a · ≥3)'; }
    return {
      inat, hi, total: all,
      ambitos: formatAmbitos(resp.ambitos), ambitosRaw: resp.ambitos || [],
      missingTotal: all.missing, caution: all.caution,
      level, levelLabel, cutoffText: '≥3 inicio (<12 a) · ≥6 umbral infantil'
    };
  }

  function scoreBaarsActual(resp) {
    if (!resp) return null;
    const inat = calcSubscale(resp, 1, 9, 3);
    const hi   = calcSubscale(resp, 10, 18, 3);
    const hip  = calcSubscale(resp, 10, 14, 3);
    const imp  = calcSubscale(resp, 15, 18, 3);
    const sct  = calcSubscale(resp, 19, 27, 3);
    const tdahTotal = calcSubscale(resp, 1, 18, 3);
    const totalAll  = calcSubscale(resp, 1, 27, 3);

    const inatPos = inat.count3 >= 5, hiPos = hi.count3 >= 5, sctPos = sct.count3 >= 5;
    let level = 'esperable', levelLabel = 'Bajo umbral DSM-5-TR';
    if (inatPos && hiPos) { level = 'significativo'; levelLabel = 'Positivo combinado (≥5 en ambos)'; }
    else if (inatPos)     { level = 'significativo'; levelLabel = 'Positivo Inatención (≥5)'; }
    else if (hiPos)       { level = 'significativo'; levelLabel = 'Positivo H/I (≥5)'; }
    else if (inat.count3 >= 3 || hi.count3 >= 3 || sctPos) { level = 'subumbral'; levelLabel = 'Subumbral / valorar CDS'; }

    return {
      inat, hi, hip, imp, sct,
      tdahTotal: {
        sum: tdahTotal.sum, count3: tdahTotal.count3, max: 72,
        pct: tdahTotal.answered ? (tdahTotal.sum - tdahTotal.answered) / (tdahTotal.answered * 3) : 0,
        missing: tdahTotal.missing
      },
      sctPct: sct.answered ? (sct.sum - sct.answered) / (sct.answered * 3) : 0,
      edad_inicio: resp.edad_inicio || '',
      ambitos: formatAmbitos(resp.ambitos), ambitosRaw: resp.ambitos || [],
      missingTotal: totalAll.missing, caution: totalAll.caution,
      level, levelLabel, cutoffText: 'Corte adulto DSM-5-TR: ≥5/9 síntomas (ítems en 3 o 4)'
    };
  }

  function scoreBdefs(resp) {
    if (!resp) return null;
    const dims = [
      { key: 'tiempo',      label: 'Gestión del Tiempo',  start: 1,  end: 21 },
      { key: 'org',         label: 'Organización y Prob.', start: 22, end: 45 },
      { key: 'autocontrol', label: 'Autocontrol',         start: 46, end: 64 },
      { key: 'motivacion',  label: 'Automotivación',      start: 65, end: 76 },
      { key: 'emocional',   label: 'Autorreg. Emocional', start: 77, end: 89 }
    ];
    const outDims = dims.map(d => {
      const sub = calcSubscale(resp, d.start, d.end, 3);
      const maxVal = d.end - d.start + 1;
      const pct = sub.answered ? (sub.sum - sub.answered) / (sub.answered * 3) : 0;
      return {
        key: d.key, label: d.label, sum: sub.sum, mean: sub.mean, proratedSum: sub.proratedSum,
        count3: sub.count3, answered: sub.answered, totalItems: maxVal, missing: sub.missing,
        caution: sub.caution, max: maxVal * 4, pct: Math.max(0, Math.min(1, pct))
      };
    });
    const all = calcSubscale(resp, 1, 89, 3);
    const meanVal = all.mean || 0;
    let level = 'esperable', levelLabel = 'Rango bajo / esperable';
    if (meanVal >= 2.5)      { level = 'significativo'; levelLabel = 'Disfunción ejecutiva elevada'; }
    else if (meanVal >= 2.0) { level = 'subumbral';     levelLabel = 'Dificultad ejecutiva moderada'; }
    return {
      dimensions: outDims,
      total: { sum: all.sum, mean: all.mean, proratedSum: all.proratedSum, count3: all.count3, answered: all.answered, totalItems: 89, missing: all.missing, max: 356 },
      missingTotal: all.missing, caution: all.caution,
      level, levelLabel, cutoffText: 'Ref. orientativa: media ≥2,0 moderada · ≥2,5 elevada'
    };
  }

  function scoreBfis(resp) {
    if (!resp) return null;
    const domainNames = [
      'Familia inmediata', 'Tareas domésticas', 'Trabajo / ocupación', 'Actividades sociales (extraños)',
      'Amistades', 'Actividades comunitarias', 'Estudios / formación', 'Relación de pareja',
      'Manejo del dinero', 'Conducción de vehículos', 'Vida sexual', 'Responsabilidades diarias',
      'Cuidado de la salud', 'Salud preventiva', 'Crianza de hijos'
    ];
    const domains = [], validNums = [];
    let noCount = 0, missingCount = 0;
    for (let i = 1; i <= 15; i++) {
      const raw = resp['i' + i];
      const isNo = raw !== undefined && raw !== null && String(raw).trim().toUpperCase() === 'NO';
      const num = isNo ? null : parseFlexibleNumber(raw);
      if (isNo) noCount++;
      else if (num !== null) validNums.push(num);
      else missingCount++;
      domains.push({ idx: i, name: domainNames[i - 1], raw, isNo, value: num });
    }
    const meanVal = avg(validNums);
    const severeCount = validNums.filter(v => v >= 7).length;
    const relCount = validNums.filter(v => v >= 5).length;

    let level = 'esperable', levelLabel = 'Deterioro bajo (<5)';
    if ((meanVal !== null && meanVal >= 7) || severeCount >= 2) { level = 'significativo'; levelLabel = 'Deterioro severo (≥7)'; }
    else if ((meanVal !== null && meanVal >= 5) || relCount >= 2) { level = 'significativo'; levelLabel = 'Deterioro significativo (≥5 en ≥2 áreas)'; }
    else if (relCount === 1 || (meanVal !== null && meanVal >= 3)) { level = 'subumbral'; levelLabel = 'Deterioro leve / focalizado'; }
    return {
      domains, validCount: validNums.length, noCount, missingTotal: missingCount,
      sum: sum(validNums), mean: meanVal, severeCount, relCount,
      level, levelLabel, cutoffText: 'Por área: ≥5 moderado · ≥7 severo (DSM-5: ≥2 áreas)'
    };
  }

  function scoreAci(resp) {
    if (!resp) return null;
    const all = calcSubscale(resp, 1, 16, 2);
    const coreIdx = [3, 4, 5, 7, 8, 9, 10, 12, 13, 15];
    const coreVals = [];
    coreIdx.forEach(i => { const v = parseFlexibleNumber(resp['i' + i]); if (v !== null) coreVals.push(v); });
    const coreSum = sum(coreVals), coreMean = avg(coreVals);
    let level = 'esperable', levelLabel = 'CDS bajo';
    if (coreMean !== null && coreMean >= 2.0)      { level = 'significativo'; levelLabel = 'CDS elevado (núcleo ≥20/30)'; }
    else if (coreMean !== null && coreMean >= 1.5) { level = 'subumbral';     levelLabel = 'CDS moderado / limítrofe (≥15/30)'; }
    return {
      total: { sum: all.sum, mean: all.mean, answered: all.answered, missing: all.missing, max: 48, pct: all.answered ? all.sum / (all.answered * 3) : 0 },
      core10: { sum: coreSum, mean: coreMean, answered: coreVals.length, missing: coreIdx.length - coreVals.length, max: 30, pct: coreVals.length ? coreSum / (coreVals.length * 3) : 0 },
      missingTotal: all.missing, caution: all.caution,
      level, levelLabel, cutoffText: 'Núcleo 10 ítems: ≥15/30 moderado · ≥20/30 elevado'
    };
  }

  function scorePhq9(resp) {
    if (!resp) return null;
    const g = calcSubscale(resp, 1, 9);
    const total = g.sum;
    const i9 = parseFlexibleNumber(resp.i9) || 0;
    let band = 'Mínima', level = 'esperable';
    if (total >= 20)      { band = 'Grave'; level = 'significativo'; }
    else if (total >= 15) { band = 'Moderadamente grave'; level = 'significativo'; }
    else if (total >= 10) { band = 'Moderada'; level = 'significativo'; }
    else if (total >= 5)  { band = 'Leve'; level = 'subumbral'; }
    if (i9 >= 1) level = 'alerta';
    return {
      sum: total, proratedSum: g.proratedSum, max: 27, answered: g.answered,
      missingTotal: g.missing, caution: g.caution, band, item9: i9, alertSafety: i9 >= 1,
      impacto: resp.impacto || '', level, levelLabel: i9 >= 1 ? `${band} · ALERTA Ítem 9` : band,
      cutoffText: '0–4 mín. · 5–9 leve · ≥10 corte clínico · Ítem 9 ≥1 alerta'
    };
  }

  function scoreGad7(resp) {
    if (!resp) return null;
    const g = calcSubscale(resp, 1, 7);
    const total = g.sum;
    let band = 'Mínima', level = 'esperable';
    if (total >= 15)      { band = 'Severa'; level = 'significativo'; }
    else if (total >= 10) { band = 'Moderada'; level = 'significativo'; }
    else if (total >= 5)  { band = 'Leve'; level = 'subumbral'; }
    return {
      sum: total, proratedSum: g.proratedSum, max: 21, answered: g.answered,
      missingTotal: g.missing, caution: g.caution, band, level, levelLabel: band,
      cutoffText: '0–4 mín. · 5–9 leve · ≥10 corte tamizaje · ≥15 severa'
    };
  }

  function scoreMdq(resp) {
    if (!resp) return null;
    let yesCount = 0, answered = 0;
    const yesItems = [];
    for (let i = 1; i <= 13; i++) {
      const v = String(resp['i' + i] || '').trim().toLowerCase();
      if (v) answered++;
      if (v === 'sí' || v === 'si' || v === '1' || v === 'true') { yesCount++; yesItems.push(i); }
    }
    const p2 = String(resp.p2 || '').trim(), p3 = String(resp.p3 || '').trim();
    const p4 = String(resp.p4 || '').trim(), p5 = String(resp.p5 || '').trim();
    const p2Yes = p2.toLowerCase() === 'sí' || p2.toLowerCase() === 'si';
    const p3ModSev = p3 === 'Problema moderado' || p3 === 'Problema serio';
    const positiveFull = yesCount >= 7 && p2Yes && p3ModSev;
    const positivePartial = !positiveFull && yesCount >= 7 && p2Yes;
    let resultado = 'Negativo', level = 'esperable';
    if (positiveFull)         { resultado = 'POSITIVO'; level = 'significativo'; }
    else if (positivePartial) { resultado = 'Parcial (valorar TB-II)'; level = 'subumbral'; }
    const actPos = [1, 3, 4, 8, 9].filter(i => yesItems.indexOf(i) !== -1).length;
    const actNeg = [2, 6, 7, 12, 13].filter(i => yesItems.indexOf(i) !== -1).length;
    return {
      yesCount, answered, missingTotal: 13 - answered, p2, p3, p4, p5,
      positiveFull, positivePartial, resultado, level, levelLabel: resultado,
      actPos, actNeg, cutoffText: 'Positivo: ≥7 Sí + P2 (Sí) + P3 (Moderado/Serio)'
    };
  }

  function scoreIsi(resp) {
    if (!resp) return null;
    const g = calcSubscale(resp, 1, 7);
    const total = g.sum;
    let band = 'Sin insomnio significativo', level = 'esperable';
    if (total >= 22)      { band = 'Insomnio clínico grave'; level = 'significativo'; }
    else if (total >= 15) { band = 'Insomnio clínico moderado'; level = 'significativo'; }
    else if (total >= 8)  { band = 'Insomnio subumbral'; level = 'subumbral'; }
    return {
      sum: total, proratedSum: g.proratedSum, max: 28, answered: g.answered,
      missingTotal: g.missing, caution: g.caution, band, level, levelLabel: band,
      cutoffText: '0–7 sin insomnio · 8–14 subumbral · ≥15 clínico · ≥22 grave'
    };
  }

  function scoreDiva5(datos, def) {
    const d = datos || {};
    const crit = d.criterios || {};
    const aIds = ['A1','A2','A3','A4','A5','A6','A7','A8','A9'];
    const hiIds = ['HI1','HI2','HI3','HI4','HI5','HI6','HI7','HI8','HI9'];
    let adulto_a = 0, infancia_a = 0, adulto_hi = 0, infancia_hi = 0;
    aIds.forEach(id => {
      if (crit[id] && crit[id].adulto_presente === 'Sí') adulto_a++;
      if (crit[id] && crit[id].infancia_presente === 'Sí') infancia_a++;
    });
    hiIds.forEach(id => {
      if (crit[id] && crit[id].adulto_presente === 'Sí') adulto_hi++;
      if (crit[id] && crit[id].infancia_presente === 'Sí') infancia_hi++;
    });
    const critA_infancia = (infancia_a >= 3 || infancia_hi >= 3);
    const critA_adulto_a = adulto_a >= 5, critA_adulto_hi = adulto_hi >= 5;
    let sugeridoCode = 'NO';
    if (critA_adulto_a && critA_adulto_hi && critA_infancia) sugeridoCode = '314.01C';
    else if (critA_adulto_a && critA_infancia) sugeridoCode = '314.00';
    else if (critA_adulto_hi && critA_infancia) sugeridoCode = '314.01H';

    const diagList = (def && def.diagnosticos_dsm5) || [
      { code: 'NO', label: 'No cumple criterios para TDAH' },
      { code: '314.01C', label: '314.01 — TDAH, presentación combinada' },
      { code: '314.00', label: '314.00 — TDAH, presentación predominante con falta de atención' },
      { code: '314.01H', label: '314.01 — TDAH, presentación predominante hiperactiva/impulsiva' },
      { code: '314.01O', label: '314.01 — Otro TDAH especificado' },
      { code: '314.01N', label: '314.01 — TDAH no especificado' }
    ];
    const chosenCode = d.diagnostico_code || sugeridoCode;
    const chosenObj = diagList.find(x => x.code === chosenCode) || diagList[0];
    return {
      adulto_a, adulto_hi, infancia_a, infancia_hi,
      critA_infancia, critA_adulto_a, critA_adulto_hi, critA_adulto: critA_adulto_a || critA_adulto_hi,
      sugerido_code: sugeridoCode, diagnostico_code: chosenCode, diagnostico_label: chosenObj.label,
      remision_parcial: !!d.remision_parcial, gravedad: d.gravedad || '',
      criterio_b_si: d.criterio_b ? d.criterio_b.desde_siempre === 'Sí' : false,
      edad_inicio: d.criterio_b ? (d.criterio_b.edad_inicio || '') : '',
      disfuncion_adulto_ge2: d.disfuncion_adulto_ge2 || '',
      disfuncion_infancia_ge2: d.disfuncion_infancia_ge2 || '',
      criterio_e_descartado: d.criterio_e_descartado || ''
    };
  }

  function scoreScale(scaleId, scaleResp) {
    if (!scaleResp) return null;
    if (scaleId === 'baars_infancia' || scaleId === 'baars_infancia_allegado') return scoreBaarsInfancia(scaleResp);
    if (scaleId === 'baars_actual' || scaleId === 'baars_actual_allegado') return scoreBaarsActual(scaleResp);
    if (scaleId === 'bdefs_lf' || scaleId === 'bdefs_lf_allegado') return scoreBdefs(scaleResp);
    if (scaleId === 'bfis_lf' || scaleId === 'bfis_lf_allegado') return scoreBfis(scaleResp);
    if (scaleId === 'aci_cds') return scoreAci(scaleResp);
    if (scaleId === 'phq9') return scorePhq9(scaleResp);
    if (scaleId === 'gad7') return scoreGad7(scaleResp);
    if (scaleId === 'mdq') return scoreMdq(scaleResp);
    if (scaleId === 'isi') return scoreIsi(scaleResp);
    return null;
  }

  function scoreSubmission(submission) {
    const resp = (submission && submission.respuestas) || {};
    const out = {};
    Object.keys(resp).forEach(sid => { const sc = scoreScale(sid, resp[sid]); if (sc) out[sid] = sc; });
    return out;
  }

  function comparePatientVsInformant(pacSub, infSub) {
    const p = scoreSubmission(pacSub), i = scoreSubmission(infSub), rows = [];
    if (p.baars_infancia && i.baars_infancia_allegado) {
      rows.push({ label: 'BAARS Infancia — Inatención (≥3)', short: 'Inf.\nInat.', pVal: p.baars_infancia.inat.count3, iVal: i.baars_infancia_allegado.inat.count3, max: 9, cutoff: 6 });
      rows.push({ label: 'BAARS Infancia — H/I (≥3)', short: 'Inf.\nH/I', pVal: p.baars_infancia.hi.count3, iVal: i.baars_infancia_allegado.hi.count3, max: 9, cutoff: 6 });
    }
    if (p.baars_actual && i.baars_actual_allegado) {
      rows.push({ label: 'BAARS Actual — Inatención (≥3)', short: 'Act.\nInat.', pVal: p.baars_actual.inat.count3, iVal: i.baars_actual_allegado.inat.count3, max: 9, cutoff: 5 });
      rows.push({ label: 'BAARS Actual — H/I (≥3)', short: 'Act.\nH/I', pVal: p.baars_actual.hi.count3, iVal: i.baars_actual_allegado.hi.count3, max: 9, cutoff: 5 });
      rows.push({ label: 'BAARS Actual — SCT (≥3)', short: 'Act.\nSCT', pVal: p.baars_actual.sct.count3, iVal: i.baars_actual_allegado.sct.count3, max: 9, cutoff: 5 });
    }
    if (p.bdefs_lf && i.bdefs_lf_allegado) {
      rows.push({ label: 'BDEFS-LF — Puntaje Total', short: 'BDEFS\nTotal', pVal: p.bdefs_lf.total.sum, iVal: i.bdefs_lf_allegado.total.sum, max: 356, cutoff: 222 });
      p.bdefs_lf.dimensions.forEach((d, idx) => {
        rows.push({ label: 'BDEFS — ' + d.label, short: d.label.slice(0, 9), pVal: d.sum, iVal: i.bdefs_lf_allegado.dimensions[idx].sum, max: d.max, cutoff: Math.round(d.totalItems * 2.5) });
      });
    }
    if (p.bfis_lf && i.bfis_lf_allegado && p.bfis_lf.mean !== null && i.bfis_lf_allegado.mean !== null) {
      rows.push({ label: 'BFIS-LF — Deterioro promedio (0–9)', short: 'BFIS\nMedia', pVal: Number(p.bfis_lf.mean.toFixed(2)), iVal: Number(i.bfis_lf_allegado.mean.toFixed(2)), max: 9, cutoff: 5 });
    }
    return rows.map(r => {
      const diff = Number((r.pVal - r.iVal).toFixed(2));
      const rel = r.max ? Math.abs(diff) / r.max : 0;
      return { ...r, diff, discrepante: rel >= 0.18 };
    });
  }

  function buildLongitudinalSeries(submissions, cgiEntries, metricKey) {
    const pts = [];
    const sorted = (submissions || []).filter(s => s.fecha_envio && s.rol === 'Paciente')
      .sort((a, b) => String(a.fecha_envio).localeCompare(String(b.fecha_envio)));
    sorted.forEach(s => {
      const sc = scoreSubmission(s);
      let val = null;
      if (metricKey === 'baars_act_inat' && sc.baars_actual) val = sc.baars_actual.inat.count3;
      if (metricKey === 'baars_act_hi'   && sc.baars_actual) val = sc.baars_actual.hi.count3;
      if (metricKey === 'baars_act_sct'  && sc.baars_actual) val = sc.baars_actual.sct.count3;
      if (metricKey === 'bdefs_total'    && sc.bdefs_lf)     val = sc.bdefs_lf.total.sum;
      if (metricKey === 'bfis_mean'      && sc.bfis_lf && sc.bfis_lf.mean !== null) val = Number(sc.bfis_lf.mean.toFixed(2));
      if (metricKey === 'aci_core10'     && sc.aci_cds)      val = sc.aci_cds.core10.sum;
      if (metricKey === 'gad7'           && sc.gad7)         val = sc.gad7.sum;
      if (metricKey === 'isi'            && sc.isi)          val = sc.isi.sum;
      if (metricKey === 'phq9'           && sc.phq9)         val = sc.phq9.sum;
      if (val !== null) pts.push({ date: String(s.fecha_envio).slice(0, 10), value: val, label: formatDateAR(s.fecha_envio) });
    });
    if (metricKey === 'cgi_s') {
      (cgiEntries || []).filter(c => c.cgi_s).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))
        .forEach(c => pts.push({ date: String(c.fecha).slice(0, 10), value: Number(c.cgi_s), label: formatDateAR(c.fecha) }));
    }
    return pts;
  }

  return {
    CGI_S_LABELS, CGI_I_LABELS, formatNum, formatPct, formatDateAR, calcExactAge,
    formatAmbitos, parseFlexibleNumber, scoreScale, scoreSubmission, scoreDiva5,
    comparePatientVsInformant, buildLongitudinalSeries
  };
})();
