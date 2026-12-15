/**
 * Escalas Clínicas — Motor de Gráficos SVG Nativos (v1.4.0)
 * - Paleta adaptativa suavizada por variables CSS (claro papel mate, oscuro pizarra e impresión).
 * - Barras verticales y horizontales agrupadas multi-informante (Paciente + todos los allegados).
 */
window.AppCharts = (function () {
  'use strict';

  const PARTICIPANT_VARS = ['var(--ch-p0)', 'var(--ch-p1)', 'var(--ch-p2)', 'var(--ch-p3)', 'var(--ch-p4)', 'var(--ch-p5)', 'var(--ch-p6)'];
  function escXml(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function getParticipantColor(idx) { return PARTICIPANT_VARS[idx % PARTICIPANT_VARS.length]; }

  function resolveColor(c) {
    if (!c) return 'var(--ch-p0)';
    if (c === 'ok') return 'var(--ch-ok)';
    if (c === 'warn') return 'var(--ch-warn)';
    if (c === 'alert') return 'var(--ch-alert)';
    if (c === 'muted') return 'var(--ch-muted)';
    return c;
  }

  function svgGroupedVerticalBars(categories, series, options) {
    const opts = options || {}, maxVal = opts.maxVal || 9, cutoffs = opts.cutoffs || [], yUnit = opts.yUnit || '';
    const activeSeries = (series || []).filter(Boolean);
    const showLegend = !!opts.showLegend && activeSeries.length > 1;
    const w = 560, h = (opts.height || 230) + (showLegend ? 20 : 0), padL = 42, padR = 16, padT = showLegend ? 42 : 26, padB = 46;
    const plotW = w - padL - padR, plotH = h - padT - padB;
    const nCat = Math.max(1, categories.length), nSer = Math.max(1, activeSeries.length);
    const groupW = plotW / nCat;

    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico de columnas verticales" style="width:100%;height:auto;display:block;">`;

    if (showLegend) {
      let lx = padL;
      activeSeries.forEach(ser => {
        const col = getParticipantColor(ser.idx);
        svg += `<rect x="${lx}" y="8" width="10" height="10" rx="2" fill="${col}"/>`;
        svg += `<text x="${lx + 14}" y="17" font-size="10.2" font-weight="700" fill="currentColor">${escXml(ser.label)}</text>`;
        lx += Math.max(76, String(ser.label || '').length * 6.8 + 26);
      });
    }

    for (let s = 0; s <= 4; s++) {
      const val = (maxVal / 4) * s, y = padT + plotH - (val / maxVal) * plotH;
      svg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="${s === 0 ? '0.26' : '0.1'}" stroke-width="1"/>`;
      svg += `<text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="currentColor" opacity="0.68">${escXml((Number.isInteger(val) ? String(val) : val.toFixed(1).replace('.', ',')) + yUnit)}</text>`;
    }

    if (!activeSeries.length) {
      return svg + `<text x="${w / 2}" y="${padT + plotH / 2}" text-anchor="middle" font-size="11.5" fill="currentColor" opacity="0.6">Seleccioná al menos un participante para visualizar el gráfico</text></svg>`;
    }

    const gap = nSer > 3 ? 3 : 5;
    const usableW = Math.min(groupW * 0.78, nSer * 38 + (nSer - 1) * gap);
    const barW = Math.max(10, Math.min(38, (usableW - gap * (nSer - 1)) / nSer));
    const totalBarsW = nSer * barW + (nSer - 1) * gap;

    categories.forEach((cat, cIdx) => {
      const cx = padL + cIdx * groupW + groupW / 2;
      const startX = cx - totalBarsW / 2;
      activeSeries.forEach((ser, sIdx) => {
        const rawVal = ser.values[cIdx], bx = startX + sIdx * (barW + gap);
        if (rawVal === null || rawVal === undefined) {
          svg += `<text x="${(bx + barW / 2).toFixed(1)}" y="${(padT + plotH - 6).toFixed(1)}" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.45">—</text>`;
        } else {
          const v = Math.max(0, Math.min(maxVal, Number(rawVal))), bh = (v / maxVal) * plotH, by = padT + plotH - bh;
          const col = ser.barColors && ser.barColors[cIdx] ? resolveColor(ser.barColors[cIdx]) : getParticipantColor(ser.idx);
          const lbl = ser.valLabels && ser.valLabels[cIdx] !== undefined ? ser.valLabels[cIdx] : String(rawVal).replace('.', ',');
          svg += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, bh).toFixed(1)}" rx="3" fill="${col}"/>`;
          svg += `<text x="${(bx + barW / 2).toFixed(1)}" y="${(by - 4).toFixed(1)}" text-anchor="middle" font-size="${nSer > 3 ? '9.2' : '10.2'}" font-weight="700" fill="currentColor">${escXml(lbl)}</text>`;
        }
      });
      String(cat.label || '').split('\n').forEach((ln, li) => {
        svg += `<text x="${cx.toFixed(1)}" y="${(padT + plotH + 15 + li * 13).toFixed(1)}" text-anchor="middle" font-size="10.2" font-weight="600" fill="currentColor" opacity="0.88">${escXml(ln)}</text>`;
      });
    });

    cutoffs.forEach(c => {
      if (c.value === undefined || c.value > maxVal) return;
      const cy = padT + plotH - (c.value / maxVal) * plotH, col = resolveColor(c.color || 'warn');
      svg += `<line x1="${padL}" y1="${cy.toFixed(1)}" x2="${w - padR}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="1.4" stroke-dasharray="5 4"/>`;
      if (c.label) svg += `<text x="${w - padR}" y="${(cy - 4).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="${col}">${escXml(c.label)}</text>`;
    });

    return svg + '</svg>';
  }

  function svgVerticalBars(items, options) {
    const opts = options || {};
    const cats = items.map(it => ({ label: it.label }));
    const ser = [{ idx: 0, label: '', values: items.map(it => it.v1), valLabels: items.map(it => it.valLabel1 !== undefined ? it.valLabel1 : String(it.v1)), barColors: items.map(it => it.color || 'var(--ch-p0)') }];
    return svgGroupedVerticalBars(cats, ser, opts);
  }

  function svgGroupedHorizontalBars(categories, series, maxVal, options) {
    const opts = options || {};
    const cutoffs = opts.cutoffs !== undefined ? opts.cutoffs : [{ value: 5, label: 'Mod. (5)', color: 'warn' }, { value: 7, label: 'Grave (7)', color: 'alert' }];
    const activeSeries = (series || []).filter(Boolean);
    const showLegend = !!opts.showLegend && activeSeries.length > 1;
    const nSer = Math.max(1, activeSeries.length);
    const barH = nSer === 1 ? 12 : (nSer === 2 ? 9.5 : 8);
    const barGap = nSer === 1 ? 0 : 2.5;
    const rowH = Math.max(24, nSer * (barH + barGap) + 9);
    const padL = 178, padR = 46, padT = (cutoffs.length ? 22 : 10) + (showLegend ? 20 : 0), w = 560;
    const h = padT + categories.length * rowH + 12, plotW = w - padL - padR;

    if (!activeSeries.length) {
      return `<svg viewBox="0 0 ${w} 80" style="width:100%;height:auto;display:block;"><text x="${w/2}" y="44" text-anchor="middle" font-size="11.5" fill="currentColor" opacity="0.6">Seleccioná al menos un participante para visualizar el gráfico</text></svg>`;
    }

    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico horizontal" style="width:100%;height:auto;display:block;">`;
    if (showLegend) {
      let lx = padL;
      activeSeries.forEach(ser => {
        svg += `<rect x="${lx}" y="6" width="10" height="10" rx="2" fill="${getParticipantColor(ser.idx)}"/>`;
        svg += `<text x="${lx + 14}" y="15" font-size="10" font-weight="700" fill="currentColor">${escXml(ser.label)}</text>`;
        lx += Math.max(76, String(ser.label || '').length * 6.8 + 26);
      });
    }
    const cutTop = showLegend ? 24 : 4;
    cutoffs.forEach(c => {
      if (c.value === undefined || c.value > maxVal) return;
      const cx = padL + (c.value / maxVal) * plotW, col = resolveColor(c.color || 'warn');
      svg += `<line x1="${cx.toFixed(1)}" y1="${padT - 6}" x2="${cx.toFixed(1)}" y2="${h - 8}" stroke="${col}" stroke-width="1.3" stroke-dasharray="4 3"/>`;
      svg += `<text x="${cx.toFixed(1)}" y="${cutTop + 10}" text-anchor="middle" font-size="9.4" font-weight="700" fill="${col}">${escXml(c.label)}</text>`;
    });

    categories.forEach((cat, cIdx) => {
      const yTop = padT + cIdx * rowH, midY = yTop + (nSer * (barH + barGap)) / 2 + 3;
      svg += `<text x="${padL - 8}" y="${midY.toFixed(1)}" text-anchor="end" font-size="10.4" fill="currentColor">${escXml(cat.label)}</text>`;
      if (nSer > 1) svg += `<line x1="8" y1="${(yTop + rowH - 3).toFixed(1)}" x2="${w - 8}" y2="${(yTop + rowH - 3).toFixed(1)}" stroke="currentColor" stroke-opacity="0.07"/>`;
      activeSeries.forEach((ser, sIdx) => {
        const by = yTop + 3 + sIdx * (barH + barGap), val = ser.values[cIdx], isNo = ser.isNo && ser.isNo[cIdx];
        if (isNo) svg += `<text x="${padL + 5}" y="${(by + barH - 1).toFixed(1)}" font-size="8.8" fill="currentColor" opacity="0.5">NO</text>`;
        else if (val === null || val === undefined) svg += `<text x="${padL + 5}" y="${(by + barH - 1).toFixed(1)}" font-size="8.8" fill="currentColor" opacity="0.45">s/d</text>`;
        else {
          const bw = Math.max(3, (Math.max(0, Math.min(maxVal, Number(val))) / maxVal) * plotW);
          const col = nSer === 1
            ? (opts.singlePalette === 'calm' ? 'var(--ch-p0)' : (Number(val) >= 7 ? 'var(--ch-alert)' : (Number(val) >= 5 ? 'var(--ch-warn)' : 'var(--ch-p0)')))
            : getParticipantColor(ser.idx);
          svg += `<rect x="${padL}" y="${by.toFixed(1)}" width="${plotW}" height="${barH}" rx="2.5" fill="currentColor" fill-opacity="0.06"/>`;
          svg += `<rect x="${padL}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${barH}" rx="2.5" fill="${col}"/>`;
          svg += `<text x="${(padL + bw + 5).toFixed(1)}" y="${(by + barH - 0.5).toFixed(1)}" font-size="${nSer > 2 ? '9' : '10'}" font-weight="700" fill="currentColor">${escXml(String(val).replace('.', ','))}</text>`;
        }
      });
    });

    return svg + '</svg>';
  }

  function svgHorizontalBars(items, maxVal, options) {
    const opts = options || {}, cutoffs = opts.cutoffs || [];
    const rowH = 24, padL = opts.padL || 178, padR = 52, padT = cutoffs.length ? 22 : 10, w = 560, h = padT + items.length * rowH + 10, plotW = w - padL - padR;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico horizontal" style="width:100%;height:auto;display:block;">`;
    cutoffs.forEach(c => {
      if (c.value === undefined || c.value > maxVal) return;
      const cx = padL + (c.value / maxVal) * plotW, col = resolveColor(c.color || 'warn');
      svg += `<line x1="${cx.toFixed(1)}" y1="${padT - 6}" x2="${cx.toFixed(1)}" y2="${h - 6}" stroke="${col}" stroke-width="1.3" stroke-dasharray="4 3"/>`;
      svg += `<text x="${cx.toFixed(1)}" y="13" text-anchor="middle" font-size="9.4" font-weight="700" fill="${col}">${escXml(c.label)}</text>`;
    });
    items.forEach((it, idx) => {
      const y = padT + idx * rowH;
      svg += `<text x="${padL - 8}" y="${y + 14}" text-anchor="end" font-size="10.5" fill="currentColor">${escXml(it.label)}</text>`;
      if (it.isNo) svg += `<text x="${padL + 6}" y="${y + 14}" font-size="9.8" fill="currentColor" opacity="0.52">NO (no corresponde)</text>`;
      else if (it.value === null || it.value === undefined) svg += `<text x="${padL + 6}" y="${y + 14}" font-size="9.8" fill="currentColor" opacity="0.52">Sin dato</text>`;
      else {
        const bw = Math.max(3, (Math.max(0, Math.min(maxVal, Number(it.value))) / maxVal) * plotW);
        const col = resolveColor(it.color || opts.color || 'var(--ch-p0)');
        svg += `<rect x="${padL}" y="${y + 4}" width="${plotW}" height="12" rx="3" fill="currentColor" fill-opacity="0.065"/>`;
        svg += `<rect x="${padL}" y="${y + 4}" width="${bw.toFixed(1)}" height="12" rx="3" fill="${col}"/>`;
        svg += `<text x="${(padL + bw + 6).toFixed(1)}" y="${y + 14}" font-size="10.5" font-weight="700" fill="currentColor">${escXml(it.valLabel !== undefined ? it.valLabel : String(it.value))}</text>`;
      }
    });
    return svg + '</svg>';
  }

  function svgLineChart(points, maxVal, unitLabel, cutoff) {
    const w = 560, h = 215, padL = 42, padR = 24, padT = 22, padB = 34, plotW = w - padL - padR, plotH = h - padT - padB;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Evolución longitudinal" style="width:100%;height:auto;display:block;">`;
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4, val = (maxVal * (4 - i)) / 4;
      svg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.12"/>`;
      svg += `<text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="currentColor" opacity="0.68">${Number.isInteger(val) ? val : val.toFixed(1).replace('.', ',')}</text>`;
    }
    if (cutoff && cutoff.value !== undefined && cutoff.value <= maxVal) {
      const cy = padT + plotH - (cutoff.value / maxVal) * plotH, col = resolveColor(cutoff.color || 'warn');
      svg += `<line x1="${padL}" y1="${cy.toFixed(1)}" x2="${w - padR}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="1.4" stroke-dasharray="5 4"/>`;
      if (cutoff.label) svg += `<text x="${w - padR}" y="${(cy - 4).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="${col}">${escXml(cutoff.label)}</text>`;
    }
    if (!points.length) return svg + `<text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.6">Sin mediciones registradas</text></svg>`;
    const coords = points.map((p, idx) => ({ ...p, x: points.length === 1 ? padL + plotW / 2 : padL + (plotW * idx) / (points.length - 1), y: padT + plotH - (Math.min(maxVal, Math.max(0, p.value)) / maxVal) * plotH }));
    if (coords.length > 1) svg += `<path d="${coords.map((c, i) => (i === 0 ? 'M' : 'L') + c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ')}" fill="none" stroke="var(--ch-p0)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    coords.forEach(c => {
      svg += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="var(--ch-p1)" stroke="var(--surface)" stroke-width="1.6"/>`;
      svg += `<text x="${c.x.toFixed(1)}" y="${(c.y - 9).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">${escXml(String(c.value).replace('.', ',') + (unitLabel || ''))}</text>`;
      svg += `<text x="${c.x.toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">${escXml(c.label)}</text>`;
    });
    return svg + '</svg>';
  }

  return { getParticipantColor, svgGroupedVerticalBars, svgVerticalBars, svgGroupedHorizontalBars, svgHorizontalBars, svgLineChart };
})();
