/**
 * Escalas Clínicas — Motor de Gráficos SVG + Barras HTML Nativas (v1.8.0)
 * - Leyendas multilínea automáticas (sin desborde ni superposición con nombres largos).
 * - Etiquetas de puntos de corte con desplazamiento inteligente anti-colisión (ej. BDEFS-LF 2,0 y 2,5).
 * - Barras nativas HTML/CSS con marcadores de corte para escalas de un puntaje.
 * - Soporte horizontal completo para BDEFS-LF y gráfico multi-curva para BAARS-IV Actual longitudinal.
 */
window.AppCharts = (function () {
  'use strict';

  const PARTICIPANT_VARS = ['var(--ch-p0)', 'var(--ch-p1)', 'var(--ch-p2)', 'var(--ch-p3)', 'var(--ch-p4)', 'var(--ch-p5)', 'var(--ch-p6)'];
  function escXml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function getParticipantColor(idx) { return PARTICIPANT_VARS[idx % PARTICIPANT_VARS.length]; }

  function resolveColor(c) {
    if (!c) return 'var(--ch-p0)';
    if (c === 'ok') return 'var(--ch-ok)';
    if (c === 'warn') return 'var(--ch-warn)';
    if (c === 'alert') return 'var(--ch-alert)';
    if (c === 'muted') return 'var(--ch-muted)';
    return c;
  }

  /**
   * Calcula posiciones de leyenda multilínea dentro del ancho [startX, maxX].
   */
  function layoutLegend(items, startX, maxX, startY) {
    const rowH = 19;
    let x = startX, y = startY || 6, rows = 1;
    const placed = [];
    (items || []).forEach(it => {
      const lbl = String(it.label || '');
      const itemW = Math.max(82, lbl.length * 7.2 + 28);
      if (x > startX && x + itemW > maxX) {
        x = startX;
        y += rowH;
        rows++;
      }
      placed.push({ ...it, x, y });
      x += itemW;
    });
    return { placed, rows, height: rows * rowH + 6 };
  }

  /**
   * Calcula posiciones X y anclaje anti-superposición para etiquetas verticales de puntos de corte
   * en gráficos horizontales (ej. Mod. (2,0) y Marc. (2,5) en BDEFS-LF).
   */
  function layoutHorizontalCutoffs(cutoffs, padL, plotW, maxVal) {
    const valid = (cutoffs || [])
      .filter(c => c && c.value !== undefined && c.value <= maxVal)
      .map(c => ({ ...c, cx: padL + (c.value / maxVal) * plotW }))
      .sort((a, b) => a.cx - b.cx);

    const out = valid.map(c => ({ ...c, tx: c.cx, anchor: 'middle', row: 0 }));
    for (let i = 1; i < out.length; i++) {
      const prev = out[i - 1], cur = out[i];
      const estW = ((String(prev.label || '').length + String(cur.label || '').length) * 3.4) + 12;
      if (cur.cx - prev.cx < estW) {
        if (out.length === 2) {
          prev.tx = prev.cx - 4;
          prev.anchor = 'end';
          cur.tx = cur.cx + 4;
          cur.anchor = 'start';
        } else {
          cur.row = prev.row === 0 ? 1 : 0;
        }
      }
    }
    const maxRow = out.reduce((m, c) => Math.max(m, c.row), 0);
    return { items: out, extraTop: maxRow > 0 ? 15 : 0 };
  }

  function htmlSingleBar(item, maxVal, options) {
    const opts = options || {}, cutoffs = opts.cutoffs || [];
    const val = (item && item.value !== null && item.value !== undefined) ? Number(item.value) : null;
    const pct = val !== null ? Math.max(0, Math.min(100, (val / maxVal) * 100)) : 0;
    const col = resolveColor((item && item.color) || opts.color || 'var(--ch-p0)');
    const valLabel = (item && item.valLabel !== undefined) ? item.valLabel : (val !== null ? `${String(val).replace('.', ',')} / ${maxVal}` : 'Sin dato');

    const cutsHtml = cutoffs
      .filter(c => c && c.value !== undefined && c.value >= 0 && c.value <= maxVal)
      .map(c => {
        const cp = Math.max(2, Math.min(98, (c.value / maxVal) * 100));
        const cCol = resolveColor(c.color || 'warn');
        const alignClass = cp < 16 ? 'is-left' : (cp > 84 ? 'is-right' : '');
        return `<span class="hbar-cut-line" style="left:${cp.toFixed(1)}%;border-color:${cCol};"></span>
                <span class="hbar-cut-lbl ${alignClass}" style="left:${cp.toFixed(1)}%;color:${cCol};">${escXml(c.label)}</span>`;
      }).join('');

    return `
      <div class="hbar-native">
        <div class="hbar-native-top">
          <span class="hbar-native-label">${escXml((item && item.label) || '')}</span>
          <strong class="hbar-native-val">${escXml(valLabel)}</strong>
        </div>
        <div class="hbar-track-wrap ${cutoffs.length ? 'has-cuts' : ''}">
          <div class="hbar-track">
            ${val !== null ? `<div class="hbar-fill" style="width:${Math.max(2, pct).toFixed(1)}%;background:${col};"></div>` : ''}
            ${cutsHtml}
          </div>
        </div>
      </div>`;
  }

  function svgGroupedVerticalBars(categories, series, options) {
    const opts = options || {}, maxVal = opts.maxVal || 9, cutoffs = opts.cutoffs || [], yUnit = opts.yUnit || '';
    const activeSeries = (series || []).filter(Boolean);
    const showLegend = !!opts.showLegend && activeSeries.length > 1;
    const w = 620, padL = 48, padR = 18, padB = 52;
    const leg = showLegend ? layoutLegend(activeSeries.map(s => ({ label: s.label, idx: s.idx })), padL, w - padR, 6) : { placed: [], height: 0 };
    const padT = 26 + leg.height;
    const h = (opts.height || 235) + leg.height;
    const plotW = w - padL - padR, plotH = h - padT - padB;
    const nCat = Math.max(1, categories.length), nSer = Math.max(1, activeSeries.length);
    const groupW = plotW / nCat;

    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico de columnas verticales" style="width:100%;height:auto;display:block;">`;

    if (showLegend) {
      leg.placed.forEach(p => {
        const col = getParticipantColor(p.idx);
        svg += `<rect x="${p.x.toFixed(1)}" y="${p.y}" width="11" height="11" rx="2.5" fill="${col}"/>`;
        svg += `<text x="${(p.x + 15).toFixed(1)}" y="${p.y + 9.5}" font-size="11.5" font-weight="700" fill="currentColor">${escXml(p.label)}</text>`;
      });
    }

    for (let s = 0; s <= 4; s++) {
      const val = (maxVal / 4) * s, y = padT + plotH - (val / maxVal) * plotH;
      svg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="${s === 0 ? '0.26' : '0.1'}" stroke-width="1"/>`;
      svg += `<text x="${padL - 8}" y="${(y + 4.5).toFixed(1)}" text-anchor="end" font-size="11.8" fill="currentColor" opacity="0.72">${escXml((Number.isInteger(val) ? String(val) : val.toFixed(1).replace('.', ',')) + yUnit)}</text>`;
    }

    if (!activeSeries.length) {
      return svg + `<text x="${w / 2}" y="${padT + plotH / 2}" text-anchor="middle" font-size="13" fill="currentColor" opacity="0.6">Seleccioná al menos un participante para visualizar el gráfico</text></svg>`;
    }

    const gap = nSer > 3 ? 4 : 6;
    const usableW = Math.min(groupW * 0.8, nSer * 44 + (nSer - 1) * gap);
    const barW = Math.max(12, Math.min(44, (usableW - gap * (nSer - 1)) / nSer));
    const totalBarsW = nSer * barW + (nSer - 1) * gap;

    categories.forEach((cat, cIdx) => {
      const cx = padL + cIdx * groupW + groupW / 2;
      const startX = cx - totalBarsW / 2;
      activeSeries.forEach((ser, sIdx) => {
        const rawVal = ser.values[cIdx], bx = startX + sIdx * (barW + gap);
        if (rawVal === null || rawVal === undefined) {
          svg += `<text x="${(bx + barW / 2).toFixed(1)}" y="${(padT + plotH - 6).toFixed(1)}" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.45">—</text>`;
        } else {
          const v = Math.max(0, Math.min(maxVal, Number(rawVal))), bh = (v / maxVal) * plotH, by = padT + plotH - bh;
          const col = ser.barColors && ser.barColors[cIdx] ? resolveColor(ser.barColors[cIdx]) : getParticipantColor(ser.idx);
          const lbl = ser.valLabels && ser.valLabels[cIdx] !== undefined ? ser.valLabels[cIdx] : String(rawVal).replace('.', ',');
          svg += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(3, bh).toFixed(1)}" rx="3" fill="${col}"/>`;
          svg += `<text x="${(bx + barW / 2).toFixed(1)}" y="${(by - 5).toFixed(1)}" text-anchor="middle" font-size="${nSer > 3 ? '10.6' : '11.8'}" font-weight="700" fill="currentColor">${escXml(lbl)}</text>`;
        }
      });
      String(cat.label || '').split('\n').forEach((ln, li) => {
        svg += `<text x="${cx.toFixed(1)}" y="${(padT + plotH + 18 + li * 15).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="600" fill="currentColor" opacity="0.9">${escXml(ln)}</text>`;
      });
    });

    cutoffs.forEach(c => {
      if (c.value === undefined || c.value > maxVal) return;
      const cy = padT + plotH - (c.value / maxVal) * plotH, col = resolveColor(c.color || 'warn');
      svg += `<line x1="${padL}" y1="${cy.toFixed(1)}" x2="${w - padR}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
      if (c.label) svg += `<text x="${w - padR}" y="${(cy - 5).toFixed(1)}" text-anchor="end" font-size="11.2" font-weight="700" fill="${col}">${escXml(c.label)}</text>`;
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
    const barH = nSer === 1 ? 15 : (nSer === 2 ? 12 : 10);
    const barGap = nSer === 1 ? 0 : 3;
    const rowH = Math.max(30, nSer * (barH + barGap) + 12);
    const padL = opts.padL || 205, padR = 58, w = 620, plotW = w - padL - padR;

    const leg = showLegend ? layoutLegend(activeSeries.map(s => ({ label: s.label, idx: s.idx })), 10, w - 12, 6) : { placed: [], height: 0 };
    const cutLayout = layoutHorizontalCutoffs(cutoffs, padL, plotW, maxVal);
    const cutBandH = cutLayout.items.length ? (24 + cutLayout.extraTop) : 10;
    const padT = leg.height + cutBandH;
    const h = padT + categories.length * rowH + 12;

    if (!activeSeries.length) {
      return `<svg viewBox="0 0 ${w} 86" style="width:100%;height:auto;display:block;"><text x="${w/2}" y="48" text-anchor="middle" font-size="13" fill="currentColor" opacity="0.6">Seleccioná al menos un participante para visualizar el gráfico</text></svg>`;
    }

    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico horizontal" style="width:100%;height:auto;display:block;">`;
    if (showLegend) {
      leg.placed.forEach(p => {
        svg += `<rect x="${p.x.toFixed(1)}" y="${p.y}" width="11" height="11" rx="2.5" fill="${getParticipantColor(p.idx)}"/>`;
        svg += `<text x="${(p.x + 15).toFixed(1)}" y="${p.y + 9.5}" font-size="11.5" font-weight="700" fill="currentColor">${escXml(p.label)}</text>`;
      });
    }
    const cutTop = leg.height + 4;
    cutLayout.items.forEach(c => {
      const col = resolveColor(c.color || 'warn');
      svg += `<line x1="${c.cx.toFixed(1)}" y1="${padT - 4}" x2="${c.cx.toFixed(1)}" y2="${h - 8}" stroke="${col}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      svg += `<text x="${c.tx.toFixed(1)}" y="${cutTop + 12 + c.row * 14}" text-anchor="${c.anchor}" font-size="11" font-weight="700" fill="${col}">${escXml(c.label)}</text>`;
    });

    const warnCut = opts.warnCut !== undefined ? opts.warnCut : 5;
    const alertCut = opts.alertCut !== undefined ? opts.alertCut : 7;

    categories.forEach((cat, cIdx) => {
      const yTop = padT + cIdx * rowH, midY = yTop + (nSer * (barH + barGap)) / 2 + 4;
      svg += `<text x="${padL - 10}" y="${midY.toFixed(1)}" text-anchor="end" font-size="12" font-weight="600" fill="currentColor">${escXml(cat.label)}</text>`;
      if (nSer > 1) svg += `<line x1="8" y1="${(yTop + rowH - 3).toFixed(1)}" x2="${w - 8}" y2="${(yTop + rowH - 3).toFixed(1)}" stroke="currentColor" stroke-opacity="0.08"/>`;
      activeSeries.forEach((ser, sIdx) => {
        const by = yTop + 4 + sIdx * (barH + barGap), val = ser.values[cIdx], isNo = ser.isNo && ser.isNo[cIdx];
        if (isNo) svg += `<text x="${padL + 6}" y="${(by + barH - 1).toFixed(1)}" font-size="10.8" fill="currentColor" opacity="0.52">NO</text>`;
        else if (val === null || val === undefined) svg += `<text x="${padL + 6}" y="${(by + barH - 1).toFixed(1)}" font-size="10.8" fill="currentColor" opacity="0.45">s/d</text>`;
        else {
          const bw = Math.max(4, (Math.max(0, Math.min(maxVal, Number(val))) / maxVal) * plotW);
          const col = nSer === 1
            ? (opts.singlePalette === 'calm' ? 'var(--ch-p0)' : (Number(val) >= alertCut ? 'var(--ch-alert)' : (Number(val) >= warnCut ? 'var(--ch-warn)' : 'var(--ch-p0)')))
            : getParticipantColor(ser.idx);
          const lbl = ser.valLabels && ser.valLabels[cIdx] !== undefined ? ser.valLabels[cIdx] : String(val).replace('.', ',');
          svg += `<rect x="${padL}" y="${by.toFixed(1)}" width="${plotW}" height="${barH}" rx="3" fill="currentColor" fill-opacity="0.06"/>`;
          svg += `<rect x="${padL}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${barH}" rx="3" fill="${col}"/>`;
          svg += `<text x="${(padL + bw + 6).toFixed(1)}" y="${(by + barH - 1).toFixed(1)}" font-size="${nSer > 2 ? '10.8' : '11.8'}" font-weight="700" fill="currentColor">${escXml(lbl)}</text>`;
        }
      });
    });

    return svg + '</svg>';
  }

  function svgHorizontalBars(items, maxVal, options) {
    const opts = options || {}, cutoffs = opts.cutoffs || [];
    const rowH = 30, padL = opts.padL || 205, padR = 64, w = 620, plotW = w - padL - padR;
    const cutLayout = layoutHorizontalCutoffs(cutoffs, padL, plotW, maxVal);
    const padT = cutLayout.items.length ? (26 + cutLayout.extraTop) : 12;
    const h = padT + items.length * rowH + 10;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico horizontal" style="width:100%;height:auto;display:block;">`;
    cutLayout.items.forEach(c => {
      const col = resolveColor(c.color || 'warn');
      svg += `<line x1="${c.cx.toFixed(1)}" y1="${padT - 6}" x2="${c.cx.toFixed(1)}" y2="${h - 6}" stroke="${col}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      svg += `<text x="${c.tx.toFixed(1)}" y="${16 + c.row * 14}" text-anchor="${c.anchor}" font-size="11" font-weight="700" fill="${col}">${escXml(c.label)}</text>`;
    });
    items.forEach((it, idx) => {
      const y = padT + idx * rowH;
      svg += `<text x="${padL - 10}" y="${y + 18}" text-anchor="end" font-size="12" font-weight="600" fill="currentColor">${escXml(it.label)}</text>`;
      if (it.isNo) svg += `<text x="${padL + 6}" y="${y + 18}" font-size="11.5" fill="currentColor" opacity="0.52">NO (no corresponde)</text>`;
      else if (it.value === null || it.value === undefined) svg += `<text x="${padL + 6}" y="${y + 18}" font-size="11.5" fill="currentColor" opacity="0.52">Sin dato</text>`;
      else {
        const bw = Math.max(4, (Math.max(0, Math.min(maxVal, Number(it.value))) / maxVal) * plotW);
        const col = resolveColor(it.color || opts.color || 'var(--ch-p0)');
        svg += `<rect x="${padL}" y="${y + 6}" width="${plotW}" height="15" rx="3.5" fill="currentColor" fill-opacity="0.065"/>`;
        svg += `<rect x="${padL}" y="${y + 6}" width="${bw.toFixed(1)}" height="15" rx="3.5" fill="${col}"/>`;
        svg += `<text x="${(padL + bw + 7).toFixed(1)}" y="${y + 18}" font-size="12" font-weight="700" fill="currentColor">${escXml(it.valLabel !== undefined ? it.valLabel : String(it.value))}</text>`;
      }
    });
    return svg + '</svg>';
  }

  function svgLineChart(points, maxVal, unitLabel, cutoff) {
    const w = 620, h = 235, padL = 48, padR = 26, padT = 26, padB = 38, plotW = w - padL - padR, plotH = h - padT - padB;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Evolución longitudinal" style="width:100%;height:auto;display:block;">`;
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4, val = (maxVal * (4 - i)) / 4;
      svg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.12"/>`;
      svg += `<text x="${padL - 8}" y="${(y + 4.5).toFixed(1)}" text-anchor="end" font-size="11.8" fill="currentColor" opacity="0.72">${Number.isInteger(val) ? val : val.toFixed(1).replace('.', ',')}</text>`;
    }
    if (cutoff && cutoff.value !== undefined && cutoff.value <= maxVal) {
      const cy = padT + plotH - (cutoff.value / maxVal) * plotH, col = resolveColor(cutoff.color || 'warn');
      svg += `<line x1="${padL}" y1="${cy.toFixed(1)}" x2="${w - padR}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
      if (cutoff.label) svg += `<text x="${w - padR}" y="${(cy - 5).toFixed(1)}" text-anchor="end" font-size="11.2" font-weight="700" fill="${col}">${escXml(cutoff.label)}</text>`;
    }
    if (!points.length) return svg + `<text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="13" fill="currentColor" opacity="0.6">Sin mediciones registradas</text></svg>`;
    const coords = points.map((p, idx) => ({ ...p, x: points.length === 1 ? padL + plotW / 2 : padL + (plotW * idx) / (points.length - 1), y: padT + plotH - (Math.min(maxVal, Math.max(0, p.value)) / maxVal) * plotH }));
    if (coords.length > 1) svg += `<path d="${coords.map((c, i) => (i === 0 ? 'M' : 'L') + c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ')}" fill="none" stroke="var(--ch-p0)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    coords.forEach(c => {
      svg += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="5" fill="var(--ch-p1)" stroke="var(--surface)" stroke-width="1.8"/>`;
      svg += `<text x="${c.x.toFixed(1)}" y="${(c.y - 10).toFixed(1)}" text-anchor="middle" font-size="12.2" font-weight="700" fill="currentColor">${escXml(String(c.value).replace('.', ',') + (unitLabel || ''))}</text>`;
      svg += `<text x="${c.x.toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="11.5" fill="currentColor" opacity="0.78">${escXml(c.label)}</text>`;
    });
    return svg + '</svg>';
  }

  function svgMultiLineChart(seriesList, maxVal, unitLabel, cutoff) {
    const valid = (seriesList || []).filter(s => s && s.points && s.points.length);
    const w = 620, padL = 48, padR = 26, padB = 38;
    const leg = layoutLegend(valid.map((s, si) => ({ label: s.label, idx: s.idx !== undefined ? s.idx : si })), padL, w - padR, 6);
    const padT = 20 + leg.height;
    const h = 234 + leg.height, plotW = w - padL - padR, plotH = h - padT - padB;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Evolución comparada" style="width:100%;height:auto;display:block;">`;
    leg.placed.forEach(p => {
      const col = getParticipantColor(p.idx);
      svg += `<rect x="${p.x.toFixed(1)}" y="${p.y}" width="11" height="11" rx="2.5" fill="${col}"/>`;
      svg += `<text x="${(p.x + 15).toFixed(1)}" y="${p.y + 9.5}" font-size="11.5" font-weight="700" fill="currentColor">${escXml(p.label)}</text>`;
    });
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4, val = (maxVal * (4 - i)) / 4;
      svg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.12"/>`;
      svg += `<text x="${padL - 8}" y="${(y + 4.5).toFixed(1)}" text-anchor="end" font-size="11.8" fill="currentColor" opacity="0.72">${Number.isInteger(val) ? val : val.toFixed(1).replace('.', ',')}</text>`;
    }
    if (cutoff && cutoff.value !== undefined && cutoff.value <= maxVal) {
      const cy = padT + plotH - (cutoff.value / maxVal) * plotH, col = resolveColor(cutoff.color || 'warn');
      svg += `<line x1="${padL}" y1="${cy.toFixed(1)}" x2="${w - padR}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
      if (cutoff.label) svg += `<text x="${w - padR}" y="${(cy - 5).toFixed(1)}" text-anchor="end" font-size="11.2" font-weight="700" fill="${col}">${escXml(cutoff.label)}</text>`;
    }
    if (!valid.length) return svg + `<text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="13" fill="currentColor" opacity="0.6">Sin mediciones suficientes</text></svg>`;
    const refPts = valid[0].points;
    refPts.forEach((p, idx) => {
      const x = refPts.length === 1 ? padL + plotW / 2 : padL + (plotW * idx) / (refPts.length - 1);
      svg += `<text x="${x.toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="11.5" fill="currentColor" opacity="0.78">${escXml(p.label)}</text>`;
    });
    valid.forEach((s, si) => {
      const col = getParticipantColor(s.idx !== undefined ? s.idx : si);
      const pts = s.points;
      const coords = pts.map((p, idx) => ({ ...p, x: pts.length === 1 ? padL + plotW / 2 : padL + (plotW * idx) / (pts.length - 1), y: padT + plotH - (Math.min(maxVal, Math.max(0, p.value)) / maxVal) * plotH }));
      if (coords.length > 1) svg += `<path d="${coords.map((c, i) => (i === 0 ? 'M' : 'L') + c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ')}" fill="none" stroke="${col}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      coords.forEach(c => {
        const yOff = si === 0 ? -10 : (si === 1 ? 16 : -10);
        svg += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="${col}" stroke="var(--surface)" stroke-width="1.6"/>`;
        svg += `<text x="${c.x.toFixed(1)}" y="${(c.y + yOff).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${col}">${escXml(String(c.value).replace('.', ',') + (unitLabel || ''))}</text>`;
      });
    });
    return svg + '</svg>';
  }

  return { getParticipantColor, htmlSingleBar, svgGroupedVerticalBars, svgVerticalBars, svgGroupedHorizontalBars, svgHorizontalBars, svgLineChart, svgMultiLineChart };
})();
