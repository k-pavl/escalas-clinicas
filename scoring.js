/**
 * Escalas Clínicas — Motor de Puntuación Versionado y Gráficos SVG (v1.0.0)
 * Formato numérico rioplatense (coma decimal), sin dependencias externas.
 */
window.Scoring = (function () {
  'use strict';

  const BFIS_LABELS = [
    'Familia y hogar', 'Tareas domésticas', 'Trabajo / Ocupación',
    'Interacción social', 'Amistades', 'Comunidad', 'Educación / Formación',
    'Pareja / Citas', 'Finanzas personales', 'Conducción vehicular',
    'Vida sexual', 'Responsabilidades diarias', 'Autocuidado diario',
    'Salud preventiva', 'Crianza de hijos'
  ];

  const CGI_S_LABELS = {
    1: '1 — Normal, sin enfermedad',
    2: '2 — Limítrofe',
    3: '3 — Levemente enfermo/a',
    4: '4 — Moderadamente enfermo/a',
    5: '5 — Marcadamente enfermo/a',
    6: '6 — Gravemente enfermo/a',
    7: '7 — Extremadamente enfermo/a'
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
    if (val === null || val === undefined || val === '' || Number.isNaN(Number(val))) return '—';
    const d = decimals === undefined ? 2 : decimals;
    return Number(val).toFixed(d).replace('.', ',');
  }

  function formatPct(ratio) {
    if (ratio === null || ratio === undefined || Number.isNaN(Number(ratio))) return '—';
    return Math.round(Number(ratio) * 100) + ' %';
  }

  function formatDateAR(iso) {
    if (!iso) return 'Sin fecha';
    const s = String(iso).slice(0, 10);
    const parts = s.split('-');
    if (parts.length === 3) return parts[2] + '/' + parts[1] + '/' + parts[0];
    return s;
  }

  function parseFlexibleNumber(str) {
    if (typeof str === 'number') return Number.isFinite(str) ? str : null;
    if (str === null || str === undefined) return null;
    const clean = String(str).trim().replace(',', '.');
    if (clean === '') return null;
    const n = Number(clean);
    return Number.isFinite(n) ? n : null;
  }

  function getNums(scaleResp, start, end) {
    const out = [];
    if (!scaleResp) return out;
    for (let i = start; i <= end; i++) {
      const v = scaleResp['i' + i];
      if (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v))) {
        out.push(Number(v));
      }
    }
    return out;
  }

  function sum(arr) { return arr.reduce((a, b) => a + b, 0); }
  function avg(arr) { return arr.length ? sum(arr) / arr.length : null; }
  function countGe(arr, threshold) { return arr.filter(x => x >= threshold).length; }

  function scoreBaarsInfancia(resp) {
    const inat = getNums(resp, 1, 9);
    const hip  = getNums(resp, 10, 14);
    const imp  = getNums(resp, 15, 18);
    const hi   = getNums(resp, 10, 18);
    const tot  = getNums(resp, 1, 18);
    return {
      scaleType: 'baars_infancia',
      answered: tot.length,
      totalItems: 18,
      inat: { sum: sum(inat), avg: avg(inat), count3: countGe(inat, 3), n: inat.length, max: 36 },
      hip:  { sum: sum(hip),  avg: avg(hip),  count3: countGe(hip, 3),  n: hip.length,  max: 20 },
      imp:  { sum: sum(imp),  avg: avg(imp),  count3: countGe(imp, 3),  n: imp.length,  max: 16 },
      hi:   { sum: sum(hi),   avg: avg(hi),   count3: countGe(hi, 3),   n: hi.length,   max: 36 },
      total:{ sum: sum(tot),  avg: avg(tot),  count3: countGe(tot, 3),  n: tot.length,  max: 72 },
      criterioB: countGe(tot, 3) >= 3 ? 'Varios síntomas reportados (Criterio B)' : 'Pocos síntomas en autorreporte',
      ambitos: (resp && resp.ambitos) || 'Sin especificar'
    };
  }

  function scoreBaarsActual(resp) {
    const inat = getNums(resp, 1, 9);
    const hip  = getNums(resp, 10, 14);
    const imp  = getNums(resp, 15, 18);
    const hi   = getNums(resp, 10, 18);
    const tot  = getNums(resp, 1, 18);
    const sct  = getNums(resp, 19, 27);
    const cInat = countGe(inat, 3);
    const cHi   = countGe(hi, 3);
    let pres = 'Bajo umbral categórico DSM-5-TR';
    if (inat.length === 0 && hi.length === 0) pres = 'Sin datos';
    else if (cInat >= 5 && cHi >= 5) pres = 'Presentación combinada (≥5 Inat. y ≥5 Hip-Imp.)';
    else if (cInat >= 5) pres = 'Predominante con falta de atención (≥5)';
    else if (cHi >= 5) pres = 'Predominante hiperactiva/impulsiva (≥5)';

    return {
      scaleType: 'baars_actual',
      answered: tot.length + sct.length,
      totalItems: 27,
      inat: { sum: sum(inat), avg: avg(inat), count3: cInat, n: inat.length, max: 36, pct: inat.length ? (sum(inat) - inat.length) / (inat.length * 3) : 0, dsm5: cInat >= 5, dsm4: cInat >= 6 },
      hip:  { sum: sum(hip),  avg: avg(hip),  count3: countGe(hip, 3), n: hip.length, max: 20 },
      imp:  { sum: sum(imp),  avg: avg(imp),  count3: countGe(imp, 3), n: imp.length, max: 16 },
      hi:   { sum: sum(hi),   avg: avg(hi),   count3: cHi,   n: hi.length,  max: 36, pct: hi.length ? (sum(hi) - hi.length) / (hi.length * 3) : 0, dsm5: cHi >= 5, dsm4: cHi >= 6 },
      total:{ sum: sum(tot),  avg: avg(tot),  count3: countGe(tot, 3), n: tot.length, max: 72 },
      sct:  { sum: sum(sct),  avg: avg(sct),  count3: countGe(sct, 3), n: sct.length, max: 36, pct: sct.length ? (sum(sct) - sct.length) / (sct.length * 3) : 0 },
      presentacionDSM5: pres,
      ambitos: (resp && resp.ambitos) || 'Sin especificar'
    };
  }

  function scoreBdefs(resp) {
    const dims = [
      { key: 'tiempo',     label: 'Manejo del tiempo',          short: 'Tiempo',       start: 1,  end: 21 },
      { key: 'org',        label: 'Organización y resolución',  short: 'Organización', start: 22, end: 45 },
      { key: 'autocontrol',label: 'Autocontrol / Freno',        short: 'Autocontrol',  start: 46, end: 64 },
      { key: 'motivacion', label: 'Automotivación',             short: 'Motivación',   start: 65, end: 76 },
      { key: 'emocion',    label: 'Autorregulación emocional',  short: 'Emociones',    start: 77, end: 89 }
    ];
    const results = dims.map(d => {
      const vals = getNums(resp, d.start, d.end);
      const a = avg(vals);
      return {
        ...d,
        n: vals.length,
        totalItems: d.end - d.start + 1,
        sum: sum(vals),
        avg: a,
        count3: countGe(vals, 3),
        pct: a !== null ? (a - 1) / 3 : 0
      };
    });
    const all = getNums(resp, 1, 89);
    const aAll = avg(all);
    return {
      scaleType: 'bdefs_lf',
      answered: all.length,
      totalItems: 89,
      dimensions: results,
      total: {
        sum: sum(all),
        avg: aAll,
        count3: countGe(all, 3),
        pct: aAll !== null ? (aAll - 1) / 3 : 0
      },
      ambitos: (resp && resp.ambitos) || 'Sin especificar'
    };
  }

  function scoreBfis(resp) {
    const domains = [];
    const numericVals = [];
    let noCount = 0;
    for (let i = 1; i <= 15; i++) {
      const raw = resp ? resp['i' + i] : undefined;
      if (raw === 'NO') {
        noCount++;
        domains.push({ num: i, label: BFIS_LABELS[i - 1], raw: 'NO', val: null });
      } else if (raw !== undefined && raw !== null && raw !== '' && !Number.isNaN(Number(raw))) {
        const n = Number(raw);
        numericVals.push(n);
        domains.push({ num: i, label: BFIS_LABELS[i - 1], raw: n, val: n });
      } else {
        domains.push({ num: i, label: BFIS_LABELS[i - 1], raw: null, val: null });
      }
    }
    const meanVal = avg(numericVals);
    const rel = countGe(numericVals, 5);
    const sev = countGe(numericVals, 7);
    let worst = null;
    domains.forEach(d => {
      if (d.val !== null && (!worst || d.val > worst.val)) worst = d;
    });
    return {
      scaleType: 'bfis_lf',
      answered: numericVals.length + noCount,
      applicable: numericVals.length,
      noCount: noCount,
      totalItems: 15,
      mean: meanVal,
      relevantCount: rel,
      relevantPct: numericVals.length ? rel / numericVals.length : 0,
      severeCount: sev,
      worst: worst,
      domains: domains
    };
  }

  function scoreAci(resp) {
    const coreIdx = [3, 4, 5, 7, 8, 9, 10, 12, 13, 15];
    const all = getNums(resp, 1, 16);
    const core = [];
    coreIdx.forEach(i => {
      const v = resp ? resp['i' + i] : undefined;
      if (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v))) core.push(Number(v));
    });
    const avgCore = avg(core);
    let nivel = 'Sin datos';
    if (avgCore !== null) {
      if (avgCore >= 2.0) nivel = 'Elevación marcada de rasgos CDS (media núcleo ≥2,00)';
      else if (avgCore >= 1.2) nivel = 'Elevación moderada de rasgos CDS (1,20–1,99)';
      else nivel = 'Nivel bajo de desconexión cognitiva (<1,20)';
    }
    return {
      scaleType: 'aci_cds',
      answered: all.length,
      totalItems: 16,
      total: { sum: sum(all), avg: avg(all), count2: countGe(all, 2), pct: all.length ? sum(all) / 48 : 0 },
      core10:{ sum: sum(core), avg: avgCore, count2: countGe(core, 2), n: core.length, pct: core.length ? sum(core) / 30 : 0 },
      nivel: nivel
    };
  }

  function scorePhq9(resp) {
    const vals = getNums(resp, 1, 9);
    const total = sum(vals);
    const item9 = (resp && resp.i9 !== undefined && resp.i9 !== '') ? Number(resp.i9) : null;
    let cat = 'Sin datos';
    if (vals.length > 0) {
      if (total >= 20) cat = 'Severa (20–27)';
      else if (total >= 15) cat = 'Moderadamente severa (15–19)';
      else if (total >= 10) cat = 'Moderada (10–14)';
      else if (total >= 5) cat = 'Leve (5–9)';
      else cat = 'Mínima (0–4)';
    }
    return {
      scaleType: 'phq9',
      answered: vals.length,
      totalItems: 9,
      sum: total,
      pct: vals.length ? total / 27 : 0,
      categoria: cat,
      positivo: vals.length > 0 && total >= 10,
      item9: item9,
      alertaSeguridad: item9 !== null && item9 >= 1,
      impacto: (resp && resp.impacto) || 'Sin especificar'
    };
  }

  function scoreGad7(resp) {
    const vals = getNums(resp, 1, 7);
    const total = sum(vals);
    let cat = 'Sin datos';
    if (vals.length > 0) {
      if (total >= 15) cat = 'Severa (15–21)';
      else if (total >= 10) cat = 'Moderada (10–14)';
      else if (total >= 5) cat = 'Leve (5–9)';
      else cat = 'Mínima (0–4)';
    }
    return {
      scaleType: 'gad7',
      answered: vals.length,
      totalItems: 7,
      sum: total,
      pct: vals.length ? total / 21 : 0,
      categoria: cat,
      positivo: vals.length > 0 && total >= 10
    };
  }

  function scoreMdq(resp) {
    let yes = 0, answered = 0, actPos = 0, actNeg = 0;
    const posIdx = [3, 4, 8, 9];
    const negIdx = [1, 2, 6, 7, 12, 13];
    for (let i = 1; i <= 13; i++) {
      const v = resp ? resp['i' + i] : undefined;
      if (v === 'Sí' || v === 'No') {
        answered++;
        if (v === 'Sí') {
          yes++;
          if (posIdx.includes(i)) actPos++;
          if (negIdx.includes(i)) actNeg++;
        }
      }
    }
    const p2 = resp ? resp.p2 : '';
    const p3 = resp ? resp.p3 : '';
    const p4 = resp ? resp.p4 : '';
    const p5 = resp ? resp.p5 : '';
    const crit3 = (p3 === 'Problema moderado' || p3 === 'Problema serio');
    let resultado = 'Sin datos';
    if (answered > 0) {
      if (yes >= 7 && p2 === 'Sí' && crit3) resultado = 'POSITIVO (3 criterios)';
      else if (yes >= 7 && p2 === 'Sí') resultado = 'Parcial (≥7 + P2; revisar TB-II)';
      else resultado = 'Negativo';
    }
    return {
      scaleType: 'mdq',
      answered: answered,
      totalItems: 13,
      yesCount: yes,
      pct: answered ? yes / 13 : 0,
      actPos: actPos,
      actNeg: actNeg,
      p2: p2 || 'Sin responder',
      p3: p3 || 'Sin responder',
      p4: p4 || 'Sin responder',
      p5: p5 || 'Sin responder',
      resultado: resultado,
      positivo: resultado === 'POSITIVO (3 criterios)'
    };
  }

  function scoreIsi(resp) {
    const vals = getNums(resp, 1, 7);
    const total = sum(vals);
    let cat = 'Sin datos';
    if (vals.length > 0) {
      if (total >= 22) cat = 'Insomnio clínico grave (22–28)';
      else if (total >= 15) cat = 'Insomnio clínico moderado (15–21)';
      else if (total >= 8) cat = 'Insomnio subumbral (8–14)';
      else cat = 'Sin insomnio clínico (0–7)';
    }
    return {
      scaleType: 'isi',
      answered: vals.length,
      totalItems: 7,
      sum: total,
      pct: vals.length ? total / 28 : 0,
      categoria: cat,
      clinico: vals.length > 0 && total >= 15,
      tamizaje: vals.length > 0 && total >= 10
    };
  }

  function scoreScale(scaleId, scaleResp) {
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
    const out = {};
    const resp = (submission && submission.respuestas) || {};
    Object.keys(resp).forEach(sid => {
      const sc = scoreScale(sid, resp[sid]);
      if (sc) out[sid] = sc;
    });
    return out;
  }

  /**
   * Compara una evaluación del paciente contra una evaluación de un allegado.
   */
  function comparePatientVsInformant(pacSub, infSub) {
    const pS = scoreSubmission(pacSub);
    const iS = scoreSubmission(infSub);
    const rows = [];

    if (pS.baars_infancia && iS.baars_infancia_allegado) {
      rows.push({ group: 'BAARS-IV Infancia', label: 'Inatención (síntomas ≥3)', max: 9, pac: pS.baars_infancia.inat.count3, inf: iS.baars_infancia_allegado.inat.count3 });
      rows.push({ group: 'BAARS-IV Infancia', label: 'Hiperactividad-Impulsividad (≥3)', max: 9, pac: pS.baars_infancia.hi.count3, inf: iS.baars_infancia_allegado.hi.count3 });
    }
    if (pS.baars_actual && iS.baars_actual_allegado) {
      rows.push({ group: 'BAARS-IV Actual', label: 'Inatención actual (síntomas ≥3)', max: 9, pac: pS.baars_actual.inat.count3, inf: iS.baars_actual_allegado.inat.count3 });
      rows.push({ group: 'BAARS-IV Actual', label: 'Hip-Imp actual (síntomas ≥3)', max: 9, pac: pS.baars_actual.hi.count3, inf: iS.baars_actual_allegado.hi.count3 });
      rows.push({ group: 'BAARS-IV Actual', label: 'SCT / Ritmo cognitivo (≥3)', max: 9, pac: pS.baars_actual.sct.count3, inf: iS.baars_actual_allegado.sct.count3 });
    }
    if (pS.bdefs_lf && iS.bdefs_lf_allegado) {
      pS.bdefs_lf.dimensions.forEach((d, idx) => {
        const dInf = iS.bdefs_lf_allegado.dimensions[idx];
        rows.push({ group: 'BDEFS-LF (media 1–4)', label: d.label, max: 4, pac: Number(d.avg || 0), inf: Number(dInf.avg || 0), isDecimal: true });
      });
    }
    if (pS.bfis_lf && iS.bfis_lf_allegado) {
      rows.push({ group: 'BFIS-LF (media 0–9)', label: 'Deterioro funcional medio', max: 9, pac: Number(pS.bfis_lf.mean || 0), inf: Number(iS.bfis_lf_allegado.mean || 0), isDecimal: true });
    }
    return rows.map(r => ({ ...r, delta: r.pac - r.inf }));
  }

  /**
   * Construye series longitudinales ordenadas por fecha para un paciente.
   */
  function buildLongitudinalSeries(submissions, cgiEntries, metricKey) {
    const pts = [];
    if (metricKey === 'cgi_s' || metricKey === 'cgi_i') {
      (cgiEntries || []).forEach(e => {
        const val = Number(e[metricKey]);
        if (!Number.isNaN(val) && val > 0) {
          pts.push({ date: String(e.fecha || e.creado_en).slice(0, 10), val: val, note: e.notas || '' });
        }
      });
    } else {
      (submissions || []).filter(s => s.rol === 'Paciente' && s.fecha_envio).forEach(sub => {
        const sc = scoreSubmission(sub);
        let val = null;
        if (metricKey === 'baars_inat' && sc.baars_actual) val = sc.baars_actual.inat.sum;
        if (metricKey === 'baars_hi' && sc.baars_actual)   val = sc.baars_actual.hi.sum;
        if (metricKey === 'baars_sct' && sc.baars_actual)  val = sc.baars_actual.sct.sum;
        if (metricKey === 'bdefs_total' && sc.bdefs_lf)    val = sc.bdefs_lf.total.sum;
        if (metricKey === 'bfis_mean' && sc.bfis_lf && sc.bfis_lf.mean !== null) val = Number(sc.bfis_lf.mean.toFixed(2));
        if (metricKey === 'aci_core' && sc.aci_cds)        val = sc.aci_cds.core10.sum;
        if (metricKey === 'gad7' && sc.gad7)               val = sc.gad7.sum;
        if (metricKey === 'isi' && sc.isi)                 val = sc.isi.sum;
        if (metricKey === 'phq9' && sc.phq9)               val = sc.phq9.sum;
        if (val !== null) {
          pts.push({ date: String(sub.fecha_envio).slice(0, 10), val: val, token: sub.token });
        }
      });
    }
    return pts.sort((a, b) => a.date.localeCompare(b.date));
  }

  // ===========================================================================
  // GRÁFICOS SVG NATIVOS (RESPONSIVOS Y LISTOS PARA IMPRESIÓN / PDF)
  // ===========================================================================
  function escXml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function svgClusteredBars(items, maxVal, labelsSeries, colors) {
    // items: [{ label, a, b, isDecimal }]
    const W = 460, rowH = 54, topPad = 24, leftPad = 148, rightPad = 42, bottomPad = 30;
    const H = topPad + items.length * rowH + bottomPad;
    const chartW = W - leftPad - rightPad;
    const cA = (colors && colors[0]) || '#94A3B8';
    const cB = (colors && colors[1]) || '#1E3A5F';

    let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img">`;
    // Grid lines
    const steps = maxVal <= 9 ? [0, Math.round(maxVal / 2), maxVal] : [0, Math.round(maxVal / 2), maxVal];
    steps.forEach(s => {
      const x = leftPad + (s / maxVal) * chartW;
      svg += `<line x1="${x}" y1="${topPad - 6}" x2="${x}" y2="${H - bottomPad}" stroke="currentColor" stroke-opacity="0.12" stroke-dasharray="3,3"/>`;
      svg += `<text x="${x}" y="${H - bottomPad + 14}" font-size="10" fill="currentColor" opacity="0.6" text-anchor="middle">${s}</text>`;
    });

    items.forEach((it, idx) => {
      const yBase = topPad + idx * rowH;
      const wA = Math.max(0, Math.min(1, (it.a || 0) / maxVal)) * chartW;
      const wB = Math.max(0, Math.min(1, (it.b || 0) / maxVal)) * chartW;
      const tA = it.isDecimal ? formatNum(it.a, 1) : String(it.a ?? 0);
      const tB = it.isDecimal ? formatNum(it.b, 1) : String(it.b ?? 0);

      svg += `<text x="${leftPad - 8}" y="${yBase + 22}" font-size="11" font-weight="600" fill="currentColor" text-anchor="end">${escXml(it.label)}</text>`;
      svg += `<rect x="${leftPad}" y="${yBase + 4}" width="${wA}" height="15" rx="3" fill="${cA}"/>`;
      svg += `<text x="${leftPad + wA + 5}" y="${yBase + 15}" font-size="10" fill="currentColor" opacity="0.8">${tA}</text>`;
      svg += `<rect x="${leftPad}" y="${yBase + 23}" width="${wB}" height="15" rx="3" fill="${cB}"/>`;
      svg += `<text x="${leftPad + wB + 5}" y="${yBase + 34}" font-size="10" font-weight="700" fill="currentColor">${tB}</text>`;
    });

    // Legend
    svg += `<rect x="${leftPad}" y="4" width="11" height="11" rx="2" fill="${cA}"/>`;
    svg += `<text x="${leftPad + 15}" y="13" font-size="10" fill="currentColor" opacity="0.8">${escXml(labelsSeries[0])}</text>`;
    svg += `<rect x="${leftPad + 145}" y="4" width="11" height="11" rx="2" fill="${cB}"/>`;
    svg += `<text x="${leftPad + 160}" y="13" font-size="10" font-weight="600" fill="currentColor">${escXml(labelsSeries[1])}</text>`;
    svg += `</svg>`;
    return svg;
  }

  function svgRadar(axes) {
    // axes: [{ label, pct (0..1) }]
    const W = 380, H = 290, cx = 190, cy = 148, R = 96;
    const n = axes.length;
    let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img">`;

    [0.25, 0.5, 0.75, 1.0].forEach(lvl => {
      const pts = axes.map((_, i) => {
        const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
        return `${(cx + Math.cos(ang) * R * lvl).toFixed(1)},${(cy + Math.sin(ang) * R * lvl).toFixed(1)}`;
      }).join(' ');
      svg += `<polygon points="${pts}" fill="none" stroke="currentColor" stroke-opacity="0.14"/>`;
    });

    axes.forEach((ax, i) => {
      const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
      const x2 = cx + Math.cos(ang) * R;
      const y2 = cy + Math.sin(ang) * R;
      svg += `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="currentColor" stroke-opacity="0.14"/>`;
      const lx = cx + Math.cos(ang) * (R + 24);
      const ly = cy + Math.sin(ang) * (R + 20);
      const anchor = Math.abs(Math.cos(ang)) < 0.2 ? 'middle' : (Math.cos(ang) > 0 ? 'start' : 'end');
      svg += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="10.5" font-weight="600" fill="currentColor" text-anchor="${anchor}">${escXml(ax.label)}</text>`;
      svg += `<text x="${lx.toFixed(1)}" y="${(ly + 12).toFixed(1)}" font-size="9.5" fill="currentColor" opacity="0.7" text-anchor="${anchor}">${formatPct(ax.pct)}</text>`;
    });

    const dataPts = axes.map((ax, i) => {
      const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
      const r = Math.max(0.05, Math.min(1, ax.pct || 0)) * R;
      return `${(cx + Math.cos(ang) * r).toFixed(1)},${(cy + Math.sin(ang) * r).toFixed(1)}`;
    }).join(' ');
    svg += `<polygon points="${dataPts}" fill="#2563EB" fill-opacity="0.22" stroke="#1E3A5F" stroke-width="2.2"/>`;
    axes.forEach((ax, i) => {
      const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
      const r = Math.max(0.05, Math.min(1, ax.pct || 0)) * R;
      svg += `<circle cx="${(cx + Math.cos(ang) * r).toFixed(1)}" cy="${(cy + Math.sin(ang) * r).toFixed(1)}" r="3.5" fill="#1E3A5F"/>`;
    });
    svg += `</svg>`;
    return svg;
  }

  function svgHorizontalBars(items, maxVal, colorHex, suffix) {
    // items: [{ label, val, textVal }]
    const W = 480, rowH = 26, topPad = 10, leftPad = 156, rightPad = 48, bottomPad = 24;
    const H = topPad + items.length * rowH + bottomPad;
    const chartW = W - leftPad - rightPad;
    const fill = colorHex || '#0F766E';
    let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img">`;

    [0, maxVal / 2, maxVal].forEach(tick => {
      const x = leftPad + (tick / maxVal) * chartW;
      svg += `<line x1="${x}" y1="${topPad}" x2="${x}" y2="${H - bottomPad}" stroke="currentColor" stroke-opacity="0.1" stroke-dasharray="2,3"/>`;
      svg += `<text x="${x}" y="${H - 8}" font-size="9.5" fill="currentColor" opacity="0.6" text-anchor="middle">${suffix === '%' ? Math.round(tick * 100) + '%' : formatNum(tick, tick % 1 === 0 ? 0 : 1)}</text>`;
    });

    items.forEach((it, idx) => {
      const y = topPad + idx * rowH;
      const w = Math.max(0, Math.min(1, (it.val || 0) / maxVal)) * chartW;
      const barColor = it.color || fill;
      svg += `<text x="${leftPad - 8}" y="${y + 15}" font-size="10.5" fill="currentColor" text-anchor="end">${escXml(it.label)}</text>`;
      svg += `<rect x="${leftPad}" y="${y + 4}" width="${chartW}" height="15" rx="3" fill="currentColor" fill-opacity="0.06"/>`;
      svg += `<rect x="${leftPad}" y="${y + 4}" width="${w}" height="15" rx="3" fill="${barColor}"/>`;
      const disp = it.textVal !== undefined ? it.textVal : (suffix === '%' ? formatPct(it.val) : formatNum(it.val, 0));
      svg += `<text x="${leftPad + w + 5}" y="${y + 15}" font-size="10" font-weight="700" fill="currentColor">${escXml(disp)}</text>`;
    });
    svg += `</svg>`;
    return svg;
  }

  function svgLineChart(points, maxVal, unitLabel) {
    const W = 560, H = 220, padL = 48, padR = 26, padT = 22, padB = 42;
    const cw = W - padL - padR, ch = H - padT - padB;
    let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img">`;
    if (!points || points.length === 0) {
      svg += `<text x="${W / 2}" y="${H / 2}" font-size="12" fill="currentColor" opacity="0.6" text-anchor="middle">Sin evaluaciones registradas para esta métrica.</text></svg>`;
      return svg;
    }

    const yMax = Math.max(maxVal || 10, ...points.map(p => p.val));
    [0, 0.5, 1].forEach(r => {
      const y = padT + ch * (1 - r);
      const lbl = formatNum(yMax * r, yMax <= 10 ? 1 : 0);
      svg += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.12" stroke-dasharray="3,3"/>`;
      svg += `<text x="${padL - 8}" y="${y + 4}" font-size="10" fill="currentColor" opacity="0.65" text-anchor="end">${lbl}</text>`;
    });

    const coords = points.map((p, idx) => {
      const x = points.length === 1 ? padL + cw / 2 : padL + (idx / (points.length - 1)) * cw;
      const y = padT + ch * (1 - Math.min(1, p.val / yMax));
      return { ...p, x, y };
    });

    if (coords.length > 1) {
      const d = coords.map((c, i) => (i === 0 ? 'M' : 'L') + c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ');
      svg += `<path d="${d}" fill="none" stroke="#0F766E" stroke-width="2.5"/>`;
    }

    coords.forEach(c => {
      svg += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="#1E3A5F" stroke="#FFFFFF" stroke-width="1.5"/>`;
      svg += `<text x="${c.x.toFixed(1)}" y="${(c.y - 9).toFixed(1)}" font-size="10.5" font-weight="700" fill="currentColor" text-anchor="middle">${formatNum(c.val, c.val % 1 === 0 ? 0 : 1)}</text>`;
      svg += `<text x="${c.x.toFixed(1)}" y="${H - 16}" font-size="9.5" fill="currentColor" opacity="0.7" text-anchor="middle">${formatDateAR(c.date)}</text>`;
    });

    if (unitLabel) {
      svg += `<text x="${padL}" y="12" font-size="10" fill="currentColor" opacity="0.7">${escXml(unitLabel)}</text>`;
    }
    svg += `</svg>`;
    return svg;
  }

  return {
    BFIS_LABELS,
    CGI_S_LABELS,
    CGI_I_LABELS,
    formatNum,
    formatPct,
    formatDateAR,
    parseFlexibleNumber,
    scoreScale,
    scoreSubmission,
    comparePatientVsInformant,
    buildLongitudinalSeries,
    svgClusteredBars,
    svgRadar,
    svgHorizontalBars,
    svgLineChart
  };
})();
