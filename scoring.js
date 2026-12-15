/**
 * Escalas Clínicas — Motor Psicométrico, Semáforo por Ítem y Contraste Multi-Allegado (v1.3.0)
 * Terminología psiquiátrica estándar (DSM-5-TR / OMS).
 * Incluye 24 escalas autoadministradas (TDAH/CDS, Ánimo/Bipolar, Ansiedad, Sueño, TEA/CEA,
 * Tamizajes diferenciales) + 5 entrevistas heteroadministradas en consulta.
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
    return { partAShaded, partBShaded, totalShaded: partAShaded + partBShaded, partA, partB, total: all, max: 72, missingTotal: all.missing, caution: all.caution, level, levelLabel, cutoffText: 'Parte A (OMS): ≥4/6 en zona sombreada = tamizaje positivo' };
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
    if (scaleId === 'raads14')  return scoreRaads14(scaleResp);
    if (scaleId === 'aq50')     return scoreAq50(scaleResp);
    if (scaleId === 'raads_r')  return scoreRaadsR(scaleResp);
    if (scaleId === 'cat_q')    return scoreCatQ(scaleResp);
    if (scaleId === 'msi_bpd')  return scoreMsiBpd(scaleResp);
    if (scaleId === 'pcl5')     return scorePcl5(scaleResp);
    if (scaleId === 'audit')    return scoreAudit(scaleResp);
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
