/**
 * Escalas Clínicas — Exportación Doble: Informe para el Paciente + Historia Clínica (v1.1.0)
 * - Un único botón "Exportar" abre el selector entre:
 *   1) Informe de devolución para el paciente (PDF A4 visual y comprensible)
 *   2) Resumen técnico para Historia Clínica (PDF A4 técnico + Copiar texto estructurado)
 */
window.AppReports = (function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function buildHcText(ctx) {
    const S = window.AppScoring;
    const { patient, submission, prevSubmission, informantSubmission, cgis, interviews, displayName, useRealName } = ctx;
    const sc = S.scoreSubmission(submission);
    const prevSc = prevSubmission ? S.scoreSubmission(prevSubmission) : null;
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento, submission.fecha_envio);
    const idLabel = useRealName ? `${displayName} (${patient.paciente_id})` : patient.paciente_id;

    const lines = [];
    lines.push('EVALUACIÓN PSICOMÉTRICA Y CLÍNICA — RESUMEN PARA HISTORIA CLÍNICA');
    lines.push('==================================================================');
    lines.push(`Paciente: ${idLabel} | Edad: ${age !== null ? age + ' años' : 's/d'} | Fecha nac.: ${S.formatDateAR(patient.fecha_nacimiento || patient.anio_nacimiento)} | Baremo BDEFS: ${patient.baremo_bdefs || patient.sexo || 'Combinado'}`);
    lines.push(`Toma evaluada: ${S.formatDateAR(submission.fecha_envio)} (${submission.rol}${submission.vinculo ? ' — ' + submission.vinculo : ''})`);
    if (prevSubmission) lines.push(`Toma previa de referencia: ${S.formatDateAR(prevSubmission.fecha_envio)}`);
    lines.push('');

    // Alerta de seguridad prioritaria
    if (sc.phq9 && sc.phq9.alertSafety) {
      lines.push(`[ALERTA DE SEGURIDAD] PHQ-9 Ítem 9 = ${sc.phq9.item9}/3 (ideación de muerte o autolesión). Requiere evaluación de riesgo en consulta.`);
      lines.push('');
    }

    lines.push('1. TDAH, FUNCIONES EJECUTIVAS, DETERIORO Y CDS');
    const bi = sc.baars_infancia || sc.baars_infancia_allegado;
    if (bi) {
      lines.push(`- BAARS-IV Infancia (5–12 a): Inatención ${bi.inat.count3}/9 (bruto ${bi.inat.sum}) | H/I ${bi.hi.count3}/9 (bruto ${bi.hi.sum}) — ${bi.levelLabel}. Ámbitos: ${bi.ambitos || 's/d'}.${bi.missingTotal ? ` [Omisiones: ${bi.missingTotal}]` : ''}`);
    }
    const ba = sc.baars_actual || sc.baars_actual_allegado;
    if (ba) {
      let delta = '';
      if (prevSc && prevSc.baars_actual) {
        const dI = ba.inat.count3 - prevSc.baars_actual.inat.count3;
        const dH = ba.hi.count3 - prevSc.baars_actual.hi.count3;
        delta = ` [Delta vs. previa: Inat ${dI >= 0 ? '+' : ''}${dI}, H/I ${dH >= 0 ? '+' : ''}${dH}]`;
      }
      lines.push(`- BAARS-IV Actual (6 m): Inatención ${ba.inat.count3}/9 (bruto ${ba.inat.sum}) | H/I ${ba.hi.count3}/9 (Hip ${ba.hip.count3}/5, Imp ${ba.imp.count3}/4; bruto ${ba.hi.sum}) | SCT ${ba.sct.count3}/9 (bruto ${ba.sct.sum}) — ${ba.levelLabel}.${delta}`);
      lines.push(`  Edad inicio referida: ${ba.edad_inicio || 's/d'} | Ámbitos actuales: ${ba.ambitos || 's/d'}.${ba.missingTotal ? ` [Omisiones: ${ba.missingTotal}]` : ''}`);
    }
    const bd = sc.bdefs_lf || sc.bdefs_lf_allegado;
    if (bd) {
      let delta = '';
      if (prevSc && prevSc.bdefs_lf) {
        const dB = bd.total.sum - prevSc.bdefs_lf.total.sum;
        delta = ` [Delta vs. previa: ${dB >= 0 ? '+' : ''}${dB}]`;
      }
      const dimTxt = bd.dimensions.map(d => `${d.label}: ${d.sum} (media ${S.formatNum(d.mean, 2)})`).join(' · ');
      lines.push(`- BDEFS-LF: Total ${bd.total.sum}/356 (media ${S.formatNum(bd.total.mean, 2)}; ítems ≥3: ${bd.total.count3}/89) — ${bd.levelLabel}.${delta}${bd.missingTotal ? ` [Omisiones: ${bd.missingTotal}]` : ''}`);
      lines.push(`  Dimensiones: ${dimTxt}.`);
    }
    const bf = sc.bfis_lf || sc.bfis_lf_allegado;
    if (bf) {
      let delta = '';
      if (prevSc && prevSc.bfis_lf && bf.mean !== null && prevSc.bfis_lf.mean !== null) {
        const dF = bf.mean - prevSc.bfis_lf.mean;
        delta = ` [Delta vs. previa: ${dF >= 0 ? '+' : ''}${S.formatNum(dF, 2)}]`;
      }
      const affected = bf.domains.filter(d => d.value !== null && d.value >= 5).map(d => `${d.name} (${d.value}/9)`).join(', ');
      lines.push(`- BFIS-LF: Media ${S.formatNum(bf.mean, 2)}/9 (sobre ${bf.validCount} áreas; NO=${bf.noCount}) | Áreas ≥5: ${bf.relCount} | Áreas ≥7: ${bf.severeCount} — ${bf.levelLabel}.${delta}`);
      if (affected) lines.push(`  Áreas relevantes (≥5): ${affected}.`);
    }
    if (sc.aci_cds) {
      lines.push(`- ACI (CDS): Núcleo discriminante 10 ítems = ${sc.aci_cds.core10.sum}/30 (media ${S.formatNum(sc.aci_cds.core10.mean, 2)}) | Total 16 ítems = ${sc.aci_cds.total.sum}/48 — ${sc.aci_cds.levelLabel}.`);
    }
    lines.push('');

    // Comorbilidades
    if (sc.gad7 || sc.mdq || sc.isi || sc.phq9) {
      lines.push('2. TAMIZAJE DE COMORBILIDADES');
      if (sc.gad7) lines.push(`- GAD-7 (Ansiedad): ${sc.gad7.sum}/21 — ${sc.gad7.band}.`);
      if (sc.phq9) lines.push(`- PHQ-9 (Depresión): ${sc.phq9.sum}/27 — ${sc.phq9.band} | Ítem 9 = ${sc.phq9.item9}/3 | Impacto: ${sc.phq9.impacto || 's/d'}.`);
      if (sc.isi)  lines.push(`- ISI (Insomnio): ${sc.isi.sum}/28 — ${sc.isi.band}.`);
      if (sc.mdq)  lines.push(`- MDQ (Trastorno bipolar): ${sc.mdq.resultado} (${sc.mdq.yesCount}/13 Sí · P2 concurrencia: ${sc.mdq.p2 || 's/d'} · P3 impacto: ${sc.mdq.p3 || 's/d'} · P4 flia: ${sc.mdq.p4 || 's/d'} · P5 dx previo: ${sc.mdq.p5 || 's/d'} | Act. Positiva ${sc.mdq.actPos}/5, Act. Negativa ${sc.mdq.actNeg}/5).`);
      lines.push('');
    }

    // Entrevistas heteroadministradas (DIVA-5)
    if (interviews && interviews.length) {
      lines.push('3. ENTREVISTAS HETEROADMINISTRADAS EN CONSULTA');
      interviews.forEach(ev => {
        const r = ev.resumen || S.scoreDiva5(ev.datos || {});
        const d = ev.datos || {};
        lines.push(`- DIVA-5 (${S.formatDateAR(ev.fecha)} · ${ev.estado}): Adultez A=${r.adulto_a}/9, H/I=${r.adulto_hi}/9 | Infancia A=${r.infancia_a}/9, H/I=${r.infancia_hi}/9.`);
        lines.push(`  Criterio B (inicio <12 a): ${d.criterio_b ? d.criterio_b.desde_siempre : 's/d'}${d.criterio_b && d.criterio_b.edad_inicio ? ' (' + d.criterio_b.edad_inicio + ' años)' : ''} | C/D ≥2 campos: Adulto ${d.disfuncion_adulto_ge2 || 's/d'}, Infancia ${d.disfuncion_infancia_ge2 || 's/d'} | Criterio E descartado: ${d.criterio_e_descartado || 's/d'}${d.criterio_e_otro ? ' (' + d.criterio_e_otro + ')' : ''}.`);
        lines.push(`  Conclusión DIVA-5: ${r.diagnostico_label || 'Sin definir'}${r.gravedad ? ' · Gravedad: ' + r.gravedad : ''}${r.remision_parcial ? ' · En remisión parcial' : ''}.`);
        if (d.particularidades) lines.push(`  Observaciones DIVA-5: ${d.particularidades}`);
      });
      lines.push('');
    }

    // Contraste con allegado
    if (informantSubmission) {
      const comp = S.comparePatientVsInformant(submission, informantSubmission);
      const disc = comp.filter(c => c.discrepante);
      lines.push(`4. CONTRASTE CON ALLEGADO (${informantSubmission.vinculo || 'Informante'} · ${S.formatDateAR(informantSubmission.fecha_envio)})`);
      if (!comp.length) lines.push('- Sin escalas equivalentes en común.');
      else if (!disc.length) lines.push('- Concordancia general aceptable entre autorreporte e informante en las escalas compartidas.');
      else {
        lines.push(`- Discrepancias destacadas (≥18% del rango): ${disc.map(x => `${x.label} (Pac ${x.pVal} vs. All ${x.iVal})`).join('; ')}.`);
      }
      lines.push('');
    }

    // CGI
    if (cgis && cgis.length) {
      const latest = cgis[0];
      lines.push(`5. IMPRESIÓN CLÍNICA GLOBAL (CGI — ${S.formatDateAR(latest.fecha)})`);
      lines.push(`- CGI-S: ${latest.cgi_s ? S.CGI_S_LABELS[latest.cgi_s] : '—'} | CGI-I: ${latest.cgi_i ? S.CGI_I_LABELS[latest.cgi_i] : '—'}${latest.notas ? ' | Nota: ' + latest.notas : ''}`);
      lines.push('');
    }

    // Comentarios textuales del paciente
    const commEntries = Object.entries(submission.comentarios || {}).filter(([, v]) => String(v || '').trim() !== '');
    if (commEntries.length) {
      lines.push('6. COMENTARIOS TEXTUALES RELEVANTES DEL EVALUADO');
      commEntries.forEach(([k, v]) => lines.push(`- [${k}]: "${String(v).trim()}"`));
      lines.push('');
    }

    return lines.join('\n').trim();
  }

  function buildPatientPrintHtml(ctx, opts) {
    const S = window.AppScoring;
    const C = window.AppCharts;
    const { patient, submission, displayName } = ctx;
    const sc = S.scoreSubmission(submission);
    const chosen = opts.scales;
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento, submission.fecha_envio);
    const patLabel = opts.useRealName ? `${displayName} (${patient.paciente_id})` : patient.paciente_id;

    const kpis = [];
    const ba = sc.baars_actual || sc.baars_actual_allegado;
    const bd = sc.bdefs_lf || sc.bdefs_lf_allegado;
    const bf = sc.bfis_lf || sc.bfis_lf_allegado;
    if (ba && chosen.indexOf('baars') !== -1) {
      kpis.push({ l: 'Inatención actual', v: `${ba.inat.count3}/9`, s: 'Síntomas frecuentes (≥3)' });
      kpis.push({ l: 'Hiperact. / Impuls.', v: `${ba.hi.count3}/9`, s: 'Síntomas frecuentes (≥3)' });
    }
    if (bd && chosen.indexOf('bdefs') !== -1) kpis.push({ l: 'Funciones Ejecutivas', v: S.formatNum(bd.total.mean, 2), s: 'Promedio BDEFS (1 a 4)' });
    if (bf && chosen.indexOf('bfis') !== -1)  kpis.push({ l: 'Impacto funcional', v: `${S.formatNum(bf.mean, 1)}/9`, s: `${bf.relCount} áreas relevantes (≥5)` });

    let baarsSvg = '';
    if (chosen.indexOf('baars') !== -1 && (sc.baars_infancia || sc.baars_actual)) {
      const bi = sc.baars_infancia;
      baarsSvg = C.svgVerticalBars([
        { label: 'Inatención\n(síntomas)', v1: bi ? bi.inat.count3 : 0, v2: ba ? ba.inat.count3 : 0 },
        { label: 'Hiperact./Imp.\n(síntomas)', v1: bi ? bi.hi.count3 : 0, v2: ba ? ba.hi.count3 : 0 },
        { label: 'SCT / CDS\n(actual)', v1: 0, v2: ba ? ba.sct.count3 : 0 }
      ], {
        maxVal: 9,
        seriesLabels: ['Infancia (5–12)', 'Actualidad (6 m)'],
        colors: ['#64748B', '#1E3A5F'],
        cutoffs: [{ value: 5, label: 'Ref. adulto (5)', color: '#B45309' }]
      });
    }

    let bdefsSvg = '', bdefsTable = '';
    if (chosen.indexOf('bdefs') !== -1 && bd) {
      bdefsSvg = C.svgRadar(bd.dimensions);
      const descMap = {
        tiempo: 'Planificación, manejo de plazos y organización del tiempo.',
        org: 'Ordenar ideas, sostener secuencias y resolver problemas.',
        autocontrol: 'Frenar impulsos y regular respuestas antes de actuar.',
        motivacion: 'Iniciar y sostener el esfuerzo en tareas exigentes.',
        emocional: 'Modular frustración, impaciencia e intensidad emocional.'
      };
      bdefsTable = `<table class="print-hc-table"><thead><tr><th>Dimensión ejecutiva</th><th>Qué refleja en lo cotidiano</th><th>Intensidad</th></tr></thead><tbody>
        ${bd.dimensions.map(d => `<tr><td><strong>${esc(d.label)}</strong></td><td>${esc(descMap[d.key] || '')}</td><td><strong>${S.formatPct(d.pct)}</strong></td></tr>`).join('')}
      </tbody></table>`;
    }

    let bfisSvg = '';
    if (chosen.indexOf('bfis') !== -1 && bf) {
      bfisSvg = C.svgHorizontalBars(bf.domains.map(d => ({ label: d.name, value: d.value, isNo: d.isNo })), 9);
    }

    let extraHtml = '';
    const extraList = [];
    if (chosen.indexOf('aci') !== -1 && sc.aci_cds) extraList.push(`<li><strong>Desconexión cognitiva (ACI):</strong> núcleo ${sc.aci_cds.core10.sum}/30 (${sc.aci_cds.levelLabel}).</li>`);
    if (chosen.indexOf('gad7') !== -1 && sc.gad7)   extraList.push(`<li><strong>Ansiedad (GAD-7):</strong> ${sc.gad7.sum}/21 (${sc.gad7.band}).</li>`);
    if (chosen.indexOf('isi') !== -1 && sc.isi)     extraList.push(`<li><strong>Sueño (ISI):</strong> ${sc.isi.sum}/28 (${sc.isi.band}).</li>`);
    if (chosen.indexOf('phq9') !== -1 && sc.phq9)   extraList.push(`<li><strong>Estado de ánimo (PHQ-9):</strong> ${sc.phq9.sum}/27 (${sc.phq9.band}).</li>`);
    if (extraList.length) extraHtml = `<div class="print-section"><h2>Otras dimensiones evaluadas</h2><ul style="margin:0;padding-left:18px;font-size:9.5pt;">${extraList.join('')}</ul></div>`;

    return `
      <div class="print-header">
        <h1>${esc(window.APP_CONFIG.APP_HEADER_TITLE)}</h1>
        <p>Informe de devolución de escalas · ${esc(window.APP_CONFIG.CLINICIAN_SUBTITLE)}</p>
      </div>
      <div class="print-meta">
        <div><strong>Paciente:</strong> ${esc(patLabel)}${age !== null ? ` · ${age} años` : ''}</div>
        <div><strong>Fecha de evaluación:</strong> ${S.formatDateAR(submission.fecha_envio)}</div>
      </div>
      ${kpis.length ? `<div class="print-kpis">${kpis.map(k => `<div class="print-kpi"><div class="pk-l">${esc(k.l)}</div><div class="pk-v">${esc(k.v)}</div><div class="pk-s">${esc(k.s)}</div></div>`).join('')}</div>` : ''}
      ${(baarsSvg || bdefsSvg) ? `<div class="print-section"><h2>Perfil de atención y funciones ejecutivas</h2><div class="print-charts-2">
        ${baarsSvg ? `<div class="print-chart-card"><div style="font-size:9pt;font-weight:700;margin-bottom:4px;">Síntomas atencionales y de actividad</div>${baarsSvg}</div>` : ''}
        ${bdefsSvg ? `<div class="print-chart-card"><div style="font-size:9pt;font-weight:700;margin-bottom:4px;">Funciones ejecutivas cotidianas</div>${bdefsSvg}</div>` : ''}
      </div>${bdefsTable}</div>` : ''}
      ${bfisSvg ? `<div class="print-section"><h2>Impacto en áreas de la vida diaria (0 a 9)</h2><div class="print-chart-card">${bfisSvg}</div></div>` : ''}
      ${extraHtml}
      ${opts.notes ? `<div class="print-section"><h2>Observaciones y acuerdos terapéuticos</h2><div class="print-notes">${esc(opts.notes)}</div></div>` : ''}
      <div class="print-footer"><strong>Nota clínica:</strong> Las escalas de autorreporte son herramientas de apoyo y seguimiento; no constituyen un diagnóstico por sí solas y se interpretan siempre integradas a la entrevista clínica.</div>
    `;
  }

  function buildHcPrintHtml(ctx, hcText, extraNotes) {
    const S = window.AppScoring;
    const { patient, submission, displayName, useRealName } = ctx;
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento, submission.fecha_envio);
    const patLabel = useRealName ? `${displayName} (${patient.paciente_id})` : patient.paciente_id;
    return `
      <div class="print-header">
        <h1>Resumen Técnico para Historia Clínica</h1>
        <p>${esc(window.APP_CONFIG.APP_HEADER_TITLE)} · Emitido el ${S.formatDateAR(new Date().toISOString())}</p>
      </div>
      <div class="print-meta">
        <div><strong>Paciente:</strong> ${esc(patLabel)} · <strong>Edad:</strong> ${age !== null ? age + ' años' : 's/d'} · <strong>Baremo BDEFS:</strong> ${esc(patient.baremo_bdefs || patient.sexo || 'Combinado')}</div>
        <div><strong>Evaluación:</strong> ${S.formatDateAR(submission.fecha_envio)}</div>
      </div>
      <div class="print-hc-block" style="white-space:pre-wrap;font-family:inherit;line-height:1.45;">${esc(hcText)}</div>
      ${extraNotes ? `<div class="print-section"><h2>Nota adicional del profesional</h2><div class="print-notes">${esc(extraNotes)}</div></div>` : ''}
    `;
  }

  function openExportModal(ctx, showToast) {
    const { patient, submission, displayName, vaultUnlocked } = ctx;
    const sc = window.AppScoring.scoreSubmission(submission);
    const hasRealName = vaultUnlocked && displayName !== patient.paciente_id;
    let mode = 'paciente'; // 'paciente' | 'hc'

    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';

    function render() {
      const avail = [
        { k: 'baars', l: 'BAARS-IV (Infancia y Actualidad)', ok: !!(sc.baars_infancia || sc.baars_actual) },
        { k: 'bdefs', l: 'BDEFS-LF (Funciones Ejecutivas)', ok: !!sc.bdefs_lf },
        { k: 'bfis',  l: 'BFIS-LF (Impacto funcional)', ok: !!sc.bfis_lf },
        { k: 'aci',   l: 'ACI (Desconexión Cognitiva / CDS)', ok: !!sc.aci_cds },
        { k: 'gad7',  l: 'GAD-7 (Ansiedad)', ok: !!sc.gad7 },
        { k: 'isi',   l: 'ISI (Sueño)', ok: !!sc.isi },
        { k: 'phq9',  l: 'PHQ-9 (Estado de ánimo)', ok: !!sc.phq9 }
      ].filter(x => x.ok);

      const hcText = buildHcText({ ...ctx, useRealName: hasRealName });

      modal.innerHTML = `
        <div class="modal-card" style="max-width:680px;">
          <div class="card-header" style="margin-bottom:10px;">
            <div>
              <h3 class="card-title">Exportar informe</h3>
              <p class="card-desc">Elegí el formato según el destinatario: devolución clara para el paciente o resumen técnico para tu historia clínica.</p>
            </div>
            <button type="button" class="btn btn-sm btn-ghost" id="exp-x">✕</button>
          </div>

          <div style="display:flex;gap:8px;margin-bottom:14px;">
            <button type="button" class="btn ${mode === 'paciente' ? 'btn-primary' : ''}" id="exp-mode-pac" style="flex:1;">Para el paciente (PDF)</button>
            <button type="button" class="btn ${mode === 'hc' ? 'btn-primary' : ''}" id="exp-mode-hc" style="flex:1;">Para Historia Clínica (PDF / Texto)</button>
          </div>

          ${mode === 'paciente' ? `
            <div class="field">
              <label>Identificación en el encabezado del PDF</label>
              <select id="exp-pac-id" class="select">
                ${hasRealName ? `<option value="name">Nombre real (${esc(displayName)}) y código</option>` : ''}
                <option value="code">Solo código (${esc(patient.paciente_id)})</option>
              </select>
            </div>
            <div class="field">
              <label>Secciones a incluir</label>
              ${avail.map(x => `<label class="scale-check-item"><input type="checkbox" name="exp-sc" value="${x.k}" checked><span>${esc(x.l)}</span></label>`).join('')}
            </div>
            <div class="field">
              <label>Observaciones y acuerdos para el paciente (opcional)</label>
              <textarea id="exp-pac-notes" class="textarea" placeholder="Ej.: Fortalezas observadas, áreas priorizadas y próximos pasos acordados..."></textarea>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn" id="exp-cancel">Cancelar</button>
              <button type="button" class="btn btn-primary" id="exp-print-pac">Imprimir / Guardar PDF para paciente</button>
            </div>
          ` : `
            <div class="field">
              <label>Identificación en el resumen de Historia Clínica</label>
              <select id="exp-hc-id" class="select">
                ${hasRealName ? `<option value="name">Nombre real (${esc(displayName)}) y código</option>` : ''}
                <option value="code">Solo código (${esc(patient.paciente_id)})</option>
              </select>
            </div>
            <div class="field">
              <label>Texto técnico estructurado (editable antes de copiar o imprimir)</label>
              <textarea id="exp-hc-text" class="hc-preview-box">${esc(hcText)}</textarea>
            </div>
            <div class="field">
              <label>Nota adicional del profesional para el PDF (opcional)</label>
              <textarea id="exp-hc-notes" class="textarea" rows="2" placeholder="Impresión diagnóstica, conducta terapéutica o plan de seguimiento..."></textarea>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn" id="exp-cancel">Cancelar</button>
              <button type="button" class="btn btn-accent" id="exp-copy-hc">Copiar texto estructurado para HC</button>
              <button type="button" class="btn btn-primary" id="exp-print-hc">Imprimir / Guardar PDF técnico (HC)</button>
            </div>
          `}
        </div>
      `;

      modal.querySelector('#exp-x').addEventListener('click', () => modal.remove());
      modal.querySelector('#exp-cancel').addEventListener('click', () => modal.remove());
      modal.querySelector('#exp-mode-pac').addEventListener('click', () => { mode = 'paciente'; render(); });
      modal.querySelector('#exp-mode-hc').addEventListener('click', () => { mode = 'hc'; render(); });

      if (mode === 'paciente') {
        modal.querySelector('#exp-print-pac').addEventListener('click', () => {
          const scales = Array.from(modal.querySelectorAll('input[name="exp-sc"]:checked')).map(el => el.value);
          const useRealName = modal.querySelector('#exp-pac-id').value === 'name';
          const notes = modal.querySelector('#exp-pac-notes').value.trim();
          const pr = document.getElementById('print-report');
          pr.innerHTML = buildPatientPrintHtml(ctx, { scales, useRealName, notes });
          modal.remove();
          setTimeout(() => window.print(), 120);
        });
      } else {
        const selId = modal.querySelector('#exp-hc-id');
        const txtBox = modal.querySelector('#exp-hc-text');
        selId.addEventListener('change', () => {
          txtBox.value = buildHcText({ ...ctx, useRealName: selId.value === 'name' });
        });
        modal.querySelector('#exp-copy-hc').addEventListener('click', () => {
          navigator.clipboard.writeText(txtBox.value).then(() => showToast('Resumen técnico copiado para Historia Clínica.'));
        });
        modal.querySelector('#exp-print-hc').addEventListener('click', () => {
          const useRealName = selId.value === 'name';
          const notes = modal.querySelector('#exp-hc-notes').value.trim();
          const pr = document.getElementById('print-report');
          pr.innerHTML = buildHcPrintHtml({ ...ctx, useRealName }, txtBox.value, notes);
          modal.remove();
          setTimeout(() => window.print(), 120);
        });
      }
    }

    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    render();
  }

  return { openExportModal, buildHcText };
})();
