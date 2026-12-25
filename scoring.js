/**
 * Escalas Clínicas — Motor Psicométrico, Semáforo por Ítem y Contraste Multi-Allegado (v1.8.0)
 * Terminología psiquiátrica estándar (DSM-5-TR / OMS).
 * Incluye 37 escalas autoadministradas + 7 entrevistas heteroadministradas en consulta.
 * Helpers v1.5.0: concordancia de pronombres, orden jerárquico de allegados y ventana temporal.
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

  const AQ50_AGREE = [2,4,5,6,7,9,12,13,16,18,19,20,21,22,23,26,33,35,39,41,42,43,45,46];
  const RAADSR_REV = [1,6,11,18,23,26,33,37,43,47,48,53,58,62,68,72,77];
  const CATQ_REV   = [3,12,19,22,24];
  const DERS_REV   = [1,4,6];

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
    const g = getNums(scaleResp, start, end), s = sum(g.vals), m = avg(g.vals);
    const prorated = (g.missing > 0 && g.missingPct <= 0.2 && m !== null) ? Math.round(m * g.total) : null;
    return { sum: s, mean: m, proratedSum: prorated, count3: thresholdGe !== undefined ? countGe(g.vals, thresholdGe) : undefined, answered: g.answered, total: g.total, missing: g.missing, missingPct: g.missingPct, caution: g.missingPct > 0.2 };
  }

  function getItemSeverity(scaleId, itemId, val) {
    if (val === undefined || val === null || val === '' || String(val).toUpperCase() === 'NO') return '';
    const s = String(val).trim().toLowerCase(), n = parseFlexibleNumber(val), idx = Number(String(itemId).replace('i', ''));
    if (scaleId.indexOf('baars_') === 0 || scaleId.indexOf('bdefs_') === 0) { if (n >= 4) return 'alert'; if (n === 3) return 'warn'; return ''; }
    if (scaleId.indexOf('bfis_') === 0) { if (n >= 7) return 'alert'; if (n >= 5) return 'warn'; return ''; }
    if (scaleId === 'phq9') { if (itemId === 'i9' && n >= 1) return 'alert'; if (n >= 3) return 'alert'; if (n === 2) return 'warn'; return ''; }
    if (scaleId === 'gad7' || scaleId === 'aci_cds') { if (n >= 3) return 'alert'; if (n === 2) return 'warn'; return ''; }
    if (scaleId === 'isi' || scaleId === 'pcl5' || scaleId === 'audit') { if (n >= 3) return 'alert'; if (n === 2) return 'warn'; return ''; }
    if (scaleId === 'asrs_v11') { if (n >= 4) return 'alert'; if (idx >= 1 && idx <= 3 && n >= 2) return 'warn'; if (n === 3) return 'warn'; return ''; }
    if (scaleId === 'wurs25') { if (n >= 4) return 'alert'; if (n === 3) return 'warn'; return ''; }
    if (scaleId === 'mdq' || scaleId === 'hcl32') { if (s === 'problema serio') return 'alert'; if (s === 'sí' || s === 'si' || s === 'problema moderado') return 'warn'; return ''; }
    if (scaleId === 'bsds') { if (n === 1 || s === 'sí' || s === 'si' || s === 'true') return itemId === 'i6' ? 'alert' : 'warn'; return ''; }
    if (scaleId === 'msi_bpd') { if (s === 'sí' || s === 'si') return itemId === 'i2' ? 'alert' : 'warn'; return ''; }
    if (scaleId === 'raads14') { if (n === null) return ''; const eff = idx === 6 ? (3 - n) : n; if (eff >= 3) return 'alert'; if (eff === 2) return 'warn'; return ''; }
    if (scaleId === 'raads_r') { if (n === null) return ''; const eff = RAADSR_REV.indexOf(idx) !== -1 ? (3 - n) : n; if (eff >= 3) return 'alert'; if (eff === 2) return 'warn'; return ''; }
    if (scaleId === 'aq50') { if (n === null) return ''; const isAgree = AQ50_AGREE.indexOf(idx) !== -1; const hit = isAgree ? (n <= 2) : (n >= 3); const strong = isAgree ? (n === 1) : (n === 4); if (strong) return 'alert'; if (hit) return 'warn'; return ''; }
    if (scaleId === 'cat_q') { if (n === null) return ''; const eff = CATQ_REV.indexOf(idx) !== -1 ? (8 - n) : n; if (eff >= 6) return 'alert'; if (eff === 5) return 'warn'; return ''; }
    if (scaleId === 'gsq' || scaleId === 'ocir' || scaleId === 'spin' || scaleId === 'pdss_sr' || scaleId === 'itq') { if (n >= 3) return 'alert'; if (n === 2) return 'warn'; return ''; }
    if (scaleId === 'ders_sf') { if (n === null) return ''; const eff = DERS_REV.indexOf(idx) !== -1 ? (6 - n) : n; if (eff >= 4) return 'alert'; if (eff === 3) return 'warn'; return ''; }
    if (scaleId === 'dast10') { const yes = (s === 'sí' || s === 'si'); const no = (s === 'no'); const risk = (idx === 3) ? no : yes; if (risk) return idx >= 8 ? 'alert' : 'warn'; return ''; }
    if (scaleId === 'ess' || scaleId === 'bes') { if (n >= 3) return 'alert'; if (n === 2) return 'warn'; return ''; }
    if (scaleId === 'salsex') { if (idx >= 3 && n >= 3) return 'alert'; if (idx >= 3 && n === 2) return 'warn'; return ''; }
    if (scaleId === 'fibser') { if (n >= 4) return 'alert'; if (n >= 3) return 'warn'; return ''; }
    if (scaleId === 'who5') { if (n !== null && n <= 1) return 'alert'; if (n === 2) return 'warn'; return ''; }
    return '';
  }

  // --- TDAH y CDS ---
  function scoreBaarsInfancia(resp) {
    if (!resp) return null;
    const inat = calcSubscale(resp, 1, 9, 3), hi = calcSubscale(resp, 10, 18, 3), all = calcSubscale(resp, 1, 18, 3);
    const maxSym = Math.max(inat.count3, hi.count3);
    let level = 'esperable', levelLabel = 'Negativo (<3)';
    if (maxSym >= 6) { level = 'significativo'; levelLabel = 'Positivo — Umbral infantil completo (≥6)'; }
    else if (maxSym >= 3) { level = 'subumbral'; levelLabel = 'Criterio B positivo (≥3 síntomas <12 años)'; }
    return { inat, hi, total: all, ambitos: formatAmbitos(resp.ambitos), ambitosRaw: resp.ambitos || [], missingTotal: all.missing, caution: all.caution, level, levelLabel, cutoffText: 'Criterio B: ≥3 síntomas (<12 a) · Umbral infantil completo: ≥6/9' };
  }

  function scoreBaarsActual(resp) {
    if (!resp) return null;
    const inat = calcSubscale(resp, 1, 9, 3), hi = calcSubscale(resp, 10, 18, 3), hip = calcSubscale(resp, 10, 14, 3), imp = calcSubscale(resp, 15, 18, 3), sct = calcSubscale(resp, 19, 27, 3);
    const tdahTotal = calcSubscale(resp, 1, 18, 3), totalAll = calcSubscale(resp, 1, 27, 3);
    const inatPos = inat.count3 >= 5, hiPos = hi.count3 >= 5, sctPos = sct.count3 >= 5;
    let level = 'esperable', levelLabel = 'Negativo (<5/9)';
    if (inatPos && hiPos) { level = 'significativo'; levelLabel = 'Positivo — Presentación combinada (≥5/9)'; }
    else if (inatPos)     { level = 'significativo'; levelLabel = 'Positivo — Presentación inatenta (≥5/9)'; }
    else if (hiPos)       { level = 'significativo'; levelLabel = 'Positivo — Presentación hiperactivo-impulsiva (≥5/9)'; }
    else if (inat.count3 >= 3 || hi.count3 >= 3 || sctPos) { level = 'subumbral'; levelLabel = 'Subsindrómico / Evaluar CDS'; }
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
    let level = 'esperable', levelLabel = 'Tamizaje negativo (<4/6)';
    if (partAShaded >= 4) { level = 'significativo'; levelLabel = `Tamizaje positivo (Parte A: ${partAShaded}/6)`; }
    else if (partAShaded === 3 || all.sum >= 36) { level = 'subumbral'; levelLabel = 'Subsindrómico'; }
    return { partAShaded, partBShaded, totalShaded: partAShaded + partBShaded, partA, partB, total: all, max: 72, missingTotal: all.missing, caution: all.caution, level, levelLabel, cutoffText: 'Parte A (OMS): ≥4/6 ítems sobre umbral clínico = tamizaje positivo' };
  }

  function scoreWurs25(resp) {
    if (!resp) return null;
    const g = calcSubscale(resp, 1, 25, 3), total = g.sum;
    let level = 'esperable', levelLabel = 'Negativo (<36)';
    if (total >= 46)      { level = 'significativo'; levelLabel = 'Positivo — Alta especificidad (≥46)'; }
    else if (total >= 36) { level = 'subumbral';     levelLabel = 'Positivo — Alta sensibilidad (≥36)'; }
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
    let level = 'esperable', levelLabel = 'Sin déficit ejecutivo significativo';
    if (meanVal >= 2.5)      { level = 'significativo'; levelLabel = 'Déficit ejecutivo marcado'; }
    else if (meanVal >= 2.0) { level = 'subumbral';     levelLabel = 'Déficit ejecutivo moderado'; }
    return { dimensions: outDims, total: { sum: all.sum, mean: all.mean, proratedSum: all.proratedSum, count3: all.count3, answered: all.answered, totalItems: 89, missing: all.missing, max: 356 }, missingTotal: all.missing, caution: all.caution, level, levelLabel, cutoffText: 'Ref. orientativa: media ≥2,0 moderado · ≥2,5 marcado' };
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
    let level = 'esperable', levelLabel = 'Sin deterioro funcional significativo';
    if ((meanVal !== null && meanVal >= 7) || severeCount >= 2) { level = 'significativo'; levelLabel = 'Deterioro funcional grave (≥7)'; }
    else if ((meanVal !== null && meanVal >= 5) || relCount >= 2) { level = 'significativo'; levelLabel = 'Deterioro funcional moderado (≥5 en ≥2 áreas)'; }
    else if (relCount === 1 || (meanVal !== null && meanVal >= 3)) { level = 'subumbral'; levelLabel = 'Deterioro funcional leve / focalizado'; }
    return { domains, validCount: validNums.length, noCount, missingTotal: missingCount, sum: sum(validNums), mean: meanVal, severeCount, relCount, level, levelLabel, cutoffText: 'Por área: ≥5 moderado · ≥7 grave (DSM-5-TR: ≥2 áreas)' };
  }

  function scoreAci(resp) {
    if (!resp) return null;
    const all = calcSubscale(resp, 1, 16, 2), coreIdx = [3, 4, 5, 7, 8, 9, 10, 12, 13, 15], coreVals = [];
    coreIdx.forEach(i => { const v = parseFlexibleNumber(resp['i' + i]); if (v !== null) coreVals.push(v); });
    const coreSum = sum(coreVals), coreMean = avg(coreVals);
    let level = 'esperable', levelLabel = 'Sin síntomas significativos de CDS';
    if (coreMean !== null && coreMean >= 2.0)      { level = 'significativo'; levelLabel = 'CDS marcado (núcleo ≥20/30)'; }
    else if (coreMean !== null && coreMean >= 1.5) { level = 'subumbral';     levelLabel = 'CDS moderado (núcleo ≥15/30)'; }
    return {
      total: { sum: all.sum, mean: all.mean, answered: all.answered, missing: all.missing, max: 48, pct: all.answered ? all.sum / (all.answered * 3) : 0 },
      core10: { sum: coreSum, mean: coreMean, answered: coreVals.length, missing: coreIdx.length - coreVals.length, max: 30, pct: coreVals.length ? coreSum / (coreVals.length * 3) : 0 },
      missingTotal: all.missing, caution: all.caution, level, levelLabel, cutoffText: 'Núcleo 10 ítems: ≥15/30 moderado · ≥20/30 marcado'
    };
  }

  // --- Ánimo, Ansiedad, Sueño y Bipolar ---
  function scorePhq9(resp) {
    if (!resp) return null;
    const g = calcSubscale(resp, 1, 9), total = g.sum, i9 = parseFlexibleNumber(resp.i9) || 0;
    let band = 'Mínima', level = 'esperable';
    if (total >= 20)      { band = 'Grave'; level = 'significativo'; }
    else if (total >= 15) { band = 'Moderadamente grave'; level = 'significativo'; }
    else if (total >= 10) { band = 'Moderada'; level = 'significativo'; }
    else if (total >= 5)  { band = 'Leve'; level = 'subumbral'; }
    if (i9 >= 1) level = 'alerta';
    return { sum: total, proratedSum: g.proratedSum, max: 27, answered: g.answered, missingTotal: g.missing, caution: g.caution, band, item9: i9, alertSafety: i9 >= 1, impacto: resp.impacto || '', level, levelLabel: i9 >= 1 ? `${band} · Riesgo suicida (Ítem 9)` : band, cutoffText: '0–4 mín. · 5–9 leve · ≥10 corte clínico · Ítem 9 ≥1 riesgo suicida' };
  }

  function scoreGad7(resp) {
    if (!resp) return null;
    const g = calcSubscale(resp, 1, 7), total = g.sum;
    let band = 'Mínima', level = 'esperable';
    if (total >= 15)      { band = 'Grave'; level = 'significativo'; }
    else if (total >= 10) { band = 'Moderada'; level = 'significativo'; }
    else if (total >= 5)  { band = 'Leve'; level = 'subumbral'; }
    return { sum: total, proratedSum: g.proratedSum, max: 21, answered: g.answered, missingTotal: g.missing, caution: g.caution, band, level, levelLabel: band, cutoffText: '0–4 mín. · 5–9 leve · ≥10 corte tamizaje · ≥15 grave' };
  }

  function scoreIsi(resp) {
    if (!resp) return null;
    const g = calcSubscale(resp, 1, 7), total = g.sum;
    let band = 'Sin insomnio clínico (0–7)', level = 'esperable';
    if (total >= 22)      { band = 'Insomnio clínico grave (22–28)'; level = 'significativo'; }
    else if (total >= 15) { band = 'Insomnio clínico moderado (15–21)'; level = 'significativo'; }
    else if (total >= 8)  { band = 'Insomnio subsindrómico (8–14)'; level = 'subumbral'; }
    return { sum: total, proratedSum: g.proratedSum, max: 28, answered: g.answered, missingTotal: g.missing, caution: g.caution, band, level, levelLabel: band, cutoffText: '0–7 sin insomnio · 8–14 subsindrómico · 15–21 moderado · ≥22 grave' };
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
    if (positiveFull) { resultado = 'Positivo'; level = 'significativo'; }
    else if (positivePartial) { resultado = 'Positivo parcial (evaluar TB-II)'; level = 'subumbral'; }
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
      if (v === 'sí' || v === 'si' || v === '1' || v === 'true') { yesCount++; if (f1Idx.indexOf(i) !== -1) f1++; if (f2Idx.indexOf(i) !== -1) f2++; }
    }
    let level = 'esperable', levelLabel = 'Negativo (<14)';
    if (yesCount >= 14)      { level = 'significativo'; levelLabel = 'Positivo para hipomanía (≥14)'; }
    else if (yesCount >= 11) { level = 'subumbral';     levelLabel = 'Subsindrómico (11–13)'; }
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
    return { checked, adjPts, sum: total, max: 25, ajuste_global: adjStr, item6Flag: !!(resp.i6 === 1 || resp.i6 === true || String(resp.i6) === '1'), missingTotal: adjStr ? 0 : 1, level, levelLabel, cutoffText: '0–6 improbable · 7–12 baja · 13–19 moderada (≥13 positivo) · ≥20 alta' };
  }

  // --- NUEVO v1.3: Espectro autista (TEA / CEA) ---
  function scoreRaads14(resp) {
    if (!resp) return null;
    const subDefs = [
      { key: 'ment', label: 'Mentalización', items: [1,4,9,11,12,13,14], max: 21 },
      { key: 'soc',  label: 'Ansiedad social', items: [3,5,6,8], max: 12 },
      { key: 'sens', label: 'Reactividad sensorial', items: [2,7,10], max: 9 }
    ];
    let total = 0, answered = 0;
    const subs = subDefs.map(sd => {
      let s = 0, a = 0;
      sd.items.forEach(idx => {
        const v = parseFlexibleNumber(resp['i' + idx]);
        if (v !== null) { const pts = idx === 6 ? (3 - v) : v; s += pts; a++; total += pts; answered++; }
      });
      return { ...sd, sum: s, answered: a };
    });
    let level = 'esperable', levelLabel = 'Negativo (<14)';
    if (total >= 14) { level = 'significativo'; levelLabel = 'Tamizaje positivo para TEA (≥14)'; }
    else if (total >= 10) { level = 'subumbral'; levelLabel = 'Subsindrómico (10–13)'; }
    return { sum: total, max: 42, answered, missingTotal: 14 - answered, subscales: subs, level, levelLabel, cutoffText: 'Corte de tamizaje: ≥14/42 (alta sensibilidad)' };
  }

  function scoreAq50(resp) {
    if (!resp) return null;
    const subDefs = [
      { key: 'soc', label: 'Habilidades sociales', items: [1,11,13,15,22,36,44,45,47,48], max: 10 },
      { key: 'swi', label: 'Cambio atencional',    items: [2,4,10,16,25,32,34,37,43,46], max: 10 },
      { key: 'det', label: 'Atención al detalle',  items: [5,6,9,12,19,23,28,29,30,49], max: 10 },
      { key: 'com', label: 'Comunicación',         items: [7,17,18,26,27,31,33,35,38,39], max: 10 },
      { key: 'ima', label: 'Imaginación',          items: [3,8,14,20,21,24,40,41,42,50], max: 10 }
    ];
    let total = 0, answered = 0;
    const subs = subDefs.map(sd => {
      let s = 0, a = 0;
      sd.items.forEach(idx => {
        const v = parseFlexibleNumber(resp['i' + idx]);
        if (v !== null) {
          const isAgree = AQ50_AGREE.indexOf(idx) !== -1;
          const pt = (isAgree ? (v <= 2) : (v >= 3)) ? 1 : 0;
          s += pt; a++; total += pt; answered++;
        }
      });
      return { ...sd, sum: s, answered: a };
    });
    let level = 'esperable', levelLabel = 'Negativo (<26)';
    if (total >= 32) { level = 'significativo'; levelLabel = 'Positivo — Umbral clínico elevado (≥32)'; }
    else if (total >= 26) { level = 'significativo'; levelLabel = 'Tamizaje clínico positivo (≥26)'; }
    else if (total >= 20) { level = 'subumbral'; levelLabel = 'Rasgos subsindrómicos (20–25)'; }
    return { sum: total, max: 50, answered, missingTotal: 50 - answered, subscales: subs, level, levelLabel, cutoffText: '≥26 corte de tamizaje clínico · ≥32 umbral clásico Baron-Cohen' };
  }

  function scoreRaadsR(resp) {
    if (!resp) return null;
    const subDefs = [
      { key: 'soc',  label: 'Relación social',          items: [1,3,5,6,8,11,12,14,17,18,20,21,22,23,25,26,28,31,37,38,39,43,44,45,47,48,53,54,55,60,61,64,68,69,72,76,77,79,80], max: 117, cut: 31 },
      { key: 'ci',   label: 'Intereses circunscriptos', items: [9,13,24,30,32,40,41,50,52,56,63,70,75,78], max: 42, cut: 15 },
      { key: 'lang', label: 'Lenguaje',                 items: [2,7,15,27,35,58,66], max: 21, cut: 4 },
      { key: 'sm',   label: 'Sensorio-motor',           items: [4,10,16,19,29,33,34,36,42,46,49,51,57,59,62,65,67,71,73,74], max: 60, cut: 16 }
    ];
    let total = 0, answered = 0;
    const subs = subDefs.map(sd => {
      let s = 0, a = 0;
      sd.items.forEach(idx => {
        const v = parseFlexibleNumber(resp['i' + idx]);
        if (v !== null) { const pts = RAADSR_REV.indexOf(idx) !== -1 ? (3 - v) : v; s += pts; a++; total += pts; answered++; }
      });
      return { ...sd, sum: s, answered: a, pct: sd.max ? Math.round((s / sd.max) * 100) : 0 };
    });
    let level = 'esperable', levelLabel = 'Negativo (<65)';
    if (total >= 130) { level = 'significativo'; levelLabel = 'Positivo — Alta especificidad (≥130)'; }
    else if (total >= 65) { level = 'significativo'; levelLabel = 'Positivo — Umbral clínico (≥65)'; }
    else if (total >= 50) { level = 'subumbral'; levelLabel = 'Subsindrómico (50–64)'; }
    return { sum: total, max: 240, answered, missingTotal: 80 - answered, subscales: subs, level, levelLabel, cutoffText: '≥65 umbral clínico Ritvo · ≥130 alta especificidad' };
  }

  function scoreCatQ(resp) {
    if (!resp) return null;
    const subDefs = [
      { key: 'comp', label: 'Compensación',    items: [1,4,5,8,11,14,17,20,23], max: 63 },
      { key: 'mask', label: 'Enmascaramiento', items: [2,6,9,12,15,18,21,24], max: 56 },
      { key: 'assi', label: 'Asimilación',     items: [3,7,10,13,16,19,22,25], max: 56 }
    ];
    let total = 0, answered = 0;
    const subs = subDefs.map(sd => {
      let s = 0, a = 0;
      sd.items.forEach(idx => {
        const v = parseFlexibleNumber(resp['i' + idx]);
        if (v !== null) { const pts = CATQ_REV.indexOf(idx) !== -1 ? (8 - v) : v; s += pts; a++; total += pts; answered++; }
      });
      return { ...sd, sum: s, answered: a };
    });
    let level = 'esperable', levelLabel = 'Sin camuflaje elevado (<100)';
    if (total >= 125) { level = 'significativo'; levelLabel = 'Camuflaje autista muy elevado (≥125)'; }
    else if (total >= 100) { level = 'subumbral'; levelLabel = 'Camuflaje autista elevado (100–124)'; }
    return { sum: total, max: 175, answered, missingTotal: 25 - answered, subscales: subs, level, levelLabel, cutoffText: '<100 bajo/moderado · ≥100 camuflaje elevado · ≥125 muy elevado' };
  }

  // --- NUEVO v1.3: Tamizajes diferenciales ---
  function scoreMsiBpd(resp) {
    if (!resp) return null;
    let yesCount = 0, answered = 0;
    for (let i = 1; i <= 10; i++) {
      const v = String(resp['i' + i] || '').trim().toLowerCase();
      if (v) answered++;
      if (v === 'sí' || v === 'si' || v === '1' || v === 'true') yesCount++;
    }
    const i2Yes = String(resp.i2 || '').trim().toLowerCase() === 'sí' || String(resp.i2 || '').trim().toLowerCase() === 'si';
    let band = 'Negativo (<5)', level = 'esperable';
    if (yesCount >= 7) { band = 'Tamizaje positivo para TLP (≥7)'; level = 'significativo'; }
    else if (yesCount >= 5) { band = 'Subsindrómico (5–6)'; level = 'subumbral'; }
    if (i2Yes) level = 'alerta';
    return { yesCount, max: 10, answered, missingTotal: 10 - answered, item2Flag: i2Yes, alertSafety: i2Yes, level, levelLabel: i2Yes ? `${band} · Riesgo autolesivo/suicida (Ítem 2)` : band, cutoffText: '≥7/10 corte positivo TLP (Ítem 2 positivo = alerta de seguridad)' };
  }

  function scorePcl5(resp) {
    if (!resp) return null;
    const all = calcSubscale(resp, 1, 20), b = calcSubscale(resp, 1, 5, 2), c = calcSubscale(resp, 6, 7, 2), d = calcSubscale(resp, 8, 14, 2), e = calcSubscale(resp, 15, 20, 2);
    const meetsClusters = (b.count3 >= 1 && c.count3 >= 1 && d.count3 >= 2 && e.count3 >= 2);
    let level = 'esperable', levelLabel = 'Negativo (<20)';
    if (all.sum >= 33) { level = 'significativo'; levelLabel = meetsClusters ? 'Tamizaje positivo TEPT (≥33 · cumple clusters DSM-5)' : 'Tamizaje positivo TEPT (≥33)'; }
    else if (all.sum >= 20 || meetsClusters) { level = 'subumbral'; levelLabel = 'Subsindrómico (20–32)'; }
    return {
      sum: all.sum, max: 80, answered: all.answered, missingTotal: all.missing, caution: all.caution, meetsClusters,
      clusters: [
        { key: 'B', label: 'B · Intrusión', sum: b.sum, max: 20, count: b.count3, req: 1 },
        { key: 'C', label: 'C · Evitación', sum: c.sum, max: 8,  count: c.count3, req: 1 },
        { key: 'D', label: 'D · Cognic./Ánimo', sum: d.sum, max: 28, count: d.count3, req: 2 },
        { key: 'E', label: 'E · Hiperactiv.', sum: e.sum, max: 24, count: e.count3, req: 2 }
      ],
      level, levelLabel, cutoffText: 'Corte provisional TEPT: ≥33/80 (y clusters DSM-5: B≥1, C≥1, D≥2, E≥2 con ítem ≥2)'
    };
  }

  function scoreAudit(resp) {
    if (!resp) return null;
    const all = calcSubscale(resp, 1, 10), cSub = calcSubscale(resp, 1, 3);
    const total = all.sum, auditC = cSub.sum;
    let level = 'esperable', levelLabel = 'Consumo de bajo riesgo (Zona I · 0–7)';
    if (total >= 20)      { level = 'significativo'; levelLabel = 'Probable dependencia al alcohol (Zona IV · ≥20)'; }
    else if (total >= 16) { level = 'significativo'; levelLabel = 'Consumo perjudicial (Zona III · 16–19)'; }
    else if (total >= 8)  { level = 'subumbral';     levelLabel = 'Consumo de riesgo (Zona II · 8–15)'; }
    return { sum: total, max: 40, auditC, auditCMax: 12, answered: all.answered, missingTotal: all.missing, level, levelLabel, cutoffText: 'OMS: 0–7 bajo riesgo · 8–15 riesgo · 16–19 perjudicial · ≥20 probable dependencia' };
  }


  function scoreGsq(resp) {
    if (!resp) return null;
    const modDefs = [
      { key: 'vis', label: 'Visual', start: 1 }, { key: 'aud', label: 'Auditiva', start: 7 },
      { key: 'gus', label: 'Gustativa', start: 13 }, { key: 'olf', label: 'Olfativa', start: 19 },
      { key: 'tac', label: 'Táctil', start: 25 }, { key: 'ves', label: 'Vestibular', start: 31 },
      { key: 'pro', label: 'Propioceptiva', start: 37 }
    ];
    let total = 0, answered = 0, hyperSum = 0, hypoSum = 0;
    const modalities = modDefs.map(m => {
      let hy = 0, ho = 0, a = 0;
      for (let k = 0; k < 6; k++) {
        const v = parseFlexibleNumber(resp['i' + (m.start + k)]);
        if (v !== null) { if (k < 3) { hy += v; hyperSum += v; } else { ho += v; hypoSum += v; } total += v; a++; answered++; }
      }
      return { key: m.key, label: m.label, hyper: hy, hypo: ho, sum: hy + ho, max: 24, answered: a };
    });
    let level = 'esperable', levelLabel = 'Perfil sensorial dentro de rango esperado (<55)';
    if (total >= 80) { level = 'significativo'; levelLabel = 'Sensibilidad sensorial atípica marcada (≥80)'; }
    else if (total >= 55) { level = 'subumbral'; levelLabel = 'Sensibilidad sensorial elevada (55–79)'; }
    return { sum: total, max: 168, hyperSum, hypoSum, hyperMax: 84, hypoMax: 84, answered, missingTotal: 42 - answered, modalities, level, levelLabel, cutoffText: '<55 rango esperado · 55–79 elevada · ≥80 marcada (Hiper e Hiposensibilidad en 7 modalidades)' };
  }
  function scoreOcir(resp) {
    if (!resp) return null;
    const subDefs = [
      { key: 'lav', label: 'Lavado', items: [5,11,17] }, { key: 'obs', label: 'Obsesión', items: [6,12,18] },
      { key: 'acu', label: 'Acumulación', items: [1,7,13] }, { key: 'ord', label: 'Orden / Simetría', items: [3,9,15] },
      { key: 'com', label: 'Comprobación', items: [2,8,14] }, { key: 'neu', label: 'Neutralización', items: [4,10,16] }
    ];
    let total = 0, answered = 0;
    const subscales = subDefs.map(sd => {
      let s = 0, a = 0;
      sd.items.forEach(i => { const v = parseFlexibleNumber(resp['i' + i]); if (v !== null) { s += v; a++; total += v; answered++; } });
      return { key: sd.key, label: sd.label, sum: s, max: 12, answered: a };
    });
    let level = 'esperable', levelLabel = 'Negativo (<15)';
    if (total >= 21) { level = 'significativo'; levelLabel = 'Tamizaje positivo para TOC (≥21)'; }
    else if (total >= 15) { level = 'subumbral'; levelLabel = 'Síntomas obsesivo-compulsivos subsindrómicos (15–20)'; }
    return { sum: total, max: 72, answered, missingTotal: 18 - answered, subscales, level, levelLabel, cutoffText: 'Corte clínico estándar OCI-R: ≥21/72 (15–20 subsindrómico)' };
  }
  function scoreSpin(resp) {
    if (!resp) return null;
    const all = calcSubscale(resp, 1, 17);
    const subDefs = [
      { key: 'miedo', label: 'Miedo', items: [1,3,5,10,14,15], max: 24 },
      { key: 'evit', label: 'Evitación', items: [4,6,8,9,11,12,16], max: 28 },
      { key: 'fis', label: 'Sínt. físicos', items: [2,7,13,17], max: 16 }
    ];
    const subscales = subDefs.map(sd => { let s = 0; sd.items.forEach(i => { const v = parseFlexibleNumber(resp['i' + i]); if (v !== null) s += v; }); return { key: sd.key, label: sd.label, sum: s, max: sd.max }; });
    let band = 'Sin ansiedad social significativa (0–18)', level = 'esperable';
    if (all.sum >= 51) { band = 'Ansiedad social muy grave (≥51)'; level = 'significativo'; }
    else if (all.sum >= 41) { band = 'Ansiedad social grave (41–50)'; level = 'significativo'; }
    else if (all.sum >= 31) { band = 'Ansiedad social moderada (31–40)'; level = 'significativo'; }
    else if (all.sum >= 21) { band = 'Ansiedad social leve (21–30)'; level = 'subumbral'; }
    else if (all.sum >= 19) { band = 'Corte de tamizaje positivo (19–20)'; level = 'subumbral'; }
    return { sum: all.sum, max: 68, answered: all.answered, missingTotal: all.missing, subscales, band, level, levelLabel: band, cutoffText: '<19 negativo · 19–20 tamizaje · 21–30 leve · 31–40 moderada · 41–50 grave · ≥51 muy grave' };
  }
  function scorePdssSr(resp) {
    if (!resp) return null;
    const all = calcSubscale(resp, 1, 7);
    let band = 'Sin síntomas de pánico (0–1)', level = 'esperable';
    if (all.sum >= 16) { band = 'Trastorno de pánico grave (≥16)'; level = 'significativo'; }
    else if (all.sum >= 10) { band = 'Trastorno de pánico marcado (10–15)'; level = 'significativo'; }
    else if (all.sum >= 6) { band = 'Trastorno de pánico moderado / Corte clínico (6–9)'; level = 'significativo'; }
    else if (all.sum >= 2) { band = 'Síntomas de pánico leves / limítrofes (2–5)'; level = 'subumbral'; }
    return { sum: all.sum, max: 28, answered: all.answered, missingTotal: all.missing, band, level, levelLabel: band, cutoffText: '0–1 sin síntomas · 2–5 leve · 6–9 moderado (≥6 corte clínico) · 10–15 marcado · ≥16 grave' };
  }
  function scoreItq(resp) {
    if (!resp) return null;
    const g = i => parseFlexibleNumber(resp['i' + i]);
    const re1=g(1),re2=g(2),av1=g(3),av2=g(4),th1=g(5),th2=g(6),pi1=g(7),pi2=g(8),pi3=g(9);
    const ad1=g(10),ad2=g(11),nsc1=g(12),nsc2=g(13),dr1=g(14),dr2=g(15),di1=g(16),di2=g(17),di3=g(18);
    const ge2 = (...vals) => vals.some(v => v !== null && v >= 2);
    const ptsdSym = sum([re1,re2,av1,av2,th1,th2].filter(v => v !== null));
    const dsoSym  = sum([ad1,ad2,nsc1,nsc2,dr1,dr2].filter(v => v !== null));
    const ptsdMet = ge2(re1,re2) && ge2(av1,av2) && ge2(th1,th2) && ge2(pi1,pi2,pi3);
    const dsoMet  = ge2(ad1,ad2) && ge2(nsc1,nsc2) && ge2(dr1,dr2) && ge2(di1,di2,di3);
    const cptsdMet = ptsdMet && dsoMet;
    const all = calcSubscale(resp, 1, 18);
    let level = 'esperable', levelLabel = 'Negativo (no cumple criterios CIE-11)';
    if (cptsdMet) { level = 'significativo'; levelLabel = 'Compatible con TEPT complejo (CIE-11)'; }
    else if (ptsdMet) { level = 'significativo'; levelLabel = 'Compatible con TEPT (CIE-11)'; }
    else if (dsoMet) { level = 'subumbral'; levelLabel = 'Alteración de la autoorganización (DSO) sin TEPT completo'; }
    else if (ptsdSym >= 8 || dsoSym >= 8) { level = 'subumbral'; levelLabel = 'Síntomas postraumáticos subsindrómicos'; }
    return {
      ptsdSym, dsoSym, totalSym: ptsdSym + dsoSym, maxSym: 48, ptsdMet, dsoMet, cptsdMet, answered: all.answered, missingTotal: all.missing, level, levelLabel,
      clusters: [
        { label: 'TEPT · Reexperimentación', sum: sum([re1,re2].filter(v=>v!==null)), max: 8, met: ge2(re1,re2) },
        { label: 'TEPT · Evitación', sum: sum([av1,av2].filter(v=>v!==null)), max: 8, met: ge2(av1,av2) },
        { label: 'TEPT · Amenaza actual', sum: sum([th1,th2].filter(v=>v!==null)), max: 8, met: ge2(th1,th2) },
        { label: 'DSO · Desreg. afectiva', sum: sum([ad1,ad2].filter(v=>v!==null)), max: 8, met: ge2(ad1,ad2) },
        { label: 'DSO · Autoconcepto neg.', sum: sum([nsc1,nsc2].filter(v=>v!==null)), max: 8, met: ge2(nsc1,nsc2) },
        { label: 'DSO · Alt. vinculares', sum: sum([dr1,dr2].filter(v=>v!==null)), max: 8, met: ge2(dr1,dr2) }
      ],
      cutoffText: 'Algoritmo CIE-11: ítem ≥2 en cada cluster + deterioro funcional (TEPT complejo = TEPT + DSO)'
    };
  }
  function scoreDersSf(resp) {
    if (!resp) return null;
    const subDefs = [
      { key: 'conc', label: 'Falta de conciencia', items: [1,4,6] }, { key: 'clar', label: 'Falta de claridad', items: [2,3,5] },
      { key: 'noac', label: 'No aceptación', items: [7,13,16] }, { key: 'meta', label: 'Dific. con metas', items: [8,12,14] },
      { key: 'impu', label: 'Control impulsos', items: [9,15,18] }, { key: 'estr', label: 'Acceso estrategias', items: [10,11,17] }
    ];
    let total = 0, answered = 0;
    const subscales = subDefs.map(sd => {
      let s = 0, a = 0;
      sd.items.forEach(i => { const v = parseFlexibleNumber(resp['i' + i]); if (v !== null) { const eff = DERS_REV.indexOf(i) !== -1 ? (6 - v) : v; s += eff; a++; total += eff; answered++; } });
      return { key: sd.key, label: sd.label, sum: s, mean: a ? s / a : null, max: 15, answered: a };
    });
    const mean = answered ? total / answered : null;
    let level = 'esperable', levelLabel = 'Regulación emocional dentro de rango esperado (<45)';
    if (total >= 55) { level = 'significativo'; levelLabel = 'Desregulación emocional marcada (≥55)'; }
    else if (total >= 45) { level = 'subumbral'; levelLabel = 'Desregulación emocional moderada (45–54)'; }
    return { sum: total, max: 90, mean, answered, missingTotal: 18 - answered, subscales, level, levelLabel, cutoffText: 'Rango 18–90 (<45 esperada · 45–54 moderada · ≥55 marcada; ítems 1, 4 y 6 invertidos)' };
  }
  function scoreDast10(resp) {
    if (!resp) return null;
    let total = 0, answered = 0;
    for (let i = 1; i <= 10; i++) {
      const s = String(resp['i' + i] || '').trim().toLowerCase(); if (!s) continue; answered++;
      const isYes = (s === 'sí' || s === 'si' || s === '1' || s === 'true'), isNo = (s === 'no' || s === '0' || s === 'false');
      if (i === 3) { if (isNo) total++; } else { if (isYes) total++; }
    }
    let band = 'Sin problemas reportados (0)', level = 'esperable';
    if (total >= 9) { band = 'Nivel grave (9–10 · evaluación intensiva)'; level = 'significativo'; }
    else if (total >= 6) { band = 'Nivel sustancial (6–8 · evaluación intensiva)'; level = 'significativo'; }
    else if (total >= 3) { band = 'Nivel moderado (3–5 · profundizar evaluación)'; level = 'significativo'; }
    else if (total >= 1) { band = 'Nivel bajo (1–2 · monitoreo / consejo breve)'; level = 'subumbral'; }
    return { sum: total, max: 10, answered, missingTotal: 10 - answered, band, level, levelLabel: band, cutoffText: '0 sin riesgo · 1–2 bajo · 3–5 moderado · 6–8 sustancial · 9–10 grave (ítem 3 invertido)' };
  }
  function scoreRmeq(resp) {
    if (!resp) return null;
    const all = calcSubscale(resp, 1, 5), total = all.sum;
    let cat = 'Tipo intermedio (12–17)', level = 'esperable';
    if (total <= 7) { cat = 'Definitivamente vespertino / retraso de fase (4–7)'; level = 'significativo'; }
    else if (total <= 11) { cat = 'Moderadamente vespertino (8–11)'; level = 'subumbral'; }
    else if (total >= 22) { cat = 'Definitivamente matutino (22–25)'; level = 'esperable'; }
    else if (total >= 18) { cat = 'Moderadamente matutino (18–21)'; level = 'esperable'; }
    return { sum: total, min: 4, max: 25, answered: all.answered, missingTotal: all.missing, category: cat, level, levelLabel: cat, cutoffText: '4–7 def. vespertino · 8–11 mod. vespertino · 12–17 intermedio · 18–21 mod. matutino · 22–25 def. matutino' };
  }
  function scoreEss(resp) {
    if (!resp) return null;
    const all = calcSubscale(resp, 1, 8), total = all.sum;
    let band = 'Somnolencia diurna normal (0–10)', level = 'esperable';
    if (total >= 16) { band = 'Somnolencia diurna grave (≥16)'; level = 'significativo'; }
    else if (total >= 13) { band = 'Somnolencia diurna moderada (13–15)'; level = 'significativo'; }
    else if (total >= 11) { band = 'Somnolencia diurna leve (11–12)'; level = 'subumbral'; }
    return { sum: total, max: 24, answered: all.answered, missingTotal: all.missing, band, level, levelLabel: band, cutoffText: '0–10 normal · 11–12 leve · 13–15 moderada · ≥16 grave' };
  }
  function scoreBes(resp) {
    if (!resp) return null;
    const all = calcSubscale(resp, 1, 16), total = all.sum;
    let band = 'Sin conductas de atracón significativas (≤17)', level = 'esperable';
    if (total >= 27) { band = 'Atracones graves (≥27)'; level = 'significativo'; }
    else if (total >= 18) { band = 'Atracones moderados (18–26)'; level = 'subumbral'; }
    return { sum: total, max: 46, answered: all.answered, missingTotal: all.missing, band, level, levelLabel: band, cutoffText: '0–17 sin atracones significativos · 18–26 moderados · ≥27 graves' };
  }
  function scoreSalsex(resp) {
    if (!resp) return null;
    const screenYes = parseFlexibleNumber(resp.i1) === 1, spontaneousNo = parseFlexibleNumber(resp.i2) === 1;
    const sub = calcSubscale(resp, 3, 7), total = sub.sum, i7 = parseFlexibleNumber(resp.i7) || 0;
    let band = 'Sin disfunción sexual reportada (0)', level = 'esperable';
    if (total >= 11 || i7 === 3) { band = i7 === 3 ? 'Disfunción sexual mal tolerada (riesgo de abandono)' : 'Disfunción sexual grave (11–15)'; level = 'significativo'; }
    else if (total >= 6) { band = 'Disfunción sexual moderada (6–10)'; level = 'significativo'; }
    else if (total >= 1 || screenYes) { band = 'Disfunción sexual leve (1–5)'; level = 'subumbral'; }
    return {
      sum: total, max: 15, screenYes, spontaneousNo, adherenceRisk: i7 >= 2, item7: i7,
      libido: parseFlexibleNumber(resp.i3), retraso: parseFlexibleNumber(resp.i4), anorgasmia: parseFlexibleNumber(resp.i5), excitacion: parseFlexibleNumber(resp.i6),
      answered: sub.answered + (resp.i1 !== undefined ? 1 : 0) + (resp.i2 !== undefined ? 1 : 0),
      level, levelLabel: band, cutoffText: 'Ítems 3–7 (0–15): 0 sin disfunción · 1–5 leve · 6–10 moderada · 11–15 grave · Ítem 7 ≥2 valorar ajuste'
    };
  }
  function scoreFibser(resp) {
    if (!resp) return null;
    const freq = parseFlexibleNumber(resp.i1) || 0, inten = parseFlexibleNumber(resp.i2) || 0, burden = parseFlexibleNumber(resp.i3) || 0;
    let level = 'esperable', levelLabel = 'Efectos adversos bien tolerados (Interferencia 0–2)';
    if (burden >= 5) { level = 'significativo'; levelLabel = 'Interferencia grave / intolerable (≥5 · revisar esquema)'; }
    else if (burden >= 3) { level = 'subumbral'; levelLabel = 'Interferencia moderada a marcada (3–4 · considerar ajuste)'; }
    return { freq, inten, burden, max: 6, answered: [resp.i1, resp.i2, resp.i3].filter(x => x !== undefined && x !== '').length, level, levelLabel, cutoffText: 'Carga/Interferencia (Ítem 3): 0–2 aceptable · 3–4 valorar ajuste · 5–6 modificar tratamiento' };
  }
  function scoreWho5(resp) {
    if (!resp) return null;
    const all = calcSubscale(resp, 1, 5), raw = all.sum, pct = raw * 4;
    let band = 'Bienestar conservado (>50%)', level = 'esperable';
    if (pct <= 28) { band = 'Bienestar muy bajo / probable depresión (≤28%)'; level = 'significativo'; }
    else if (pct <= 50) { band = 'Bienestar reducido / tamizaje positivo (≤50%)'; level = 'subumbral'; }
    return { raw, maxRaw: 25, pct, answered: all.answered, missingTotal: all.missing, band, level, levelLabel: band, cutoffText: 'Puntaje × 4 (0–100%): >50% adecuado · ≤50% bienestar reducido · ≤28% probable depresión' };
  }

  // --- Heteroadministradas ---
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
    let riesgo = 'Sin ideación ni conducta', level = 'esperable', label = 'Sin ideación ni conducta suicida';
    if (q4 || q5 || q6_3m) { riesgo = 'Alto'; level = 'alerta'; label = 'Riesgo alto (intención, plan o conducta reciente ≤3 m)'; }
    else if (q3 || q6v)    { riesgo = 'Moderado'; level = 'alerta'; label = 'Riesgo moderado (método sin intención o conducta previa >3 m)'; }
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
    return { total, max: 60, answered, item10: i10, alertSafety: i10 >= 2, band, level, label: i10 >= 2 ? `${band} · Riesgo suicida (Ítem 10: ${i10}/6)` : band };
  }

  function scoreYmrs(datos) {
    const items = (datos && datos.items) || {}; let total = 0, answered = 0;
    for (let i = 1; i <= 11; i++) { const v = parseFlexibleNumber(items['i' + i]); if (v !== null) { total += v; answered++; } }
    let band = 'Remisión / Sin manía', level = 'esperable';
    if (total >= 38) { band = 'Manía grave'; level = 'significativo'; }
    else if (total >= 26) { band = 'Manía moderada'; level = 'significativo'; }
    else if (total >= 20) { band = 'Manía leve'; level = 'significativo'; }
    else if (total >= 13) { band = 'Síntomas subsindrómicos / hipomanía leve'; level = 'subumbral'; }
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


  function scoreYbocs(datos) {
    const items = (datos && datos.items) || {}; let obs = 0, comp = 0, answered = 0;
    for (let i = 1; i <= 10; i++) { const v = parseFlexibleNumber(items['i' + i]); if (v !== null) { if (i <= 5) obs += v; else comp += v; answered++; } }
    const total = obs + comp;
    let band = 'TOC subclínico / remisión (0–7)', level = 'esperable';
    if (total >= 32) { band = 'TOC extremo (32–40)'; level = 'significativo'; }
    else if (total >= 24) { band = 'TOC grave (24–31)'; level = 'significativo'; }
    else if (total >= 16) { band = 'TOC moderado (16–23)'; level = 'significativo'; }
    else if (total >= 8) { band = 'TOC leve (8–15)'; level = 'subumbral'; }
    return { total, obs, comp, max: 40, answered, band, level, label: band };
  }
  function scoreFast(datos) {
    const items = (datos && datos.items) || {};
    const domDefs = [
      { key: 'aut', label: 'Autonomía', start: 1, end: 4, max: 12 }, { key: 'lab', label: 'Laboral', start: 5, end: 9, max: 15 },
      { key: 'cog', label: 'Cognitivo', start: 10, end: 14, max: 15 }, { key: 'fin', label: 'Finanzas', start: 15, end: 16, max: 6 },
      { key: 'rel', label: 'Relaciones', start: 17, end: 22, max: 18 }, { key: 'oci', label: 'Ocio', start: 23, end: 24, max: 6 }
    ];
    let total = 0, answered = 0;
    const domains = domDefs.map(d => { let s = 0, a = 0; for (let i = d.start; i <= d.end; i++) { const v = parseFlexibleNumber(items['i' + i]); if (v !== null) { s += v; a++; total += v; answered++; } } return { ...d, sum: s, answered: a }; });
    let band = 'Sin deterioro funcional significativo (0–11)', level = 'esperable';
    if (total > 40) { band = 'Deterioro funcional grave (>40)'; level = 'significativo'; }
    else if (total >= 21) { band = 'Deterioro funcional moderado (21–40)'; level = 'significativo'; }
    else if (total >= 12) { band = 'Deterioro funcional leve (12–20)'; level = 'subumbral'; }
    return { total, max: 72, answered, domains, band, level, label: band };
  }

  function scoreInterview(instId, datos, def) {
    if (instId === 'diva5') return scoreDiva5(datos, def);
    if (instId === 'cssrs') return scoreCssrs(datos);
    if (instId === 'madrs') return scoreMadrs(datos);
    if (instId === 'ymrs')  return scoreYmrs(datos);
    if (instId === 'bipolarity_index') return scoreBipolarityIndex(datos);
    if (instId === 'ybocs') return scoreYbocs(datos);
    if (instId === 'fast')  return scoreFast(datos);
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
    if (scaleId === 'raads14')  return scoreRaads14(scaleResp);
    if (scaleId === 'aq50')     return scoreAq50(scaleResp);
    if (scaleId === 'raads_r')  return scoreRaadsR(scaleResp);
    if (scaleId === 'cat_q')    return scoreCatQ(scaleResp);
    if (scaleId === 'msi_bpd')  return scoreMsiBpd(scaleResp);
    if (scaleId === 'pcl5')     return scorePcl5(scaleResp);
    if (scaleId === 'audit')    return scoreAudit(scaleResp);
    if (scaleId === 'gsq')      return scoreGsq(scaleResp);
    if (scaleId === 'ocir')     return scoreOcir(scaleResp);
    if (scaleId === 'spin')     return scoreSpin(scaleResp);
    if (scaleId === 'pdss_sr')  return scorePdssSr(scaleResp);
    if (scaleId === 'itq')      return scoreItq(scaleResp);
    if (scaleId === 'ders_sf')  return scoreDersSf(scaleResp);
    if (scaleId === 'dast10')   return scoreDast10(scaleResp);
    if (scaleId === 'rmeq')     return scoreRmeq(scaleResp);
    if (scaleId === 'ess')      return scoreEss(scaleResp);
    if (scaleId === 'bes')      return scoreBes(scaleResp);
    if (scaleId === 'salsex')   return scoreSalsex(scaleResp);
    if (scaleId === 'fibser')   return scoreFibser(scaleResp);
    if (scaleId === 'who5')     return scoreWho5(scaleResp);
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
      if (metricKey === 'pcl5'           && sc.pcl5)         val = sc.pcl5.sum;
      if (metricKey === 'audit'          && sc.audit)        val = sc.audit.sum;
      if (metricKey === 'msi_bpd'        && sc.msi_bpd)      val = sc.msi_bpd.yesCount;
      if (metricKey === 'ocir'           && sc.ocir)         val = sc.ocir.sum;
      if (metricKey === 'spin'           && sc.spin)         val = sc.spin.sum;
      if (metricKey === 'pdss_sr'        && sc.pdss_sr)      val = sc.pdss_sr.sum;
      if (metricKey === 'ders_sf'        && sc.ders_sf)      val = sc.ders_sf.sum;
      if (metricKey === 'ess'            && sc.ess)          val = sc.ess.sum;
      if (metricKey === 'bes'            && sc.bes)          val = sc.bes.sum;
      if (metricKey === 'dast10'         && sc.dast10)       val = sc.dast10.sum;
      if (metricKey === 'salsex'         && sc.salsex)       val = sc.salsex.sum;
      if (metricKey === 'fibser_burden'  && sc.fibser)       val = sc.fibser.burden;
      if (metricKey === 'who5_pct'       && sc.who5)         val = sc.who5.pct;
      if (val !== null) pts.push({ date: String(s.fecha_envio).slice(0, 10), value: val, label: formatDateAR(s.fecha_envio) });
    });
    if (metricKey === 'madrs' || metricKey === 'ymrs' || metricKey === 'ybocs' || metricKey === 'fast' || metricKey === 'bipolarity_index') {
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


  // --- v1.5.0: Pronombres para informes (independiente del baremo BDEFS) ---
  function inferPronouns(patient) {
    if (!patient) return 'X';
    const explicit = String(patient.pronombres || '').trim().toUpperCase();
    if (explicit === 'M' || explicit === 'F' || explicit === 'X') return explicit;
    const idg = String(patient.identidad_genero || '').trim().toLowerCase();
    if (idg) {
      if (idg.indexOf('elle') !== -1 || idg.indexOf('no bin') !== -1 || idg.indexOf('neutr') !== -1 || idg === 'nb' || idg === 'x') return 'X';
      if (idg.indexOf('varón') !== -1 || idg.indexOf('varon') !== -1 || idg.indexOf('hombre') !== -1 || idg.indexOf('masc') !== -1 || idg.indexOf('él') !== -1) return 'M';
      if (idg.indexOf('mujer') !== -1 || idg.indexOf('fem') !== -1 || idg.indexOf('ella') !== -1) return 'F';
    }
    const bar = String(patient.baremo_bdefs || patient.sexo || '').trim().toLowerCase();
    if (bar === 'masculino') return 'M';
    if (bar === 'femenino') return 'F';
    return 'X';
  }

  function getPronounForms(code) {
    const c = (code === 'M' || code === 'F' || code === 'X') ? code : 'X';
    if (c === 'M') return {
      code: 'M', label: 'Masculino (él)',
      pac: 'el paciente', Pac: 'El paciente', delPac: 'del paciente', alPac: 'al paciente', porPac: 'por el paciente',
      conPac: 'con el paciente', art: 'el', Art: 'El',
      eval: 'evaluado', ref: 'referido', comp: 'completado', listo: 'listo', solo: 'solo',
      sentido: 'sentiste', afectado: 'afectado', preocupado: 'preocupado', orientado: 'orientado',
      pronombre: 'él', posesivo: 'su', adjO: 'o', uno: 'uno', otro: 'otro', mismo: 'mismo', todo: 'todo',
      clínico: 'médico'
    };
    if (c === 'F') return {
      code: 'F', label: 'Femenino (ella)',
      pac: 'la paciente', Pac: 'La paciente', delPac: 'de la paciente', alPac: 'a la paciente', porPac: 'por la paciente',
      conPac: 'con la paciente', art: 'la', Art: 'La',
      eval: 'evaluada', ref: 'referida', comp: 'completada', listo: 'lista', solo: 'sola',
      sentido: 'sentiste', afectado: 'afectada', preocupado: 'preocupada', orientado: 'orientada',
      pronombre: 'ella', posesivo: 'su', adjO: 'a', uno: 'una', otro: 'otra', mismo: 'misma', todo: 'toda',
      clínico: 'médica'
    };
    return {
      code: 'X', label: 'Neutro (elle)',
      pac: 'le paciente', Pac: 'Le paciente', delPac: 'de le paciente', alPac: 'a le paciente', porPac: 'por le paciente',
      conPac: 'con le paciente', art: 'le', Art: 'Le',
      eval: 'evaluade', ref: 'referide', comp: 'completade', listo: 'liste', solo: 'sole',
      sentido: 'sentiste', afectado: 'afectade', preocupado: 'preocupade', orientado: 'orientade',
      pronombre: 'elle', posesivo: 'su', adjO: 'e', uno: 'une', otro: 'otre', mismo: 'misme', todo: 'tode',
      clínico: 'médique'
    };
  }

  function hasChildhoodInfo(sub) {
    if (!sub) return false;
    const et = String(sub.etapa_conocimiento || '').toLowerCase();
    if (et === 'infancia' || et === 'ambas') return true;
    if (sub.respuestas && sub.respuestas.baars_infancia_allegado) return true;
    return false;
  }

  function getInformantRank(sub) {
    const isInf = hasChildhoodInfo(sub);
    const v = String((sub && sub.vinculo) || '').toLowerCase();
    const group = isInf ? 0 : 1;
    let subRank = 60;
    if (isInf) {
      if (/madre|mam[aá]|padre|pap[aá]|tutor|progenitor/.test(v)) subRank = 10;
      else if (/herman/.test(v)) subRank = 20;
      else if (/pareja|conviv|espos|marid|novi/.test(v)) subRank = 30;
      else if (/t[ií][oa]|abuel|prim|sobrin|cuñad|flia|famil/.test(v)) subRank = 40;
      else if (/amig/.test(v)) subRank = 50;
      else if (/compañer|colega|trabajo|estudi|jefe|docent|profe/.test(v)) subRank = 55;
      else subRank = 60;
    } else {
      if (/pareja|conviv|espos|marid|novi/.test(v)) subRank = 10;
      else if (/madre|mam[aá]|padre|pap[aá]|hij|herman|flia|famil/.test(v)) subRank = 20;
      else if (/compañer|colega|trabajo|estudi|jefe|docent|profe|soci/.test(v)) subRank = 30;
      else if (/amig/.test(v)) subRank = 40;
      else subRank = 50;
    }
    return group * 100 + subRank;
  }

  function sortInformantSubmissions(infSubs) {
    return (infSubs || []).slice().sort((a, b) => {
      const ra = getInformantRank(a), rb = getInformantRank(b);
      if (ra !== rb) return ra - rb;
      return String(a.fecha_envio || '').localeCompare(String(b.fecha_envio || ''));
    });
  }

  function daysDiffIso(isoA, isoB) {
    if (!isoA || !isoB) return null;
    const da = new Date(String(isoA).slice(0, 10) + 'T12:00:00Z');
    const db = new Date(String(isoB).slice(0, 10) + 'T12:00:00Z');
    if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return null;
    return Math.round(Math.abs(da.getTime() - db.getTime()) / 86400000);
  }

  function filterInformantsByWindow(infSubs, refIso, windowDays, includeAll) {
    const sorted = sortInformantSubmissions(infSubs);
    const win = Number(windowDays);
    if (includeAll || !refIso || !win || win <= 0) {
      return { included: sorted, excluded: [], windowDays: win > 0 ? win : 30 };
    }
    const included = [], excluded = [];
    sorted.forEach(sub => {
      const diff = daysDiffIso(refIso, sub.fecha_envio);
      if (diff === null || diff <= win) included.push(sub);
      else excluded.push(sub);
    });
    return { included, excluded, windowDays: win };
  }

  function shortLevelLabel(scaleId, scObj) {
    if (!scObj) return '';
    const full = String(scObj.levelLabel || '');
    if (scaleId.indexOf('baars_actual') === 0) {
      if (full.indexOf('combinada') !== -1) return 'Positivo — Combinada';
      if (full.indexOf('inatenta') !== -1) return 'Positivo — Inatenta';
      if (full.indexOf('hiperactivo') !== -1) return 'Positivo — Hiperactivo-impulsiva';
      if (scObj.level === 'subumbral') return 'Subsindrómico / CDS';
      return 'Negativo';
    }
    if (scaleId.indexOf('baars_infancia') === 0) {
      if (scObj.level === 'significativo') return 'Positivo (≥6/9)';
      if (scObj.level === 'subumbral') return 'Criterio B (≥3)';
      return 'Negativo';
    }
    if (scaleId.indexOf('bdefs_') === 0) {
      if (scObj.level === 'significativo') return 'Déficit marcado';
      if (scObj.level === 'subumbral') return 'Déficit moderado';
      return 'Sin déficit sig.';
    }
    if (scaleId.indexOf('bfis_') === 0) {
      if (full.indexOf('grave') !== -1) return 'Deterioro grave';
      if (scObj.level === 'significativo') return 'Deterioro moderado';
      if (scObj.level === 'subumbral') return 'Deterioro leve';
      return 'Sin deterioro sig.';
    }
    return full;
  }

  function buildMultiInformantSummary(entries) {
    if (!entries || !entries.length) return { level: 'esperable', label: '' };
    const rank = { esperable: 1, subumbral: 2, significativo: 3, alerta: 4 };
    let worst = 'esperable';
    const groupsMap = {};
    const groupOrder = [];
    entries.forEach(e => {
      if ((rank[e.level] || 0) > (rank[worst] || 0)) worst = e.level;
      const key = e.shortLabel || e.level;
      if (!groupsMap[key]) {
        groupsMap[key] = { label: key, rank: rank[e.level] || 0, names: [] };
        groupOrder.push(key);
      }
      groupsMap[key].names.push(e.name);
    });
    if (groupOrder.length === 1) {
      const g = groupsMap[groupOrder[0]];
      return { level: worst, label: `${g.label} (${g.names.join(', ')})` };
    }
    const sortedGroups = groupOrder.map(k => groupsMap[k]).sort((a, b) => b.rank - a.rank);
    return {
      level: worst,
      label: sortedGroups.map(g => `${g.label}: ${g.names.join(', ')}`).join(' · ')
    };
  }


  // Categorización interna de validación lingüística/normativa por instrumento
  // validacion_local: validación argentina o hispanohablante directa con baremo/validación publicada
  // estandar_espanol: versión estándar en español validada internacionalmente (sin baremos argentinos específicos)
  // adaptacion_local: traducción / adaptación clínica al español rioplatense sin baremo argentino propio
  const SCALE_VALIDATION_STATUS = {
    bsds: 'validacion_local',
    salsex: 'validacion_local',
    fast: 'validacion_local',
    rmeq: 'validacion_local',
    phq9: 'estandar_espanol',
    gad7: 'estandar_espanol',
    asrs_v11: 'estandar_espanol',
    mdq: 'estandar_espanol',
    hcl32: 'estandar_espanol',
    isi: 'estandar_espanol',
    ess: 'estandar_espanol',
    audit: 'estandar_espanol',
    dast10: 'estandar_espanol',
    who5: 'estandar_espanol',
    fibser: 'estandar_espanol',
    pcl5: 'estandar_espanol',
    itq: 'estandar_espanol',
    ocir: 'estandar_espanol',
    spin: 'estandar_espanol',
    pdss_sr: 'estandar_espanol',
    ders_sf: 'estandar_espanol',
    msi_bpd: 'estandar_espanol',
    bes: 'estandar_espanol',
    aq50: 'estandar_espanol',
    raads14: 'estandar_espanol',
    raads_r: 'estandar_espanol',
    cat_q: 'estandar_espanol',
    gsq: 'estandar_espanol',
    wurs25: 'estandar_espanol',
    madrs: 'estandar_espanol',
    ymrs: 'estandar_espanol',
    ybocs: 'estandar_espanol',
    cssrs: 'estandar_espanol',
    bipolarity_index: 'estandar_espanol',
    diva5: 'adaptacion_local',
    baars_infancia: 'adaptacion_local',
    baars_actual: 'adaptacion_local',
    bdefs_lf: 'adaptacion_local',
    bfis_lf: 'adaptacion_local',
    aci_cds: 'adaptacion_local'
  };

  function getValidationStatusLabel(code) {
    if (code === 'validacion_local') return 'Validación local / hispanohablante';
    if (code === 'estandar_espanol') return 'Versión estándar en español (sin baremo argentino propio)';
    return 'Adaptación clínica local (sin baremo argentino propio)';
  }

  return {
    CGI_S_LABELS, SCALE_VALIDATION_STATUS, getValidationStatusLabel, CGI_I_LABELS, formatNum, formatPct, formatDateAR, calcExactAge,
    formatAmbitos, parseFlexibleNumber, getItemSeverity,
    scoreScale, scoreSubmission, scoreDiva5, scoreCssrs, scoreMadrs, scoreYmrs, scoreBipolarityIndex, scoreYbocs, scoreFast, scoreInterview,
    buildMultiInformantComparison, buildLongitudinalSeries,
    inferPronouns, getPronounForms, hasChildhoodInfo, getInformantRank, sortInformantSubmissions,
    daysDiffIso, filterInformantsByWindow, shortLevelLabel, buildMultiInformantSummary
  };
})();
