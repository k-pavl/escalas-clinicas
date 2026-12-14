/**
 * Escalas Clínicas — Motor de Gráficos SVG Nativos (v1.1.0)
 * - Columnas verticales con líneas horizontales de punto de corte.
 * - Radar de 5 ejes para BDEFS-LF.
 * - Barras horizontales con líneas verticales de corte en 5 y 7 para BFIS-LF (15 áreas).
 * - Líneas longitudinales con referencia de corte.
 */
window.AppCharts = (function () {
  'use strict';

  function escXml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function svgVerticalBars(items, options) {
    const opts = options || {};
    const maxVal = opts.maxVal || 100;
    const colors = opts.colors || ['#1E3A5F', '#0F766E'];
    const seriesLabels = opts.seriesLabels || [];
    const cutoffs = opts.cutoffs || [];
    const yUnit = opts.yUnit || '';

    const w = 540, h = opts.height || 235;
    const padL = 42, padR = 16, padT = seriesLabels.length ? 34 : 22, padB = 46;
    const plotW = w - padL - padR, plotH = h - padT - padB;
    const hasS2 = items.some(it => it.v2 !== undefined && it.v2 !== null);
    const n = Math.max(1, items.length);
    const groupW = plotW / n;

    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico de columnas verticales" style="width:100%;height:auto;display:block;">`;

    if (seriesLabels.length) {
      let lx = padL;
      seriesLabels.forEach((lbl, idx) => {
        svg += `<rect x="${lx}" y="8" width="11" height="11" rx="2" fill="${colors[idx] || '#1E3A5F'}"/>`;
        svg += `<text x="${lx + 16}" y="18" font-size="11" fill="currentColor" opacity="0.88">${escXml(lbl)}</text>`;
        lx += Math.max(96, lbl.length * 7 + 34);
      });
    }

    for (let s = 0; s <= 4; s++) {
      const val = (maxVal / 4) * s;
      const y = padT + plotH - (val / maxVal) * plotH;
      svg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="${s === 0 ? '0.28' : '0.1'}" stroke-width="1"/>`;
      const tickLbl = Number.isInteger(val) ? String(val) : val.toFixed(1).replace('.', ',');
      svg += `<text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="currentColor" opacity="0.68">${escXml(tickLbl + yUnit)}</text>`;
    }

    items.forEach((it, idx) => {
      const cx = padL + idx * groupW + groupW / 2;
      const barW = hasS2 ? Math.min(28, groupW * 0.34) : Math.min(44, groupW * 0.52);

      if (hasS2) {
        const v1 = Math.max(0, Math.min(maxVal, Number(it.v1 || 0)));
        const h1 = (v1 / maxVal) * plotH, x1 = cx - barW - 3, y1 = padT + plotH - h1;
        svg += `<rect x="${x1.toFixed(1)}" y="${y1.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, h1).toFixed(1)}" rx="3" fill="${it.color1 || colors[0]}"/>`;
        svg += `<text x="${(x1 + barW / 2).toFixed(1)}" y="${(y1 - 4).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">${escXml(it.valLabel1 !== undefined ? it.valLabel1 : String(it.v1))}</text>`;

        if (it.v2 !== undefined && it.v2 !== null) {
          const v2 = Math.max(0, Math.min(maxVal, Number(it.v2 || 0)));
          const h2 = (v2 / maxVal) * plotH, x2 = cx + 3, y2 = padT + plotH - h2;
          svg += `<rect x="${x2.toFixed(1)}" y="${y2.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, h2).toFixed(1)}" rx="3" fill="${it.color2 || colors[1]}"/>`;
          svg += `<text x="${(x2 + barW / 2).toFixed(1)}" y="${(y2 - 4).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">${escXml(it.valLabel2 !== undefined ? it.valLabel2 : String(it.v2))}</text>`;
        }
      } else {
        const v1 = Math.max(0, Math.min(maxVal, Number(it.v1 || 0)));
        const h1 = (v1 / maxVal) * plotH, x1 = cx - barW / 2, y1 = padT + plotH - h1;
        svg += `<rect x="${x1.toFixed(1)}" y="${y1.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, h1).toFixed(1)}" rx="4" fill="${it.color || colors[0]}"/>`;
        svg += `<text x="${cx.toFixed(1)}" y="${(y1 - 5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${escXml(it.valLabel1 !== undefined ? it.valLabel1 : String(it.v1))}</text>`;
      }

      String(it.label || '').split('\n').forEach((p, li) => {
        svg += `<text x="${cx.toFixed(1)}" y="${(padT + plotH + 16 + li * 13).toFixed(1)}" text-anchor="middle" font-size="10.4" font-weight="${li === 0 ? '600' : '400'}" fill="currentColor" opacity="${li === 0 ? '0.92' : '0.72'}">${escXml(p)}</text>`;
      });
    });

    cutoffs.forEach(c => {
      if (c.value === undefined || c.value === null || c.value > maxVal) return;
      const cy = padT + plotH - (c.value / maxVal) * plotH;
      const col = c.color || '#B45309';
      svg += `<line x1="${padL}" y1="${cy.toFixed(1)}" x2="${w - padR}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="1.6" stroke-dasharray="5 4"/>`;
      if (c.label) {
        svg += `<text x="${w - padR - 2}" y="${(cy - 4).toFixed(1)}" text-anchor="end" font-size="9.6" font-weight="700" fill="${col}">${escXml(c.label)}</text>`;
      }
    });

    svg += '</svg>';
    return svg;
  }

  function svgRadar(axes) {
    const size = 320, cx = size / 2, cy = size / 2 + 6, rMax = 100, n = axes.length;
    let svg = `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Gráfico radar de funciones ejecutivas" style="width:100%;max-width:340px;height:auto;display:block;margin:0 auto;">`;
    [0.25, 0.5, 0.75, 1.0].forEach(lvl => {
      const pts = axes.map((_, i) => {
        const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
        return `${(cx + Math.cos(ang) * rMax * lvl).toFixed(1)},${(cy + Math.sin(ang) * rMax * lvl).toFixed(1)}`;
      }).join(' ');
      const isRef = lvl === 0.5;
      svg += `<polygon points="${pts}" fill="none" stroke="${isRef ? '#B45309' : 'currentColor'}" stroke-opacity="${isRef ? '0.5' : '0.15'}" stroke-dasharray="${isRef ? '4 3' : ''}" stroke-width="${isRef ? '1.3' : '1'}"/>`;
    });
    axes.forEach((ax, i) => {
      const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
      svg += `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(ang) * rMax).toFixed(1)}" y2="${(cy + Math.sin(ang) * rMax).toFixed(1)}" stroke="currentColor" stroke-opacity="0.18" stroke-width="1"/>`;
      const lx = cx + Math.cos(ang) * (rMax + 24), ly = cy + Math.sin(ang) * (rMax + 18);
      const anchor = Math.abs(Math.cos(ang)) < 0.2 ? 'middle' : (Math.cos(ang) > 0 ? 'start' : 'end');
      svg += `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="${anchor}" font-size="10.2" font-weight="600" fill="currentColor">${escXml(ax.label)}</text>`;
    });
    const dataPts = axes.map((ax, i) => {
      const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
      const r = Math.max(0.05, Math.min(1, ax.pct || 0)) * rMax;
      return `${(cx + Math.cos(ang) * r).toFixed(1)},${(cy + Math.sin(ang) * r).toFixed(1)}`;
    }).join(' ');
    svg += `<polygon points="${dataPts}" fill="#0F766E" fill-opacity="0.24" stroke="#0F766E" stroke-width="2.2"/>`;
    axes.forEach((ax, i) => {
      const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
      const r = Math.max(0.05, Math.min(1, ax.pct || 0)) * rMax;
      svg += `<circle cx="${(cx + Math.cos(ang) * r).toFixed(1)}" cy="${(cy + Math.sin(ang) * r).toFixed(1)}" r="3.6" fill="#0F766E"/>`;
    });
    svg += `<text x="${size - 6}" y="${size - 6}" text-anchor="end" font-size="9" fill="#B45309">--- Anillo punteado: media 2,5 (50%)</text></svg>`;
    return svg;
  }

  function svgHorizontalBars(items, maxVal, options) {
    const opts = options || {};
    const cutoffs = opts.cutoffs || [{ value: 5, label: 'Mod. (5)', color: '#B45309' }, { value: 7, label: 'Sev. (7)', color: '#B91C1C' }];
    const rowH = 24, padL = 178, padR = 44, padT = 22, w = 540;
    const h = padT + items.length * rowH + 12, plotW = w - padL - padR;

    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico horizontal BFIS-LF" style="width:100%;height:auto;display:block;">`;
    cutoffs.forEach(c => {
      const cx = padL + (c.value / maxVal) * plotW;
      svg += `<line x1="${cx.toFixed(1)}" y1="${padT - 6}" x2="${cx.toFixed(1)}" y2="${h - 8}" stroke="${c.color}" stroke-width="1.4" stroke-dasharray="4 3"/>`;
      svg += `<text x="${cx.toFixed(1)}" y="13" text-anchor="middle" font-size="9.5" font-weight="700" fill="${c.color}">${escXml(c.label)}</text>`;
    });
    items.forEach((it, idx) => {
      const y = padT + idx * rowH;
      svg += `<text x="${padL - 8}" y="${y + 14}" text-anchor="end" font-size="10.8" fill="currentColor">${escXml(it.label)}</text>`;
      if (it.isNo) {
        svg += `<text x="${padL + 6}" y="${y + 14}" font-size="10" fill="currentColor" opacity="0.55">NO (no corresponde)</text>`;
      } else if (it.value === null || it.value === undefined) {
        svg += `<text x="${padL + 6}" y="${y + 14}" font-size="10" fill="currentColor" opacity="0.55">Sin dato</text>`;
      } else {
        const bw = Math.max(3, (it.value / maxVal) * plotW);
        const col = it.value >= 7 ? '#B91C1C' : (it.value >= 5 ? '#B45309' : (opts.color || '#1E3A5F'));
        svg += `<rect x="${padL}" y="${y + 4}" width="${plotW}" height="12" rx="3" fill="currentColor" fill-opacity="0.07"/>`;
        svg += `<rect x="${padL}" y="${y + 4}" width="${bw.toFixed(1)}" height="12" rx="3" fill="${col}"/>`;
        svg += `<text x="${(padL + bw + 6).toFixed(1)}" y="${y + 14}" font-size="10.8" font-weight="700" fill="currentColor">${escXml(String(it.value))}</text>`;
      }
    });
    svg += '</svg>';
    return svg;
  }

  function svgLineChart(points, maxVal, unitLabel, cutoff) {
    const w = 540, h = 215, padL = 42, padR = 24, padT = 22, padB = 34;
    const plotW = w - padL - padR, plotH = h - padT - padB;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Evolución longitudinal" style="width:100%;height:auto;display:block;">`;
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4, val = (maxVal * (4 - i)) / 4;
      svg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.12"/>`;
      svg += `<text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="currentColor" opacity="0.68">${Number.isInteger(val) ? val : val.toFixed(1).replace('.', ',')}</text>`;
    }
    if (cutoff && cutoff.value !== undefined && cutoff.value <= maxVal) {
      const cy = padT + plotH - (cutoff.value / maxVal) * plotH, col = cutoff.color || '#B45309';
      svg += `<line x1="${padL}" y1="${cy.toFixed(1)}" x2="${w - padR}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
      if (cutoff.label) svg += `<text x="${w - padR}" y="${(cy - 4).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="${col}">${escXml(cutoff.label)}</text>`;
    }
    if (!points.length) {
      svg += `<text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.6">Sin mediciones registradas</text></svg>`;
      return svg;
    }
    const coords = points.map((p, idx) => {
      const x = points.length === 1 ? padL + plotW / 2 : padL + (plotW * idx) / (points.length - 1);
      const y = padT + plotH - (Math.min(maxVal, Math.max(0, p.value)) / maxVal) * plotH;
      return { ...p, x, y };
    });
    if (coords.length > 1) {
      svg += `<path d="${coords.map((c, i) => (i === 0 ? 'M' : 'L') + c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ')}" fill="none" stroke="#1E3A5F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    coords.forEach(c => {
      svg += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="#0F766E" stroke="#FFFFFF" stroke-width="1.6"/>`;
      svg += `<text x="${c.x.toFixed(1)}" y="${(c.y - 9).toFixed(1)}" text-anchor="middle" font-size="10.8" font-weight="700" fill="currentColor">${escXml(String(c.value).replace('.', ',') + (unitLabel || ''))}</text>`;
      svg += `<text x="${c.x.toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.72">${escXml(c.label)}</text>`;
    });
    svg += '</svg>';
    return svg;
  }

  return { svgVerticalBars, svgRadar, svgHorizontalBars, svgLineChart };
})();
