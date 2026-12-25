/**
 * Escalas Clínicas — Motor de Gráficos SVG + Barras HTML Nativas (v1.9.1)
 * Gramática visual unificada: barras horizontales con salto automático de etiquetas largas,
 * mariposa divergente para GSQ, espectro continuo para rMEQ, peldaños para C-SSRS y líneas para evolución.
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

  function wrapSvgLabel(label, maxChars) {
    const str = String(label || '').trim(), limit = maxChars || 27;
    if (str.length <= limit) return [str];
    const words = str.split(/\s+/);
    if (words.length === 1) return [str];
    let bestSplit = 1, bestScore = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' '), l2 = words.slice(i).join(' ');
      const score = (Math.max(0, l1.length - limit) + Math.max(0, l2.length - limit)) * 10 + Math.abs(l1.length - l2.length);
      if (score < bestScore) { bestScore = score; bestSplit = i; }
    }
    return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
  }

  function renderWrappedYLabel(lines, xRight, centerY, fontSize) {
    const fs = fontSize || 11.6;
    if (lines.length === 1) {
      return `<text x="${xRight.toFixed(1)}" y="${(centerY + fs * 0.35).toFixed(1)}" text-anchor="end" font-size="${fs}" font-weight="600" fill="currentColor">${escXml(lines[0])}</text>`;
    }
    const lh = fs + 2.4, y0 = centerY - lh * 0.18;
    return `<text x="${xRight.toFixed(1)}" y="${y0.toFixed(1)}" text-anchor="end" font-size="${fs}" font-weight="600" fill="currentColor">${escXml(lines[0])}</text>` +
           `<text x="${xRight.toFixed(1)}" y="${(y0 + lh).toFixed(1)}" text-anchor="end" font-size="${fs}" font-weight="600" fill="currentColor">${escXml(lines[1])}</text>`;
  }

  function layoutLegend(items, startX, maxX, startY) {
    const rowH = 19;
    let x = startX, y = startY || 6, rows = 1;
    const placed = [];
    (items || []).forEach(it => {
      const lbl = String(it.label || ''), itemW = Math.max(88, lbl.length * 7.0 + 28);
      if (x > startX && x + itemW > maxX) { x = startX; y += rowH; rows++; }
      placed.push({ ...it, x, y });
      x += itemW;
    });
    return { placed, rows, height: rows * rowH + 6 };
  }

  function layoutHorizontalCutoffs(cutoffs, padL, plotW, maxVal) {
    const valid = (cutoffs || []).filter(c => c && c.value !== undefined && c.value <= maxVal)
      .map(c => ({ ...c, cx: padL + (c.value / maxVal) * plotW })).sort((a, b) => a.cx - b.cx);
    const out = valid.map(c => ({ ...c, tx: c.cx, anchor: 'middle', row: 0 }));
    for (let i = 1; i < out.length; i++) {
      const prev = out[i - 1], cur = out[i];
      const estW = ((String(prev.label || '').length + String(cur.label || '').length) * 3.5) + 14;
      if (cur.cx - prev.cx < estW) {
        if (out.length === 2) { prev.tx = prev.cx - 4; prev.anchor = 'end'; cur.tx = cur.cx + 4; cur.anchor = 'start'; }
        else cur.row = prev.row === 0 ? 1 : 0;
      }
    }
    out.forEach(c => {
      const approxHalf = String(c.label || '').length * 3.3;
      if (c.anchor === 'middle' && c.tx + approxHalf > padL + plotW + 52) { c.anchor = 'end'; c.tx = c.cx - 3; }
      if (c.anchor === 'start' && c.tx + approxHalf * 2 > padL + plotW + 52) { c.row = Math.max(c.row, 1); c.anchor = 'end'; c.tx = c.cx - 3; }
    });
    return { items: out, extraTop: out.reduce((m, c) => Math.max(m, c.row), 0) > 0 ? 16 : 0 };
  }

  function htmlSingleBar(item, maxVal, options) {
    const opts = options || {}, cutoffs = opts.cutoffs || [];
    const val = (item && item.value !== null && item.value !== undefined) ? Number(item.value) : null;
    const pct = val !== null ? Math.max(0, Math.min(100, (val / maxVal) * 100)) : 0;
    const col = resolveColor((item && item.color) || opts.color || 'var(--ch-p0)');
    const valLabel = (item && item.valLabel !== undefined) ? item.valLabel : (val !== null ? `${String(val).replace('.', ',')} / ${maxVal}` : 'Sin dato');
    const cutsHtml = cutoffs.filter(c => c && c.value !== undefined && c.value >= 0 && c.value <= maxVal).map(c => {
      const cp = Math.max(2, Math.min(98, (c.value / maxVal) * 100)), cCol = resolveColor(c.color || 'warn');
      const alignClass = cp < 18 ? 'is-left' : (cp > 82 ? 'is-right' : '');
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

  function htmlCssrsSteps(riesgo, positiveItems) {
    const steps = [
      { key: 'Sin ideación ni conducta', label: 'Sin ideación', cls: 'step-ok' },
      { key: 'Bajo', label: 'Riesgo bajo', cls: 'step-warn' },
      { key: 'Moderado', label: 'Riesgo moderado', cls: 'step-alert' },
      { key: 'Alto', label: 'Riesgo alto', cls: 'step-alert-strong' }
    ];
    const activeIdx = Math.max(0, steps.findIndex(s => s.key === riesgo));
    const itemsTxt = Array.isArray(positiveItems) && positiveItems.length ? positiveItems.join(' · ') : 'Sin ítems positivos registrados';
    return `
      <div class="cssrs-ladder">
        <div class="cssrs-steps">
          ${steps.map((s, idx) => `<div class="cssrs-step ${idx === activeIdx ? 'is-active ' + s.cls : (idx < activeIdx ? 'is-passed' : '')}">
            <span class="cssrs-step-dot">${idx + 1}</span>
            <span class="cssrs-step-lbl">${escXml(s.label)}</span>
          </div>`).join('')}
        </div>
        <div class="cssrs-items-line">${escXml(itemsTxt)}</div>
      </div>`;
  }

  function svgSpectrumBar(value, minVal, maxVal, zones, options) {
    const opts = options || {}, w = 620, h = 92, padL = 16, padR = 16, barY = 34, barH = 18;
    const plotW = w - padL - padR, span = Math.max(1, maxVal - minVal);
    const xOf = v => padL + ((Math.max(minVal, Math.min(maxVal, v)) - minVal) / span) * plotW;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Espectro de cronotipo circadiano" style="width:100%;height:auto;display:block;">`;
    (zones || []).forEach((z, idx) => {
      const x1 = xOf(z.from), x2 = xOf(z.to), rx = (idx === 0 || idx === zones.length - 1) ? 4 : 0;
      svg += `<rect x="${x1.toFixed(1)}" y="${barY}" width="${Math.max(2, x2 - x1).toFixed(1)}" height="${barH}" rx="${rx}" fill="${z.fill}"/>`;
      const cx = (x1 + x2) / 2;
      wrapSvgLabel(z.label, 14).forEach((ln, li) => {
        svg += `<text x="${cx.toFixed(1)}" y="${(barY + barH + 15 + li * 12).toFixed(1)}" text-anchor="middle" font-size="9.8" font-weight="600" fill="currentColor" opacity="0.78">${escXml(ln)}</text>`;
      });
    });
    if (value !== null && value !== undefined && !Number.isNaN(Number(value))) {
      const vx = xOf(Number(value)), lbl = opts.valLabel || `${value}/${maxVal}`;
      const anchor = vx < 70 ? 'start' : (vx > w - 70 ? 'end' : 'middle');
      svg += `<line x1="${vx.toFixed(1)}" y1="${barY - 6}" x2="${vx.toFixed(1)}" y2="${barY + barH + 4}" stroke="var(--ch-p0)" stroke-width="2.5"/>`;
      svg += `<circle cx="${vx.toFixed(1)}" cy="${barY + barH / 2}" r="6.5" fill="var(--ch-p0)" stroke="var(--surface)" stroke-width="2"/>`;
      svg += `<text x="${vx.toFixed(1)}" y="${barY - 12}" text-anchor="${anchor}" font-size="12" font-weight="800" fill="var(--ch-p0)">${escXml(lbl)}</text>`;
    }
    return svg + '</svg>';
  }

  function svgDivergingButterfly(items, maxPerSide, options) {
    const opts = options || {}, maxS = maxPerSide || 12, w = 620, centerLabelW = 132, padSide = 44;
    const halfPlot = (w - centerLabelW - padSide * 2) / 2;
    const leftEdge = padSide, leftAxis = padSide + halfPlot, rightAxis = leftAxis + centerLabelW;
    const rowH = 30, padT = 34, h = padT + (items || []).length * rowH + 14, cutVal = opts.cutoffVal;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Perfil sensorial divergente" style="width:100%;height:auto;display:block;">`;
    svg += `<rect x="${leftEdge}" y="7" width="11" height="11" rx="2.5" fill="var(--ch-p1)"/>`;
    svg += `<text x="${leftEdge + 16}" y="16.5" font-size="11.5" font-weight="700" fill="currentColor">Hiposensibilidad (0–${maxS})</text>`;
    svg += `<rect x="${rightAxis}" y="7" width="11" height="11" rx="2.5" fill="var(--ch-p0)"/>`;
    svg += `<text x="${rightAxis + 16}" y="16.5" font-size="11.5" font-weight="700" fill="currentColor">Hipersensibilidad (0–${maxS})</text>`;
    svg += `<line x1="${leftAxis.toFixed(1)}" y1="${padT - 4}" x2="${leftAxis.toFixed(1)}" y2="${h - 8}" stroke="currentColor" stroke-opacity="0.28" stroke-width="1"/>`;
    svg += `<line x1="${rightAxis.toFixed(1)}" y1="${padT - 4}" x2="${rightAxis.toFixed(1)}" y2="${h - 8}" stroke="currentColor" stroke-opacity="0.28" stroke-width="1"/>`;
    if (cutVal && cutVal <= maxS) {
      const cOff = (cutVal / maxS) * halfPlot, lx = leftAxis - cOff, rx = rightAxis + cOff;
      svg += `<line x1="${lx.toFixed(1)}" y1="${padT - 4}" x2="${lx.toFixed(1)}" y2="${h - 8}" stroke="var(--ch-warn)" stroke-width="1.3" stroke-dasharray="4 3"/>`;
      svg += `<line x1="${rx.toFixed(1)}" y1="${padT - 4}" x2="${rx.toFixed(1)}" y2="${h - 8}" stroke="var(--ch-warn)" stroke-width="1.3" stroke-dasharray="4 3"/>`;
      svg += `<text x="${rx.toFixed(1)}" y="${padT - 7}" text-anchor="middle" font-size="10.2" font-weight="700" fill="var(--ch-warn)">Elevado (${cutVal})</text>`;
    }
    (items || []).forEach((it, idx) => {
      const y = padT + idx * rowH, barY = y + 6, barH = 15, midY = y + 17.5;
      const hypo = Math.max(0, Math.min(maxS, Number(it.hypo) || 0)), hyper = Math.max(0, Math.min(maxS, Number(it.hyper) || 0));
      const lw = (hypo / maxS) * halfPlot, rw = (hyper / maxS) * halfPlot;
      svg += `<rect x="${leftEdge.toFixed(1)}" y="${barY}" width="${halfPlot.toFixed(1)}" height="${barH}" rx="3" fill="currentColor" fill-opacity="0.06"/>`;
      svg += `<rect x="${rightAxis.toFixed(1)}" y="${barY}" width="${halfPlot.toFixed(1)}" height="${barH}" rx="3" fill="currentColor" fill-opacity="0.06"/>`;
      if (hypo > 0) svg += `<rect x="${(leftAxis - lw).toFixed(1)}" y="${barY}" width="${Math.max(4, lw).toFixed(1)}" height="${barH}" rx="3" fill="var(--ch-p1)"/>`;
      if (hyper > 0) svg += `<rect x="${rightAxis.toFixed(1)}" y="${barY}" width="${Math.max(4, rw).toFixed(1)}" height="${barH}" rx="3" fill="var(--ch-p0)"/>`;
      svg += `<text x="${(leftAxis - lw - 6).toFixed(1)}" y="${midY.toFixed(1)}" text-anchor="end" font-size="11.5" font-weight="700" fill="currentColor">${hypo}</text>`;
      svg += `<text x="${(rightAxis + rw + 6).toFixed(1)}" y="${midY.toFixed(1)}" text-anchor="start" font-size="11.5" font-weight="700" fill="currentColor">${hyper}</text>`;
      svg += `<text x="${(leftAxis + centerLabelW / 2).toFixed(1)}" y="${midY.toFixed(1)}" text-anchor="middle" font-size="11.8" font-weight="700" fill="currentColor">${escXml(it.label)}</text>`;
    });
    return svg + '</svg>';
  }

  function svgGroupedHorizontalBars(categories, series, maxVal, options) {
    const opts = options || {};
    const cutoffs = opts.cutoffs !== undefined ? opts.cutoffs : [{ value: 5, label: 'Moderado (5)', color: 'warn' }, { value: 7, label: 'Grave (7)', color: 'alert' }];
    const activeSeries = (series || []).filter(Boolean);
    const showLegend = !!opts.showLegend && activeSeries.length > 1;
    const nSer = Math.max(1, activeSeries.length), barH = nSer === 1 ? 15 : (nSer === 2 ? 12 : 10), barGap = nSer === 1 ? 0 : 3;
    const padL = opts.padL || 222, padR = 58, w = 620, plotW = w - padL - padR, maxChars = Math.max(22, Math.floor((padL - 18) / 6.7));
    const leg = showLegend ? layoutLegend(activeSeries.map(s => ({ label: s.label, idx: s.idx })), 10, w - 12, 6) : { placed: [], height: 0 };
    const cutLayout = layoutHorizontalCutoffs(cutoffs, padL, plotW, maxVal);
    const padT = leg.height + (cutLayout.items.length ? (24 + cutLayout.extraTop) : 10);
    if (!activeSeries.length) return `<svg viewBox="0 0 ${w} 86" style="width:100%;height:auto;display:block;"><text x="${w/2}" y="48" text-anchor="middle" font-size="13" fill="currentColor" opacity="0.6">Seleccioná al menos un participante para visualizar el gráfico</text></svg>`;

    const baseRowH = Math.max(32, nSer * (barH + barGap) + 12);
    const catRows = categories.map(cat => { const lines = wrapSvgLabel(cat.label, maxChars); return { cat, lines, rh: lines.length > 1 ? Math.max(baseRowH, 38) : baseRowH }; });
    const h = padT + catRows.reduce((s, r) => s + r.rh, 0) + 12;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico de barras horizontales" style="width:100%;height:auto;display:block;">`;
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
      svg += `<text x="${c.tx.toFixed(1)}" y="${cutTop + 12 + c.row * 14}" text-anchor="${c.anchor}" font-size="10.8" font-weight="700" fill="${col}">${escXml(c.label)}</text>`;
    });
    const warnCut = opts.warnCut !== undefined ? opts.warnCut : 5, alertCut = opts.alertCut !== undefined ? opts.alertCut : 7;
    let curY = padT;
    catRows.forEach((cr, cIdx) => {
      const yTop = curY, rh = cr.rh, barsTotalH = nSer * barH + (nSer - 1) * barGap, barStartY = yTop + (rh - barsTotalH) / 2, midY = yTop + rh / 2;
      svg += renderWrappedYLabel(cr.lines, padL - 10, midY, 11.6);
      if (nSer > 1 && cIdx < catRows.length - 1) svg += `<line x1="8" y1="${(yTop + rh - 1).toFixed(1)}" x2="${w - 8}" y2="${(yTop + rh - 1).toFixed(1)}" stroke="currentColor" stroke-opacity="0.08"/>`;
      activeSeries.forEach((ser, sIdx) => {
        const by = barStartY + sIdx * (barH + barGap), val = ser.values[cIdx], isNo = ser.isNo && ser.isNo[cIdx];
        if (isNo) svg += `<text x="${padL + 6}" y="${(by + barH - 1).toFixed(1)}" font-size="10.8" fill="currentColor" opacity="0.52">No corresponde</text>`;
        else if (val === null || val === undefined) svg += `<text x="${padL + 6}" y="${(by + barH - 1).toFixed(1)}" font-size="10.8" fill="currentColor" opacity="0.45">Sin dato</text>`;
        else {
          const bw = Math.max(4, (Math.max(0, Math.min(maxVal, Number(val))) / maxVal) * plotW);
          const col = nSer === 1 ? (opts.singlePalette === 'calm' ? 'var(--ch-p0)' : (Number(val) >= alertCut ? 'var(--ch-alert)' : (Number(val) >= warnCut ? 'var(--ch-warn)' : 'var(--ch-p0)'))) : getParticipantColor(ser.idx);
          const lbl = ser.valLabels && ser.valLabels[cIdx] !== undefined ? ser.valLabels[cIdx] : String(val).replace('.', ',');
          svg += `<rect x="${padL}" y="${by.toFixed(1)}" width="${plotW}" height="${barH}" rx="3" fill="currentColor" fill-opacity="0.06"/>`;
          svg += `<rect x="${padL}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${barH}" rx="3" fill="${col}"/>`;
          svg += `<text x="${(padL + bw + 6).toFixed(1)}" y="${(by + barH - 1).toFixed(1)}" font-size="${nSer > 2 ? '10.8' : '11.6'}" font-weight="700" fill="currentColor">${escXml(lbl)}</text>`;
        }
      });
      curY += rh;
    });
    return svg + '</svg>';
  }

  function svgHorizontalBars(items, maxVal, options) {
    const opts = options || {}, cutoffs = opts.cutoffs || [];
    const padL = opts.padL || 222, padR = 66, w = 620, plotW = w - padL - padR, maxChars = Math.max(22, Math.floor((padL - 18) / 6.7));
    const cutLayout = layoutHorizontalCutoffs(cutoffs, padL, plotW, maxVal), padT = cutLayout.items.length ? (26 + cutLayout.extraTop) : 12;
    const rows = items.map(it => { const lines = wrapSvgLabel(it.label, maxChars); return { it, lines, rh: lines.length > 1 ? 38 : 30 }; });
    const h = padT + rows.reduce((s, r) => s + r.rh, 0) + 10;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico horizontal" style="width:100%;height:auto;display:block;">`;
    cutLayout.items.forEach(c => {
      const col = resolveColor(c.color || 'warn');
      svg += `<line x1="${c.cx.toFixed(1)}" y1="${padT - 6}" x2="${c.cx.toFixed(1)}" y2="${h - 6}" stroke="${col}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      svg += `<text x="${c.tx.toFixed(1)}" y="${16 + c.row * 14}" text-anchor="${c.anchor}" font-size="10.8" font-weight="700" fill="${col}">${escXml(c.label)}</text>`;
    });
    let curY = padT;
    rows.forEach(({ it, lines, rh }) => {
      const midY = curY + rh / 2, barY = midY - 7.5;
      svg += renderWrappedYLabel(lines, padL - 10, midY, 11.6);
      if (it.isNo) svg += `<text x="${padL + 6}" y="${(midY + 4).toFixed(1)}" font-size="11.2" fill="currentColor" opacity="0.52">No corresponde</text>`;
      else if (it.value === null || it.value === undefined) svg += `<text x="${padL + 6}" y="${(midY + 4).toFixed(1)}" font-size="11.2" fill="currentColor" opacity="0.52">Sin dato</text>`;
      else {
        const bw = Math.max(4, (Math.max(0, Math.min(maxVal, Number(it.value))) / maxVal) * plotW), col = resolveColor(it.color || opts.color || 'var(--ch-p0)');
        svg += `<rect x="${padL}" y="${barY.toFixed(1)}" width="${plotW}" height="15" rx="3.5" fill="currentColor" fill-opacity="0.065"/>`;
        svg += `<rect x="${padL}" y="${barY.toFixed(1)}" width="${bw.toFixed(1)}" height="15" rx="3.5" fill="${col}"/>`;
        svg += `<text x="${(padL + bw + 7).toFixed(1)}" y="${(midY + 4).toFixed(1)}" font-size="11.8" font-weight="700" fill="currentColor">${escXml(it.valLabel !== undefined ? it.valLabel : String(it.value))}</text>`;
      }
      curY += rh;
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
    const padT = 22 + leg.height, h = 238 + leg.height, plotW = w - padL - padR, plotH = h - padT - padB;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Evolución comparada" style="width:100%;height:auto;display:block;">`;
    leg.placed.forEach(p => {
      svg += `<rect x="${p.x.toFixed(1)}" y="${p.y}" width="11" height="11" rx="2.5" fill="${getParticipantColor(p.idx)}"/>`;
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
    const allSeriesCoords = valid.map((s, si) => {
      const col = getParticipantColor(s.idx !== undefined ? s.idx : si), pts = s.points;
      return { col, coords: pts.map((p, idx) => ({ ...p, idx, si, col, x: pts.length === 1 ? padL + plotW / 2 : padL + (plotW * idx) / (pts.length - 1), y: padT + plotH - (Math.min(maxVal, Math.max(0, p.value)) / maxVal) * plotH })) };
    });
    allSeriesCoords.forEach(({ col, coords }) => {
      if (coords.length > 1) svg += `<path d="${coords.map((c, i) => (i === 0 ? 'M' : 'L') + c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ')}" fill="none" stroke="${col}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      coords.forEach(c => { svg += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="${col}" stroke="var(--surface)" stroke-width="1.6"/>`; });
    });
    for (let colIdx = 0; colIdx < refPts.length; colIdx++) {
      const colLabels = [];
      allSeriesCoords.forEach(({ coords }) => { if (coords[colIdx]) colLabels.push({ c: coords[colIdx], ly: coords[colIdx].y - 10 }); });
      colLabels.sort((a, b) => a.ly - b.ly);
      for (let k = 1; k < colLabels.length; k++) if (colLabels[k].ly - colLabels[k - 1].ly < 13.5) colLabels[k].ly = colLabels[k - 1].ly + 13.5;
      const maxLy = padT + plotH - 4;
      if (colLabels.length && colLabels[colLabels.length - 1].ly > maxLy) { const sh = colLabels[colLabels.length - 1].ly - maxLy; colLabels.forEach(it => { it.ly -= sh; }); }
      colLabels.forEach(({ c, ly }) => { svg += `<text x="${c.x.toFixed(1)}" y="${Math.max(padT + 10, ly).toFixed(1)}" text-anchor="middle" font-size="11.2" font-weight="700" fill="${c.col}">${escXml(String(c.value).replace('.', ',') + (unitLabel || ''))}</text>`; });
    }
    return svg + '</svg>';
  }

  return { getParticipantColor, htmlSingleBar, htmlCssrsSteps, svgSpectrumBar, svgDivergingButterfly, svgGroupedHorizontalBars, svgHorizontalBars, svgLineChart, svgMultiLineChart };
})();
