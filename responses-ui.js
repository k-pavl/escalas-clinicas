/**
 * Escalas Clínicas — Pestaña Respuestas y Comentarios (v1.4.0)
 * - Módulo separado de clinician-ui.js.
 * - Pregunta ancha + columnas compactas de puntaje (Paciente + todos los allegados)
 *   + comentarios apilados debajo de cada pregunta identificados por vínculo y color.
 * - Cabecera limpia sin etiquetas de cantidad de amarillos ni de comentarios.
 */
window.ResponsesUI = (function () {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pStyleTag(idx) { const k = idx % 7; return `background:var(--p${k}-bg);color:var(--p${k}-fg);`; }
  function pStyleBorder(idx) { const k = idx % 7; return `border-left-color:var(--p${k}-border);background:var(--p${k}-soft);`; }

  function renderScoreChip(scaleId, itemId, val) {
    if (val === undefined || val === null || val === '') return `<span class="score-chip sev-empty">—</span>`;
    const sev = window.AppScoring.getItemSeverity(scaleId, itemId, val);
    const disp = scaleId === 'bsds' ? (Number(val) === 1 ? 'Sí' : 'No') : String(val);
    return `<span class="score-chip ${sev ? 'sev-' + sev : ''}">${esc(disp)}</span>`;
  }

  function renderUnifiedResponseCard(title, participants, refCat) {
    const S = window.AppScoring;
    const items = [];
    if (refCat && refCat.definicion && refCat.definicion.blocks) {
      refCat.definicion.blocks.forEach(b => b.items.forEach(it => items.push(it)));
    } else if (participants.length) {
      Object.keys(participants[0].resp).filter(k => k.indexOf('i') === 0).forEach((k, i) => items.push({ id: k, num: i + 1, text: k }));
    }

    let alertCnt = 0;
    const rowsData = items.map(it => {
      const scores = participants.map(pt => {
        const v = pt.resp[it.id], sev = S.getItemSeverity(pt.sid, it.id, v);
        if (sev === 'alert') alertCnt++;
        return { pt, v, sev };
      });
      const comms = participants.map(pt => ({ pt, text: String(pt.comm[pt.sid + '.' + it.id] || '').trim() })).filter(c => c.text);
      return { it, scores, comms };
    });

    const extras = (refCat && refCat.definicion && refCat.definicion.extra_fields) || [];

    return `
      <details class="manual-card" style="margin-bottom:10px;">
        <summary>
          <div style="min-width:0;">
            <div>${esc(title)}</div>
            <div class="small muted" style="font-weight:400;margin-top:3px;">
              ${participants.map(pt => `<span class="p-tag-inline" style="${pStyleTag(pt.idx)}">${esc(pt.label)}</span>`).join(' ')}
            </div>
          </div>
          ${alertCnt ? `<div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;"><span class="score-chip sev-alert" style="font-size:0.72rem;min-width:auto;padding:2px 7px;">${alertCnt} rojo</span></div>` : ''}
        </summary>
        <div style="padding:10px 12px 14px;border-top:1px solid var(--border);">
          <div class="table-wrap desktop-table-only">
            <table class="resp-table-unified">
              <thead>
                <tr>
                  <th class="resp-col-q">Pregunta y comentarios</th>
                  ${participants.map(pt => `<th class="resp-col-score"><span class="p-tag-inline" style="${pStyleTag(pt.idx)};margin:0;">${esc(pt.label)}</span></th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${rowsData.map(rd => `
                  <tr>
                    <td class="resp-col-q">
                      <div class="resp-q-main"><strong>${esc(rd.it.num)}.</strong> ${esc(rd.it.text)}</div>
                      ${rd.comms.length ? `
                        <div class="resp-q-comments">
                          ${rd.comms.map(c => `<div class="resp-comment-item" style="${pStyleBorder(c.pt.idx)}"><span class="p-tag-inline" style="${pStyleTag(c.pt.idx)}">${esc(c.pt.label)}</span>${esc(c.text)}</div>`).join('')}
                        </div>
                      ` : ''}
                    </td>
                    ${rd.scores.map(sc => `<td class="resp-col-score">${renderScoreChip(sc.pt.sid, rd.it.id, sc.v)}</td>`).join('')}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <div class="mobile-card-list">
            ${rowsData.map(rd => `
              <div class="m-row-card">
                <div class="resp-q-main"><strong>${esc(rd.it.num)}.</strong> ${esc(rd.it.text)}</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                  ${rd.scores.map(sc => `<span style="display:inline-flex;align-items:center;gap:4px;"><span class="p-tag-inline" style="${pStyleTag(sc.pt.idx)};margin:0;">${esc(sc.pt.label)}</span>${renderScoreChip(sc.pt.sid, rd.it.id, sc.v)}</span>`).join('')}
                </div>
                ${rd.comms.length ? `<div class="resp-q-comments">${rd.comms.map(c => `<div class="resp-comment-item" style="${pStyleBorder(c.pt.idx)}"><span class="p-tag-inline" style="${pStyleTag(c.pt.idx)}">${esc(c.pt.label)}</span>${esc(c.text)}</div>`).join('')}</div>` : ''}
              </div>
            `).join('')}
          </div>

          ${extras.length ? `
            <div class="card-subtle" style="margin-top:10px;margin-bottom:0;">
              ${participants.map(pt => `<div class="small" style="margin-bottom:4px;"><span class="p-tag-inline" style="${pStyleTag(pt.idx)}">${esc(pt.label)}</span> ${extras.map(ef => `<strong>${esc(ef.id)}:</strong> ${esc(S.formatAmbitos(pt.resp[ef.id]) || '—')}`).join(' · ')}</div>`).join('')}
            </div>
          ` : ''}
        </div>
      </details>`;
  }

  function render(ctx) {
    const { pacSubs, infSubs, state } = ctx;
    const S = window.AppScoring;
    if (!pacSubs.length && !infSubs.length) return '<div class="card"><p class="muted">No hay respuestas enviadas todavía.</p></div>';

    const selPac = pacSubs.find(s => s.token === state.selectedPacSubToken) || pacSubs[0] || null;
    if (selPac) state.selectedPacSubToken = selPac.token;

    const catMap = {};
    (state.data.catalogo || []).forEach(c => { catMap[c.scale_id] = c; });

    const infList = infSubs.map((sub, idx) => ({
      idx: idx + 1, sub, label: (sub.vinculo && String(sub.vinculo).trim()) || `Allegado ${idx + 1}`
    }));

    const pairedDefs = [
      { pacId: 'baars_infancia', infId: 'baars_infancia_allegado', title: 'BAARS-IV Infancia (5 a 12 años)' },
      { pacId: 'baars_actual',   infId: 'baars_actual_allegado',   title: 'BAARS-IV Actual + SCT (últimos 6 meses)' },
      { pacId: 'bdefs_lf',       infId: 'bdefs_lf_allegado',       title: 'BDEFS-LF — Funciones Ejecutivas (89 ítems)' },
      { pacId: 'bfis_lf',        infId: 'bfis_lf_allegado',        title: 'BFIS-LF — Deterioro Funcional (15 áreas)' }
    ];

    const blocksHtml = [], consumedPacIds = new Set(), consumedInfIds = new Set();

    pairedDefs.forEach(pd => {
      consumedPacIds.add(pd.pacId); consumedInfIds.add(pd.infId);
      const hasPac = !!(selPac && selPac.respuestas && selPac.respuestas[pd.pacId]);
      const matchingInf = infList.filter(x => x.sub.respuestas && x.sub.respuestas[pd.infId]);
      if (!hasPac && !matchingInf.length) return;
      const participants = [];
      if (hasPac) participants.push({ idx: 0, label: 'Paciente', sid: pd.pacId, resp: selPac.respuestas[pd.pacId], comm: selPac.comentarios || {} });
      matchingInf.forEach(x => participants.push({ idx: x.idx, label: x.label, sid: pd.infId, resp: x.sub.respuestas[pd.infId], comm: x.sub.comentarios || {} }));
      blocksHtml.push(renderUnifiedResponseCard(pd.title, participants, catMap[pd.pacId] || catMap[pd.infId]));
    });

    const remainingIds = [];
    if (selPac && selPac.respuestas) Object.keys(selPac.respuestas).forEach(sid => { if (!consumedPacIds.has(sid) && remainingIds.indexOf(sid) === -1) remainingIds.push(sid); });
    infList.forEach(x => { Object.keys((x.sub && x.sub.respuestas) || {}).forEach(sid => { if (!consumedInfIds.has(sid) && remainingIds.indexOf(sid) === -1) remainingIds.push(sid); }); });

    remainingIds.forEach(sid => {
      const participants = [];
      if (selPac && selPac.respuestas && selPac.respuestas[sid]) participants.push({ idx: 0, label: 'Paciente', sid, resp: selPac.respuestas[sid], comm: selPac.comentarios || {} });
      infList.forEach(x => { if (x.sub.respuestas && x.sub.respuestas[sid]) participants.push({ idx: x.idx, label: x.label, sid, resp: x.sub.respuestas[sid], comm: x.sub.comentarios || {} }); });
      if (!participants.length) return;
      const c = catMap[sid];
      blocksHtml.push(renderUnifiedResponseCard(c ? c.titulo : sid, participants, c));
    });

    const genComms = [];
    if (selPac && selPac.comentarios && selPac.comentarios._general) genComms.push({ idx: 0, label: 'Paciente', text: selPac.comentarios._general });
    infList.forEach(x => { if (x.sub.comentarios && x.sub.comentarios._general) genComms.push({ idx: x.idx, label: x.label, text: x.sub.comentarios._general }); });

    return `
      ${pacSubs.length > 1 ? `
        <div class="card" style="padding:12px 16px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <label class="small muted"><strong>Toma del paciente:</strong></label>
            <select id="sel-sub-resp" class="select" style="width:auto;min-width:220px;">
              ${pacSubs.map(s => `<option value="${esc(s.token)}" ${selPac && s.token === selPac.token ? 'selected' : ''}>${S.formatDateAR(s.fecha_envio)}</option>`).join('')}
            </select>
          </div>
        </div>
      ` : ''}

      <div class="card-subtle" style="margin-bottom:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between;">
        <span class="small muted">Escalas colapsadas por defecto. Los comentarios aparecen debajo de cada pregunta identificados por vínculo.</span>
        <div style="display:flex;gap:6px;align-items:center;">
          <span class="score-chip sev-warn" style="font-size:0.72rem;min-width:auto;padding:2px 8px;">Ámbar: precaución</span>
          <span class="score-chip sev-alert" style="font-size:0.72rem;min-width:auto;padding:2px 8px;">Terracota: mayor gravedad</span>
        </div>
      </div>

      ${genComms.length ? `<div class="card">${genComms.map(g => `<div class="resp-comment-item" style="${pStyleBorder(g.idx)};margin-bottom:6px;"><span class="p-tag-inline" style="${pStyleTag(g.idx)}">${esc(g.label)} (general)</span>${esc(g.text)}</div>`).join('')}</div>` : ''}

      ${blocksHtml.join('')}
    `;
  }

  return { render };
})();
