/**
 * Escalas Clínicas — Motor Psicométrico, Semáforo por Ítem y Contraste Multi-Allegado (v1.2.0)
 * Incluye: BAARS-IV, BDEFS-LF, BFIS-LF, ACI, ASRS v1.1, WURS-25,
 * GAD-7, PHQ-9, ISI, MDQ, HCL-32, BSDS, DIVA-5, C-SSRS, MADRS, YMRS y Bipolarity Index.
 */
window.AppScoring = (function () {
  'use strict';

  const CGI_S_LABELS = {
    1: '1 — Normal, no enfermo', 2: '2 — En el límite', 3: '3 — Levemente enfermo',
    4: '4 — Moderadamente enfermo', 5: '5 — Marcadamente enfermo', 6: '6 — Gravemente enfermo',
    7: '7 — Entre los más gravemente enfermos'
  };

  const CGI_I_LABELS = {
    1: '1 — Muchísimo mejor', 2: '2 — Mucho mejor', 3: '3 — Mínimamente mejor',
    4: '4 — Sin cambios', 5: '5 — Mínimamente peor', 6: '6 — Mucho peor', 7: '7 — Muchísimo peor'
  };

  function formatNum(val, decimals) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    return Number(val).toFixed(decimals !== undefined ? decimals : 2).replace('.', ',');
  }

  function formatPct(ratio) {
    if (ratio === null || ratio === undefined || Number.isNaN(Number(ratio))) return '—';
    return Math.round(Number(ratio) * 100) + '%';
  }

  function formatDateAR(iso) {
    if (!iso) return '—';
    const parts = String(iso).slice(0, 10).split('-');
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
    if (anioNac && Number(anioNac) > 1900) return ref.getFullYear() - Number(anioNac);
    return null;
  }

  function formatAmbitos(val) {
    if (Array.isArray(val)) return val.length ? val.join(', ') : 'Ninguno';
    return val ? String(val) : '';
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
    const out = [], total = end - start + 1;
    if (!scaleResp) return { vals: out, total, answered: 0, missing: total, missingPct: 1 };
    for (let i = start; i <= end; i++) {
      const v = parseFlexibleNumber(scaleResp['i' + i]);
      if (v !== null) out.push(v);
    }
    const answered = out.length, missing = total - answered;
    return { vals: out, total, answered, missing, missingPct: total ? missing / total : 0 };
  }

  function sum(arr) { return arr.reduce((a, b) => a + b, 0); }
  function avg(arr) { return arr.length ? sum(arr) / arr.length : null; }
  function countGe(arr, threshold) { return arr.filter(x => x >= threshold).length; }

  function calcSubscale(scaleResp, start, end, thresholdGe) {
    const g = getNums(scaleResp, start, end);
    const s = sum(g.vals), m = avg(g.vals);
    const prorated = (g.missing > 0 && g.missingPct <= 0.2 && m !== null) ? Math.round(m * g.total) : null;
    return {
      sum: s, mean: m, proratedSum: prorated,
      count3: thresholdGe !== undefined ? countGe(g.vals, thresholdGe) : undefined,
      answered: g.answered, total: g.total, missing: g.missing, missingPct: g.missingPct, caution: g.missingPct > 0.2
    };
  }

  function getItemSeverity(scaleId, itemId, val) {
    if (val === undefined || val === null || val === '' || String(val).toUpperCase() === 'NO') return '';
    const s = String(val).trim().toLowerCase(), n = parseFlexibleNumber(val);
    if (scaleId.indexOf('baars_') === 0 || scaleId.indexOf('bdefs_') === 0) {
      if (n >= 4) return 'alert';
      if (n === 3) return 'warn';
      return '';
    }
    if (scaleId.indexOf('bfis_') === 0) {
      if (n >= 7) return 'alert';
      if (n >= 5) return 'warn';
      return '';
    }
    if (scaleId === 'phq9') {
      if (itemId === 'i9' && n >= 1) return 'alert';
      if (n >= 3) return 'alert';
      if (n === 2) return 'warn';
      return '';
    }
    if (scaleId === 'gad7' || scaleId === 'aci_cds') {
      if (n >= 3) return 'alert';
      if (n === 2) return 'warn';
      return '';
    }
    if (scaleId === 'isi') {
      if (n >= 3) return 'alert';
      if (n === 2) return 'warn';
      return '';
    }
    if (scaleId === 'asrs_v11') {
      if (n >= 4) return 'alert';
      const idx = Number(String(itemId).replace('i', ''));
      if (idx >= 1 && idx <= 3 && n >= 2) return 'warn';
      if (n === 3) return 'warn';
      return '';
    }
    if (scaleId === 'wurs25') {
      if (n >= 4) return 'alert';
      if (n === 3) return 'warn';
      return '';
    }
    if (scaleId === 'mdq' || scaleId === 'hcl32') {
      if (s === 'problema serio') return 'alert';
      if (s === 'sí' || s === 'si' || s === 'problema moderado') return 'warn';
      return '';
    }
    if (scaleId === 'bsds') {
      if (n === 1 || s === 'sí' || s === 'si' || s === 'true') return itemId === 'i6' ? 'alert' : 'warn';
      return '';
    }
    return '';
  }

  function scoreBaarsInfancia(resp) {
    if (!resp) return null;
    const inat = calcSubscale(resp, 1, 9, 3), hi = calcSubscale(resp, 10, 18, 3), all = calcSubscale(resp, 1, 18, 3);
    const maxSym = Math.max(inat.count3, hi.count3);
    let level = 'esperable', levelLabel = 'Bajo umbral retrospectivo';
    if (maxSym >= 6) { level = 'significativo'; levelLabel = 'Cumple umbral infantil (≥6)'; }
    else if (maxSym >= 3) { level = 'subumbral'; levelLabel = 'Varios síntomas (<12 a · ≥3)'; }
    return { inat, hi, total: all, ambitos: formatAmbitos(resp.ambitos), ambitosRaw: resp.ambitos || [], missingTotal: all.missing, caution: all.caution, level, levelLabel, cutoffText: '≥3 inicio (<12 a) · ≥6 umbral infantil' };
  }

  function scoreBaarsActual(resp) {
    if (!resp) return null;
    const inat = calcSubscale(resp, 1, 9, 3), hi = calcSubscale(resp, 10, 18, 3), hip = calcSubscale(resp, 10, 14, 3), imp = calcSubscale(resp, 15, 18, 3), sct = calcSubscale(resp, 19, 27, 3);
    const tdahTotal = calcSubscale(resp, 1, 18, 3), totalAll = calcSubscale(resp, 1, 27, 3);
    const inatPos = inat.count3 >= 5, hiPos = hi.count3 >= 5, sctPos = sct.count3 >= 5;
    let level = 'esperable', levelLabel = 'Bajo umbral DSM-5-TR';
    if (inatPos && hiPos) { level = 'significativo'; levelLabel = 'Positivo combinado (≥5 en ambos)'; }
    else if (inatPos)     { level = 'significativo'; levelLabel = 'Positivo Inatención (≥5)'; }
    else if (hiPos)       { level = 'significativo'; levelLabel = 'Positivo H/I (≥5)'; }
    else if (inat.count3 >= 3 || hi.count3 >= 3 || sctPos) { level = 'subumbral'; levelLabel = 'Subumbral / valorar CDS'; }
    return {
      inat, hi, hip, imp, sct,
      tdahTotal: { sum: tdahTotal.sum, count3: tdahTotal.count3, max: 72, pct: tdahTotal.answered ? (tdahTotal.sum - tdahTotal.answered) / (tdahTotal.answered * 3) : 0, missing: tdahTotal.missing },
      sctPct: sct.answered ? (sct.sum - sct.answered) / (sct.answered * 3) : 0,
      edad_inicio: resp.edad_inicio || '', ambitos: formatAmbitos(resp.ambitos), ambitosRaw: resp.ambitos || [],
      missingTotal: totalAll.missing, caution: totalAll.caution, level, levelLabel, cutoffText: 'Corte adulto DSM-5-TR: ≥5/9 síntomas (ítems en 3 o 4)'
    };
  }

  function scoreAsrs(resp) {
    if (!resp) return null;
    let partAShaded = 0, partBShaded = 0;
    const shadedRules = { 1:2, 2:2, 3:2, 4:3, 5:3, 6:3, 7:3, 8:3, 9:2, 10:3, 11:3, 12:2, 13:3, 14:3, 15:3, 16:2, 17:3, 18:2 };
    for (let i = 1; i <= 18; i++) {
      const v = parseFlexibleNumber(resp['i' + i]);
      if (v !== null && v >= shadedRules[i]) { if (i <= 6) partAShaded++; else partBShaded++; }
    }
    const partA = calcSubscale(resp, 1, 6), partB = calcSubscale(resp, 7, 18), all = calcSubscale(resp, 1, 18);
    let level = 'esperable', levelLabel = 'Tamizaje negativo (<4 en Parte A)';
    if (partAShaded >= 4) { level = 'significativo'; levelLabel = `Tamizaje POSITIVO (Parte A: ${partAShaded}/6)`; }
    else if (partAShaded === 3 || all.sum >= 36) { level = 'subumbral'; levelLabel = 'Limítrofe / valorar clínica'; }
    return { partAShaded, partBShaded, totalShaded: partAShaded + partBShaded, partA, partB, total: all, max: 72, missingTotal: all.missing, caution: all.caution, level, levelLabel, cutoffText: 'Parte A (OMS): ≥4/6 en zona sombreada = tamizaje positivo' };
  }

  function scoreWurs25(resp) {
    if (!resp) return null;
    const g = calcSubscale(resp, 1, 25, 3), total = g.sum;
    let level = 'esperable', levelLabel = 'Bajo umbral (<36)';
    if (total >= 46)      { level = 'significativo'; levelLabel = 'Muy sugestivo (≥46 · alta especificidad)'; }
    else if (total >= 36) { level = 'subumbral';     levelLabel = 'Sugestivo (≥36 · alta sensibilidad)'; }
    return { sum: total, proratedSum: g.proratedSum, max: 100, answered: g.answered, missingTotal: g.missing, caution: g.caution, level, levelLabel, cutoffText: '≥36 alta sensibilidad · ≥46 alta especificidad' };
  }

  function scoreBdefs(resp) {
    if (!resp) return null;
    const dims = [
      { key: 'tiempo', label: 'Gestión del Tiempo', start: 1, end: 21 },
      { key: 'org', label: 'Organización y Prob.', start: 22, end: 45 },
      { key: 'autocontrol', label: 'Autocontrol', start: 46, end: 64 },
      { key: 'motivacion', label: 'Automotivación', start: 65, end: 76 },
      { key: 'emocional', label: 'Autorreg. Emocional', start: 77, end: 89 }
    ];
    const outDims = dims.map(d => {
      const sub = calcSubscale(resp, d.start, d.end, 3), maxVal = d.end - d.start + 1;
      const pct = sub.answered ? (sub.sum - sub.answered) / (sub.answered * 3) : 0;
      return { key: d.key, label: d.label, sum: sub.sum, mean: sub.mean, proratedSum: sub.proratedSum, count3: sub.count3, answered: sub.answered, totalItems: maxVal, missing: sub.missing, caution: sub.caution, max: maxVal * 4, pct: Math.max(0, Math.min(1, pct)) };
    });
    const all = calcSubscale(resp, 1, 89, 3), meanVal = all.mean || 0;
    let level = 'esperable', levelLabel = 'Rango bajo / esperable';
    if (meanVal >= 2.5)      { level = 'significativo'; levelLabel = 'Disfunción ejecutiva elevada'; }
    else if (meanVal >= 2.0) { level = 'subumbral';     levelLabel = 'Dificultad ejecutiva moderada'; }
    return { dimensions: outDims, total: { sum: all.sum, mean: all.mean, proratedSum: all.proratedSum, count3: all.count3, answered: all.answered, totalItems: 89, missing: all.missing, max: 356 }, missingTotal: all.missing, caution: all.caution, level, levelLabel, cutoffText: 'Ref. orientativa: media ≥2,0 moderada · ≥2,5 elevada' };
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
      const raw = resp['i' + i], isNo = raw !== undefined && raw !== null && String(raw).trim().toUpperCase() === 'NO';
      const num = isNo ? null : parseFlexibleNumber(raw);
      if (isNo) noCount++; else if (num !== null) validNums.push(num); else missingCount++;
      domains.push({ idx: i, name: domainNames[i - 1], raw, isNo, value: num });
    }
    const meanVal = avg(validNums), severeCount = validNums.filter(v => v >= 7).length, relCount = validNums.filter(v => v >= 5).length;
    let level = 'esperable', levelLabel = 'Deterioro bajo (<5)';
    if ((meanVal !== null && meanVal >= 7) || severeCount >= 2) { level = 'significativo'; levelLabel = 'Deterioro severo (≥7)'; }
    else if ((meanVal !== null && meanVal >= 5) || relCount >= 2) { level = 'significativo'; levelLabel = 'Deterioro significativo (≥5 en ≥2 áreas)'; }
    else if (relCount === 1 || (meanVal !== null && meanVal >= 3)) { level = 'subumbral'; levelLabel = 'Deterioro leve / focalizado'; }
    return { domains, validCount: validNums.length, noCount, missingTotal: missingCount, sum: sum(validNums), mean: meanVal, severeCount, relCount, level, levelLabel, cutoffText: 'Por área: ≥5 moderado · ≥7 severo (DSM-5: ≥2 áreas)' };
  }

  function scoreAci(resp) {
    if (!resp) return null;
    const all = calcSubscale(resp, 1, 16, 2), coreIdx = [3, 4, 5, 7, 8, 9, 10, 12, 13, 15], coreVals = [];
    coreIdx.forEach(i => { const v = parseFlexibleNumber(resp['i' + i]); if (v !== null) coreVals.push(v); });
    const coreSum = sum(coreVals), coreMean = avg(coreVals);
    let level = 'esperable', levelLabel = 'CDS bajo';
    if (coreMean !== null && coreMean >= 2.0)      { level = 'significativo'; levelLabel = 'CDS elevado (núcleo ≥20/30)'; }
    else if (coreMean !== null && coreMean >= 1.5) { level = 'subumbral';     levelLabel = 'CDS moderado / limítrofe (≥15/30)'; }
    return {
      total: { sum: all.sum, mean: all.mean, answered: all.answered, missing: all.missing, max: 48, pct: all.answered ? all.sum / (all.answered * 3) : 0 },
      core10: { sum: coreSum, mean: coreMean, answered: coreVals.length, missing: coreIdx.length - coreVals.length, max: 30, pct: coreVals.length ? coreSum / (coreVals.length * 3) : 0 },
      missingTotal: all.missing, caution: all.caution, level, levelLabel, cutoffText: 'Núcleo 10 ítems: ≥15/30 moderado · ≥20/30 elevado'
    };
  }

  function scorePhq9(resp) {
    if (!resp) return null;
    const g = calcSubscale(resp, 1, 9), total = g.sum, i9 = parseFlexibleNumber(resp.i9) || 0;
    let band = 'Mínima', level = 'esperable';
    if (total >= 20)      { band = 'Grave'; level = 'significativo'; }
    else if (total >= 15) { band = 'Moderadamente grave'; level = 'significativo'; }
    else if (total >= 10) { band = 'Moderada'; level = 'significativo'; }
    else if (total >= 5)  { band = 'Leve'; level = 'subumbral'; }
    if (i9 >= 1) level = 'alerta';
    return { sum: total, proratedSum: g.proratedSum, max: 27, answered: g.answered, missingTotal: g.missing, caution: g.caution, band, item9: i9, alertSafety: i9 >= 1, impacto: resp.impacto || '', level, levelLabel: i9 >= 1 ? `${band} · ALERTA Ítem 9` : band, cutoffText: '0–4 mín. · 5–9 leve · ≥10 corte clínico · Ítem 9 ≥1 alerta' };
  }

  function scoreGad7(resp) {
    if (!resp) return null;
    const g = calcSubscale(resp, 1, 7), total = g.sum;
    let band = 'Mínima', level = 'esperable';
    if (total >= 15)      { band = 'Severa'; level = 'significativo'; }
    else if (total >= 10) { band = 'Moderada'; level = 'significativo'; }
    else if (total >= 5)  { band = 'Leve'; level = 'subumbral'; }
    return { sum: total, proratedSum: g.proratedSum, max: 21, answered: g.answered, missingTotal: g.missing, caution: g.caution, band, level, levelLabel: band, cutoffText: '0–4 mín. · 5–9 leve · ≥10 corte tamizaje · ≥15 severa' };
  }

  function scoreIsi(resp) {
    if (!resp) return null;
    const g = calcSubscale(resp, 1, 7), total = g.sum;
    let band = 'Sin insomnio significativo', level = 'esperable';
    if (total >= 22)      { band = 'Insomnio clínico grave'; level = 'significativo'; }
    else if (total >= 15) { band = 'Insomnio clínico moderado'; level = 'significativo'; }
    else if (total >= 8)  { band = 'Insomnio subumbral'; level = 'subumbral'; }
    return { sum: total, proratedSum: g.proratedSum, max: 28, answered: g.answered, missingTotal: g.missing, caution: g.caution, band, level, levelLabel: band, cutoffText: '0–7 sin insomnio · 8–14 subumbral · ≥15 clínico · ≥22 grave' };
  }

  function scoreMdq(resp) {
    if (!resp) return null;
    let yesCount = 0, answered = 0; const yesItems = [];
    for (let i = 1; i <= 13; i++) {
      const v = String(resp['i' + i] || '').trim().toLowerCase();
      if (v) answered++;
      if (v === 'sí' || v === 'si' || v === '1' || v === 'true') { yesCount++; yesItems.push(i); }
    }
    const p2 = String(resp.p2 || '').trim(), p3 = String(resp.p3 || '').trim(), p4 = String(resp.p4 || '').trim(), p5 = String(resp.p5 || '').trim();
    const p2Yes = p2.toLowerCase() === 'sí' || p2.toLowerCase() === 'si', p3ModSev = p3 === 'Problema moderado' || p3 === 'Problema serio';
    const positiveFull = yesCount >= 7 && p2Yes && p3ModSev, positivePartial = !positiveFull && yesCount >= 7 && p2Yes;
    let resultado = 'Negativo', level = 'esperable';
    if (positiveFull) { resultado = 'POSITIVO'; level = 'significativo'; }
    else if (positivePartial) { resultado = 'Parcial (valorar TB-II)'; level = 'subumbral'; }
    const actPos = [1, 3, 4, 8, 9].filter(i => yesItems.indexOf(i) !== -1).length;
    const actNeg = [2, 6, 7, 12, 13].filter(i => yesItems.indexOf(i) !== -1).length;
    return { yesCount, answered, missingTotal: 13 - answered, p2, p3, p4, p5, positiveFull, positivePartial, resultado, level, levelLabel: resultado, actPos, actNeg, cutoffText: 'Positivo: ≥7 Sí + P2 (Sí) + P3 (Moderado/Serio)' };
  }

  function scoreHcl32(resp) {
    if (!resp) return null;
    const f1Idx = [2, 3, 4, 5, 6, 10, 11, 12, 13, 15, 16, 18, 19, 20, 22, 24, 28, 29], f2Idx = [7, 8, 9, 21, 25, 26, 27, 31];
    let yesCount = 0, answered = 0, f1 = 0, f2 = 0;
    for (let i = 1; i <= 32; i++) {
      const v = String(resp['i' + i] || '').trim().toLowerCase();
      if (v) answered++;
      if (v === 'sí' || v === 'si' || v === '1' || v === 'true') {
        yesCount++; if (f1Idx.indexOf(i) !== -1) f1++; if (f2Idx.indexOf(i) !== -1) f2++;
      }
    }
    let level = 'esperable', levelLabel = 'Negativo (<14)';
    if (yesCount >= 14)      { level = 'significativo'; levelLabel = 'POSITIVO hipomanía (≥14)'; }
    else if (yesCount >= 11) { level = 'subumbral';     levelLabel = 'Limítrofe (11–13)'; }
    return { yesCount, max: 32, answered, missingTotal: 32 - answered, f1Activo: f1, f1Max: f1Idx.length, f2Irritable: f2, f2Max: f2Idx.length, duracion: resp.duracion || '', impacto_global: resp.impacto_global || '', reaccion_otros: resp.reaccion_otros || '', level, levelLabel, cutoffText: 'Corte estándar: ≥14/32 Sí (F1 Activo/Eufórico vs. F2 Irritable/Riesgo)' };
  }

  function scoreBsds(resp) {
    if (!resp) return null;
    let checked = 0;
    for (let i = 1; i <= 19; i++) {
      const v = resp['i' + i], s = String(v || '').trim().toLowerCase();
      if (v === 1 || v === true || s === '1' || s === 'sí' || s === 'si' || s === 'true') checked++;
    }
    const adjStr = String(resp.ajuste_global || '');
    let adjPts = 0;
    if (adjStr.indexOf('+6') !== -1 || adjStr.toLowerCase().indexOf('muy bien') !== -1) adjPts = 6;
    else if (adjStr.indexOf('+4') !== -1 || adjStr.toLowerCase().indexOf('bastante') !== -1) adjPts = 4;
    else if (adjStr.indexOf('+2') !== -1 || adjStr.toLowerCase().indexOf('cierta') !== -1) adjPts = 2;
    const total = checked + adjPts;
    let level = 'esperable', levelLabel = 'Muy poco probable (0–6)';
    if (total >= 20)      { level = 'significativo'; levelLabel = 'Alta probabilidad de espectro bipolar (≥20)'; }
    else if (total >= 13) { level = 'significativo'; levelLabel = 'Probabilidad moderada / Corte positivo (13–19)'; }
    else if (total >= 7)  { level = 'subumbral';     levelLabel = 'Baja probabilidad (7–12)'; }
    return { checked, adjPts, sum: total, max: 25, ajuste_global: adjStr, item6Flag: !!(resp.i6 === 1 || resp.i6 === true || String(resp.i6) === '1'), missingTotal: adjStr ? 0 : 1, level, levelLabel, cutoffText: '0–6 improbable · 7–12 baja · ≥13 positivo (13–19 mod. · ≥20 alta)' };
  }

  function scoreDiva5(datos, def) {
    const d = datos || {}, crit = d.criterios || {};
    const aIds = ['A1','A2','A3','A4','A5','A6','A7','A8','A9'], hiIds = ['HI1','HI2','HI3','HI4','HI5','HI6','HI7','HI8','HI9'];
    let adulto_a = 0, infancia_a = 0, adulto_hi = 0, infancia_hi = 0;
    aIds.forEach(id => { if (crit[id] && crit[id].adulto_presente === 'Sí') adulto_a++; if (crit[id] && crit[id].infancia_presente === 'Sí') infancia_a++; });
    hiIds.forEach(id => { if (crit[id] && crit[id].adulto_presente === 'Sí') adulto_hi++; if (crit[id] && crit[id].infancia_presente === 'Sí') infancia_hi++; });
    const critA_infancia = (infancia_a >= 3 || infancia_hi >= 3), critA_adulto_a = adulto_a >= 5, critA_adulto_hi = adulto_hi >= 5;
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
    return { adulto_a, adulto_hi, infancia_a, infancia_hi, critA_infancia, critA_adulto_a, critA_adulto_hi, sugerido_code: sugeridoCode, diagnostico_code: chosenCode, diagnostico_label: chosenObj.label, remision_parcial: !!d.remision_parcial, gravedad: d.gravedad || '', level: chosenCode === 'NO' ? 'esperable' : 'significativo', label: chosenObj.label };
  }

  function scoreCssrs(datos) {
    const d = datos || {}, yes = k => String(d[k] || '').toLowerCase() === 'sí' || String(d[k] || '').toLowerCase() === 'si';
    const q1 = yes('q1'), q2 = yes('q2'), q3 = yes('q3'), q4 = yes('q4'), q5 = yes('q5'), q6v = yes('q6_vida'), q6_3m = yes('q6_3m');
    let riesgo = 'Sin riesgo detectado', level = 'esperable', label = 'Negativo en tamizaje C-SSRS';
    if (q4 || q5 || q6_3m) { riesgo = 'Alto'; level = 'alerta'; label = 'RIESGO ALTO (intención, plan o conducta reciente ≤3 m)'; }
    else if (q3 || q6v)    { riesgo = 'Moderado'; level = 'alerta'; label = 'RIESGO MODERADO (método sin intención o conducta previa >3 m)'; }
    else if (q1 || q2)     { riesgo = 'Bajo'; level = 'subumbral'; label = 'Riesgo bajo (ideación pasiva o inespecífica)'; }
    return { q1, q2, q3, q4, q5, q6v, q6_3m, riesgo, level, label, alertSafety: (riesgo === 'Moderado' || riesgo === 'Alto') };
  }

  function scoreMadrs(datos) {
    const items = (datos && datos.items) || {}; let total = 0, answered = 0;
    for (let i = 1; i <= 10; i++) { const v = parseFlexibleNumber(items['i' + i]); if (v !== null) { total += v; answered++; } }
    const i10 = parseFlexibleNumber(items.i10) || 0;
    let band = 'Normal / Remisión', level = 'esperable';
    if (total >= 35) { band = 'Depresión grave'; level = 'significativo'; }
    else if (total >= 20) { band = 'Depresión moderada'; level = 'significativo'; }
    else if (total >= 7)  { band = 'Depresión leve'; level = 'subumbral'; }
    if (i10 >= 2) level = 'alerta';
    return { total, max: 60, answered, item10: i10, alertSafety: i10 >= 2, band, level, label: i10 >= 2 ? `${band} · ALERTA Ítem 10 (${i10}/6)` : band };
  }

  function scoreYmrs(datos) {
    const items = (datos && datos.items) || {}; let total = 0, answered = 0;
    for (let i = 1; i <= 11; i++) { const v = parseFlexibleNumber(items['i' + i]); if (v !== null) { total += v; answered++; } }
    let band = 'Sin manía / Remisión', level = 'esperable';
    if (total >= 38) { band = 'Manía grave'; level = 'significativo'; }
    else if (total >= 26) { band = 'Manía moderada'; level = 'significativo'; }
    else if (total >= 20) { band = 'Manía leve'; level = 'significativo'; }
    else if (total >= 13) { band = 'Síntomas mínimos / hipomanía leve'; level = 'subumbral'; }
    return { total, max: 60, answered, band, level, label: band };
  }

  function scoreBipolarityIndex(datos) {
    const d = datos || {}, keys = ['episodio', 'inicio', 'curso', 'respuesta', 'familia']; let total = 0, answered = 0; const doms = {};
    keys.forEach(k => { const v = parseFlexibleNumber(d[k]); doms[k] = v; if (v !== null) { total += v; answered++; } });
    let level = 'esperable', label = 'Baja probabilidad (<30)';
    if (total >= 50) { level = 'significativo'; label = 'Alta probabilidad de espectro bipolar (≥50)'; }
    else if (total >= 30) { level = 'subumbral'; label = 'Probabilidad intermedia (30–49)'; }
    return { total, max: 100, answered, domains: doms, level, label };
  }

  function scoreInterview(instId, datos, def) {
    if (instId === 'diva5') return scoreDiva5(datos, def);
    if (instId === 'cssrs') return scoreCssrs(datos);
    if (instId === 'madrs') return scoreMadrs(datos);
    if (instId === 'ymrs')  return scoreYmrs(datos);
    if (instId === 'bipolarity_index') return scoreBipolarityIndex(datos);
    return { level: 'esperable', label: 'Registrada' };
  }

  function scoreScale(scaleId, scaleResp) {
    if (!scaleResp) return null;
    if (scaleId === 'baars_infancia' || scaleId === 'baars_infancia_allegado') return scoreBaarsInfancia(scaleResp);
    if (scaleId === 'baars_actual' || scaleId === 'baars_actual_allegado') return scoreBaarsActual(scaleResp);
    if (scaleId === 'asrs_v11') return scoreAsrs(scaleResp);
    if (scaleId === 'wurs25')   return scoreWurs25(scaleResp);
    if (scaleId === 'bdefs_lf' || scaleId === 'bdefs_lf_allegado') return scoreBdefs(scaleResp);
    if (scaleId === 'bfis_lf' || scaleId === 'bfis_lf_allegado') return scoreBfis(scaleResp);
    if (scaleId === 'aci_cds')  return scoreAci(scaleResp);
    if (scaleId === 'phq9')     return scorePhq9(scaleResp);
    if (scaleId === 'gad7')     return scoreGad7(scaleResp);
    if (scaleId === 'isi')      return scoreIsi(scaleResp);
    if (scaleId === 'mdq')      return scoreMdq(scaleResp);
    if (scaleId === 'hcl32')    return scoreHcl32(scaleResp);
    if (scaleId === 'bsds')     return scoreBsds(scaleResp);
    return null;
  }

  function scoreSubmission(submission) {
    const resp = (submission && submission.respuestas) || {}, out = {};
    Object.keys(resp).forEach(sid => { const sc = scoreScale(sid, resp[sid]); if (sc) out[sid] = sc; });
    return out;
  }

  function buildMultiInformantComparison(pacSub, infSubs) {
    const p = pacSub ? scoreSubmission(pacSub) : {};
    const infScored = (infSubs || []).map((sub, idx) => ({
      sub, label: (sub.vinculo && String(sub.vinculo).trim()) || `Allegado ${idx + 1}`, sc: scoreSubmission(sub)
    }));
    const rows = [];
    const pushRow = (label, max, pVal, getter, unit) => {
      const infVals = infScored.map(x => getter(x.sc));
      if ((pVal === null || pVal === undefined) && !infVals.some(v => v !== null && v !== undefined)) return;
      rows.push({ label, max, unit: unit || '', values: [pVal, ...infVals] });
    };
    pushRow('BAARS Infancia — Inatención', 9, p.baars_infancia ? p.baars_infancia.inat.count3 : null, s => s.baars_infancia_allegado ? s.baars_infancia_allegado.inat.count3 : null, '/9');
    pushRow('BAARS Infancia — Hiperact./Imp.', 9, p.baars_infancia ? p.baars_infancia.hi.count3 : null, s => s.baars_infancia_allegado ? s.baars_infancia_allegado.hi.count3 : null, '/9');
    pushRow('BAARS Actual — Inatención', 9, p.baars_actual ? p.baars_actual.inat.count3 : null, s => s.baars_actual_allegado ? s.baars_actual_allegado.inat.count3 : null, '/9');
    pushRow('BAARS Actual — Hiperact./Imp.', 9, p.baars_actual ? p.baars_actual.hi.count3 : null, s => s.baars_actual_allegado ? s.baars_actual_allegado.hi.count3 : null, '/9');
    pushRow('BAARS Actual — SCT / CDS', 9, p.baars_actual ? p.baars_actual.sct.count3 : null, s => s.baars_actual_allegado ? s.baars_actual_allegado.sct.count3 : null, '/9');
    pushRow('BDEFS-LF — Media ejecutiva', 4, p.bdefs_lf && p.bdefs_lf.total.mean !== null ? Number(p.bdefs_lf.total.mean.toFixed(2)) : null, s => s.bdefs_lf_allegado && s.bdefs_lf_allegado.total.mean !== null ? Number(s.bdefs_lf_allegado.total.mean.toFixed(2)) : null, '/4');
    pushRow('BFIS-LF — Deterioro medio', 9, p.bfis_lf && p.bfis_lf.mean !== null ? Number(p.bfis_lf.mean.toFixed(2)) : null, s => s.bfis_lf_allegado && s.bfis_lf_allegado.mean !== null ? Number(s.bfis_lf_allegado.mean.toFixed(2)) : null, '/9');
    return { participants: ['Paciente', ...infScored.map(x => x.label)], rows };
  }

  function buildLongitudinalSeries(submissions, cgiEntries, interviews, metricKey) {
    const pts = [];
    (submissions || []).filter(s => s.fecha_envio && s.rol === 'Paciente').sort((a, b) => String(a.fecha_envio).localeCompare(String(b.fecha_envio))).forEach(s => {
      const sc = scoreSubmission(s); let val = null;
      if (metricKey === 'baars_act_inat' && sc.baars_actual) val = sc.baars_actual.inat.count3;
      if (metricKey === 'baars_act_hi'   && sc.baars_actual) val = sc.baars_actual.hi.count3;
      if (metricKey === 'baars_act_sct'  && sc.baars_actual) val = sc.baars_actual.sct.count3;
      if (metricKey === 'asrs_parta'     && sc.asrs_v11)     val = sc.asrs_v11.partAShaded;
      if (metricKey === 'bdefs_total'    && sc.bdefs_lf)     val = sc.bdefs_lf.total.sum;
      if (metricKey === 'bfis_mean'      && sc.bfis_lf && sc.bfis_lf.mean !== null) val = Number(sc.bfis_lf.mean.toFixed(2));
      if (metricKey === 'aci_core10'     && sc.aci_cds)      val = sc.aci_cds.core10.sum;
      if (metricKey === 'gad7'           && sc.gad7)         val = sc.gad7.sum;
      if (metricKey === 'isi'            && sc.isi)          val = sc.isi.sum;
      if (metricKey === 'phq9'           && sc.phq9)         val = sc.phq9.sum;
      if (val !== null) pts.push({ date: String(s.fecha_envio).slice(0, 10), value: val, label: formatDateAR(s.fecha_envio) });
    });
    if (metricKey === 'madrs' || metricKey === 'ymrs') {
      (interviews || []).filter(e => e.instrumento_id === metricKey).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))).forEach(e => {
        pts.push({ date: String(e.fecha).slice(0, 10), value: scoreInterview(metricKey, e.datos).total, label: formatDateAR(e.fecha) });
      });
    }
    if (metricKey === 'cgi_s') {
      (cgiEntries || []).filter(c => c.cgi_s).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))).forEach(c => {
        pts.push({ date: String(c.fecha).slice(0, 10), value: Number(c.cgi_s), label: formatDateAR(c.fecha) });
      });
    }
    return pts;
  }

  return {
    CGI_S_LABELS, CGI_I_LABELS, formatNum, formatPct, formatDateAR, calcExactAge,
    formatAmbitos, parseFlexibleNumber, getItemSeverity,
    scoreScale, scoreSubmission, scoreDiva5, scoreCssrs, scoreMadrs, scoreYmrs, scoreBipolarityIndex, scoreInterview,
    buildMultiInformantComparison, buildLongitudinalSeries
  };
})();
