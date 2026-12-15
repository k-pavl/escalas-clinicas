/**
 * Escalas Clínicas — Exportación Doble: Paciente + Historia Clínica (v1.3.0)
 */
window.AppReports = (function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function buildHcText(ctx) {
    const S = window.AppScoring;
    const { patient, submission, prevSubmission, informantSubmissions, cgis, interviews, displayName, useRealName } = ctx;
    const sc = submission ? S.scoreSubmission(submission) : {}, prevSc = prevSubmission ? S.scoreSubmission(prevSubmission) : null;
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento, submission ? submission.fecha_envio : '');
    const idLabel = useRealName ? `${displayName} (${patient.paciente_id})` : patient.paciente_id;

    const lines = [
      'EVALUACIÓN PSICOMÉTRICA Y CLÍNICA — RESUMEN PARA HISTORIA CLÍNICA',
      '==================================================================',
      `Paciente: ${idLabel} | Edad: ${age !== null ? age + ' años' : 's/d'} | Fecha nac.: ${S.formatDateAR(patient.fecha_nacimiento || patient.anio_nacimiento)} | Baremo BDEFS: ${patient.baremo_bdefs || patient.sexo || 'Combinado'}`
    ];
    if (submission) lines.push(`Toma principal: ${S.formatDateAR(submission.fecha_envio)} (${submission.rol}${submission.vinculo ? ' — ' + submission.vinculo : ''})`);
    if (prevSubmission) lines.push(`Toma previa de referencia: ${S.formatDateAR(prevSubmission.fecha_envio)}`);
    lines.push('');

    if (sc.phq9 && sc.phq9.alertSafety) lines.push(`[ALERTA DE SEGURIDAD] PHQ-9 Ítem 9 = ${sc.phq9.item9}/3.`);
    if (sc.msi_bpd && sc.msi_bpd.alertSafety) lines.push('[ALERTA DE SEGURIDAD] MSI-BPD Ítem 2 positivo (antecedente de autolesiones / intento suicida).');
    (interviews || []).forEach(ev => {
      const r = S.scoreInterview(ev.instrumento_id, ev.datos);
      if (ev.instrumento_id === 'cssrs' && r.alertSafety) lines.push(`[ALERTA DE SEGURIDAD] C-SSRS (${S.formatDateAR(ev.fecha)}): ${r.label}.`);
      if (ev.instrumento_id === 'madrs' && r.alertSafety) lines.push(`[ALERTA DE SEGURIDAD] MADRS (${S.formatDateAR(ev.fecha)}): Ítem 10 = ${r.item10}/6.`);
    });
    if (lines[lines.length - 1] !== '') lines.push('');

    const bi = sc.baars_infancia || sc.baars_infancia_allegado, ba = sc.baars_actual || sc.baars_actual_allegado, bd = sc.bdefs_lf || sc.bdefs_lf_allegado, bf = sc.bfis_lf || sc.bfis_lf_allegado;
    if (sc.asrs_v11 || sc.wurs25 || bi || ba || bd || bf || sc.aci_cds) {
      lines.push('1. TDAH, FUNCIONES EJECUTIVAS, DETERIORO Y CDS');
      if (sc.asrs_v11) lines.push(`- ASRS v1.1 (OMS): Parte A = ${sc.asrs_v11.partAShaded}/6 zona sombreada | Total = ${sc.asrs_v11.total.sum}/72 — ${sc.asrs_v11.levelLabel}.`);
      if (sc.wurs25)   lines.push(`- WURS-25 (infancia): ${sc.wurs25.sum}/100 — ${sc.wurs25.levelLabel}.`);
      if (bi) lines.push(`- BAARS-IV Infancia: Inatención ${bi.inat.count3}/9 (bruto ${bi.inat.sum}) | H/I ${bi.hi.count3}/9 (bruto ${bi.hi.sum}) — ${bi.levelLabel}. Ámbitos: ${bi.ambitos || 's/d'}.`);
      if (ba) {
        let delta = '';
        if (prevSc && prevSc.baars_actual) { const dI = ba.inat.count3 - prevSc.baars_actual.inat.count3, dH = ba.hi.count3 - prevSc.baars_actual.hi.count3; delta = ` [Delta: Inat ${dI >= 0 ? '+' : ''}${dI}, H/I ${dH >= 0 ? '+' : ''}${dH}]`; }
        lines.push(`- BAARS-IV Actual: Inatención ${ba.inat.count3}/9 (bruto ${ba.inat.sum}) | H/I ${ba.hi.count3}/9 (Hip ${ba.hip.count3}/5, Imp ${ba.imp.count3}/4) | SCT ${ba.sct.count3}/9 — ${ba.levelLabel}.${delta}`);
        lines.push(`  Edad inicio: ${ba.edad_inicio || 's/d'} | Ámbitos actuales: ${ba.ambitos || 's/d'}.`);
      }
      if (bd) {
        lines.push(`- BDEFS-LF: Total ${bd.total.sum}/356 (media ${S.formatNum(bd.total.mean, 2)}; ≥3 en ${bd.total.count3}/89) — ${bd.levelLabel}.`);
        lines.push(`  Dimensiones: ${bd.dimensions.map(d => `${d.label}: ${d.sum} (media ${S.formatNum(d.mean, 2)})`).join(' · ')}.`);
      }
      if (bf) {
        const aff = bf.domains.filter(d => d.value !== null && d.value >= 5).map(d => `${d.name} (${d.value}/9)`).join(', ');
        lines.push(`- BFIS-LF: Media ${S.formatNum(bf.mean, 2)}/9 (${bf.validCount} áreas; NO=${bf.noCount}) | ≥5: ${bf.relCount} | ≥7: ${bf.severeCount} — ${bf.levelLabel}.`);
        if (aff) lines.push(`  Áreas relevantes: ${aff}.`);
      }
      if (sc.aci_cds) lines.push(`- ACI (CDS): Núcleo 10 = ${sc.aci_cds.core10.sum}/30 (media ${S.formatNum(sc.aci_cds.core10.mean, 2)}) | Total 16 = ${sc.aci_cds.total.sum}/48 — ${sc.aci_cds.levelLabel}.`);
      lines.push('');
    }
    if (sc.mdq || sc.hcl32 || sc.bsds || sc.phq9 || sc.gad7 || sc.isi) {
      lines.push('2. ÁNIMO, ESPECTRO BIPOLAR, ANSIEDAD Y SUEÑO');
      if (sc.mdq)   lines.push(`- MDQ: ${sc.mdq.resultado} (${sc.mdq.yesCount}/13 Sí · P2: ${sc.mdq.p2 || 's/d'} · P3: ${sc.mdq.p3 || 's/d'} | Act. Pos ${sc.mdq.actPos}/5, Neg ${sc.mdq.actNeg}/5).`);
      if (sc.hcl32) lines.push(`- HCL-32: ${sc.hcl32.yesCount}/32 Sí — ${sc.hcl32.levelLabel} (F1 ${sc.hcl32.f1Activo}/${sc.hcl32.f1Max} · F2 ${sc.hcl32.f2Irritable}/${sc.hcl32.f2Max}${sc.hcl32.duracion ? ' · Duración: ' + sc.hcl32.duracion : ''}).`);
      if (sc.bsds)  lines.push(`- BSDS: ${sc.bsds.sum}/25 (frases ${sc.bsds.checked}/19 + ajuste ${sc.bsds.adjPts}) — ${sc.bsds.levelLabel}.`);
      if (sc.phq9)  lines.push(`- PHQ-9: ${sc.phq9.sum}/27 — ${sc.phq9.band} | Ítem 9 = ${sc.phq9.item9}/3 | Impacto: ${sc.phq9.impacto || 's/d'}.`);
      if (sc.gad7)  lines.push(`- GAD-7: ${sc.gad7.sum}/21 — ${sc.gad7.band}.`);
      if (sc.isi)   lines.push(`- ISI: ${sc.isi.sum}/28 — ${sc.isi.band}.`);
      lines.push('');
    }
    if (sc.raads14 || sc.aq50 || sc.raads_r || sc.cat_q) {
      lines.push('2B. ESPECTRO AUTISTA (TEA / CEA) Y CAMUFLAJE');
      if (sc.raads14) lines.push(`- RAADS-14 Screen: ${sc.raads14.sum}/42 — ${sc.raads14.levelLabel} (${sc.raads14.subscales.map(s => `${s.label} ${s.sum}/${s.max}`).join(' · ')}).`);
      if (sc.aq50)    lines.push(`- AQ-50: ${sc.aq50.sum}/50 — ${sc.aq50.levelLabel} (${sc.aq50.subscales.map(s => `${s.label} ${s.sum}/10`).join(' · ')}).`);
      if (sc.raads_r) lines.push(`- RAADS-R: ${sc.raads_r.sum}/240 — ${sc.raads_r.levelLabel} (${sc.raads_r.subscales.map(s => `${s.label} ${s.sum}/${s.max}`).join(' · ')}).`);
      if (sc.cat_q)   lines.push(`- CAT-Q (Camuflaje): ${sc.cat_q.sum}/175 — ${sc.cat_q.levelLabel} (${sc.cat_q.subscales.map(s => `${s.label} ${s.sum}/${s.max}`).join(' · ')}).`);
      lines.push('');
    }
    if (sc.msi_bpd || sc.pcl5 || sc.audit) {
      lines.push('2C. TAMIZAJES DIFERENCIALES (TLP, TEPT, ALCOHOL)');
      if (sc.msi_bpd) lines.push(`- MSI-BPD (TLP): ${sc.msi_bpd.yesCount}/10 Sí — ${sc.msi_bpd.levelLabel}.`);
      if (sc.pcl5)    lines.push(`- PCL-5 (TEPT): ${sc.pcl5.sum}/80 — ${sc.pcl5.levelLabel} (${sc.pcl5.clusters.map(c => `${c.key}=${c.sum}`).join(' · ')}).`);
      if (sc.audit)   lines.push(`- AUDIT (OMS): ${sc.audit.sum}/40 (AUDIT-C ${sc.audit.auditC}/12) — ${sc.audit.levelLabel}.`);
      lines.push('');
    }
    if (interviews && interviews.length) {
      lines.push('3. EVALUACIONES HETEROADMINISTRADAS EN CONSULTA');
      interviews.forEach(ev => {
        const r = S.scoreInterview(ev.instrumento_id, ev.datos);
        if (ev.instrumento_id === 'diva5') lines.push(`- DIVA-5 (${S.formatDateAR(ev.fecha)}): Adultez A=${r.adulto_a}/9 H/I=${r.adulto_hi}/9 | Infancia A=${r.infancia_a}/9 H/I=${r.infancia_hi}/9 → ${r.diagnostico_label}.`);
        else if (ev.instrumento_id === 'cssrs') lines.push(`- C-SSRS (${S.formatDateAR(ev.fecha)}): ${r.label}.`);
        else if (ev.instrumento_id === 'madrs') lines.push(`- MADRS (${S.formatDateAR(ev.fecha)}): ${r.total}/60 — ${r.label}.`);
        else if (ev.instrumento_id === 'ymrs')  lines.push(`- YMRS (${S.formatDateAR(ev.fecha)}): ${r.total}/60 — ${r.label}.`);
        else if (ev.instrumento_id === 'bipolarity_index') lines.push(`- Bipolarity Index (${S.formatDateAR(ev.fecha)}): ${r.total}/100 — ${r.label}.`);
      });
      lines.push('');
    }
    if (informantSubmissions && informantSubmissions.length) {
      lines.push(`4. INFORMES DE ALLEGADOS (${informantSubmissions.length})`);
      informantSubmissions.forEach((inf, idx) => {
        const isc = S.scoreSubmission(inf), rel = inf.vinculo || `Allegado ${idx + 1}`, parts = [];
        if (isc.baars_infancia_allegado) parts.push(`BAARS Inf A=${isc.baars_infancia_allegado.inat.count3}/9 H/I=${isc.baars_infancia_allegado.hi.count3}/9`);
        if (isc.baars_actual_allegado)   parts.push(`BAARS Act A=${isc.baars_actual_allegado.inat.count3}/9 H/I=${isc.baars_actual_allegado.hi.count3}/9`);
        if (isc.bdefs_lf_allegado)       parts.push(`BDEFS media=${S.formatNum(isc.bdefs_lf_allegado.total.mean, 2)}`);
        if (isc.bfis_lf_allegado)        parts.push(`BFIS media=${S.formatNum(isc.bfis_lf_allegado.mean, 2)}/9`);
        lines.push(`- ${rel} (${S.formatDateAR(inf.fecha_envio)}): ${parts.join(' | ') || 'Sin datos'}.`);
      });
      lines.push('');
    }
    if (cgis && cgis.length) {
      const l = cgis[0];
      lines.push(`5. CGI (${S.formatDateAR(l.fecha)}): CGI-S ${l.cgi_s ? S.CGI_S_LABELS[l.cgi_s] : '—'} | CGI-I ${l.cgi_i ? S.CGI_I_LABELS[l.cgi_i] : '—'}${l.notas ? ' | ' + l.notas : ''}`);
      lines.push('');
    }
    if (submission && submission.comentarios) {
      const comms = Object.entries(submission.comentarios).filter(([, v]) => String(v || '').trim() !== '');
      if (comms.length) { lines.push('6. COMENTARIOS TEXTUALES'); comms.forEach(([k, v]) => lines.push(`- [${k}]: "${String(v).trim()}"`)); }
    }
    return lines.join('\n').trim();
  }

  function buildPatientPrintHtml(ctx, opts) {
    const S = window.AppScoring, C = window.AppCharts, { patient, submission, displayName } = ctx;
    const sc = submission ? S.scoreSubmission(submission) : {}, chosen = opts.scales;
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento, submission ? submission.fecha_envio : '');
    const patLabel = opts.useRealName ? `${displayName} (${patient.paciente_id})` : patient.paciente_id;
    const kpis = [], ba = sc.baars_actual, bd = sc.bdefs_lf, bf = sc.bfis_lf;
    if (ba && chosen.indexOf('baars') !== -1) { kpis.push({ l: 'Inatención actual', v: `${ba.inat.count3}/9`, s: 'Síntomas frecuentes' }, { l: 'Hiperact./Imp.', v: `${ba.hi.count3}/9`, s: 'Síntomas frecuentes' }); }
    if (bd && chosen.indexOf('bdefs') !== -1) kpis.push({ l: 'Funciones Ejecutivas', v: S.formatNum(bd.total.mean, 2), s: 'Promedio BDEFS (1–4)' });
    if (bf && chosen.indexOf('bfis') !== -1)  kpis.push({ l: 'Impacto funcional', v: `${S.formatNum(bf.mean, 1)}/9`, s: `${bf.relCount} áreas ≥5` });
    const baarsSvg = (chosen.indexOf('baars') !== -1 && (sc.baars_infancia || sc.baars_actual)) ? C.svgVerticalBars([{ label: 'Inatención', v1: sc.baars_infancia ? sc.baars_infancia.inat.count3 : 0, v2: ba ? ba.inat.count3 : 0 }, { label: 'Hiperact./Imp.', v1: sc.baars_infancia ? sc.baars_infancia.hi.count3 : 0, v2: ba ? ba.hi.count3 : 0 }, { label: 'SCT / CDS', v1: 0, v2: ba ? ba.sct.count3 : 0 }], { maxVal: 9, seriesLabels: ['Infancia', 'Actualidad'], colors: ['#64748B', '#1E3A5F'], cutoffs: [{ value: 5, label: 'Ref. (5)', color: '#B45309' }] }) : '';
    const bdefsSvg = (chosen.indexOf('bdefs') !== -1 && bd) ? C.svgRadar(bd.dimensions) : '';
    const bfisSvg  = (chosen.indexOf('bfis') !== -1 && bf) ? C.svgHorizontalBars(bf.domains.map(d => ({ label: d.name, value: d.value, isNo: d.isNo })), 9) : '';
    const extraList = [];
    if (chosen.indexOf('asrs') !== -1 && sc.asrs_v11) extraList.push(`<li><strong>ASRS v1.1:</strong> ${sc.asrs_v11.partAShaded}/6 en Parte A (${sc.asrs_v11.levelLabel}).</li>`);
    if (chosen.indexOf('aci') !== -1 && sc.aci_cds)   extraList.push(`<li><strong>ACI (CDS):</strong> núcleo ${sc.aci_cds.core10.sum}/30 (${sc.aci_cds.levelLabel}).</li>`);
    if (chosen.indexOf('gad7') !== -1 && sc.gad7)     extraList.push(`<li><strong>GAD-7 (Ansiedad):</strong> ${sc.gad7.sum}/21 (${sc.gad7.band}).</li>`);
    if (chosen.indexOf('isi') !== -1 && sc.isi)       extraList.push(`<li><strong>ISI (Sueño):</strong> ${sc.isi.sum}/28 (${sc.isi.band}).</li>`);
    if (chosen.indexOf('phq9') !== -1 && sc.phq9)     extraList.push(`<li><strong>PHQ-9 (Ánimo):</strong> ${sc.phq9.sum}/27 (${sc.phq9.band}).</li>`);
    return `
      <div class="print-header"><h1>${esc(window.APP_CONFIG.APP_HEADER_TITLE)}</h1><p>Informe de devolución · ${esc(window.APP_CONFIG.CLINICIAN_SUBTITLE)}</p></div>
      <div class="print-meta"><div><strong>Paciente:</strong> ${esc(patLabel)}${age !== null ? ` · ${age} años` : ''}</div><div><strong>Fecha:</strong> ${S.formatDateAR(submission ? submission.fecha_envio : new Date().toISOString())}</div></div>
      ${kpis.length ? `<div class="print-kpis">${kpis.map(k => `<div class="print-kpi"><div class="pk-l">${esc(k.l)}</div><div class="pk-v">${esc(k.v)}</div><div class="pk-s">${esc(k.s)}</div></div>`).join('')}</div>` : ''}
      ${(baarsSvg || bdefsSvg) ? `<div class="print-section"><h2>Perfil atencional y ejecutivo</h2><div class="print-charts-2">${baarsSvg ? `<div class="print-chart-card">${baarsSvg}</div>` : ''}${bdefsSvg ? `<div class="print-chart-card">${bdefsSvg}</div>` : ''}</div></div>` : ''}
      ${bfisSvg ? `<div class="print-section"><h2>Impacto funcional (0 a 9)</h2><div class="print-chart-card">${bfisSvg}</div></div>` : ''}
      ${extraList.length ? `<div class="print-section"><h2>Otras dimensiones</h2><ul style="margin:0;padding-left:18px;font-size:9.5pt;">${extraList.join('')}</ul></div>` : ''}
      ${opts.notes ? `<div class="print-section"><h2>Observaciones y acuerdos</h2><div class="print-notes">${esc(opts.notes)}</div></div>` : ''}
      <div class="print-footer"><strong>Nota clínica:</strong> Las escalas de autorreporte son herramientas de apoyo y seguimiento; se interpretan siempre integradas a la entrevista clínica.</div>`;
  }

  function buildHcPrintHtml(ctx, hcText, extraNotes) {
    const S = window.AppScoring, { patient, submission, displayName, useRealName } = ctx;
    const age = S.calcExactAge(patient.fecha_nacimiento, patient.anio_nacimiento, submission ? submission.fecha_envio : '');
    return `
      <div class="print-header"><h1>Resumen Técnico para Historia Clínica</h1><p>${esc(window.APP_CONFIG.APP_HEADER_TITLE)} · ${S.formatDateAR(new Date().toISOString())}</p></div>
      <div class="print-meta"><div><strong>Paciente:</strong> ${esc(useRealName ? `${displayName} (${patient.paciente_id})` : patient.paciente_id)} · ${age !== null ? age + ' años' : 's/d'}</div><div><strong>Baremo:</strong> ${esc(patient.baremo_bdefs || patient.sexo || 'Combinado')}</div></div>
      <div class="print-hc-block" style="white-space:pre-wrap;font-family:inherit;line-height:1.45;">${esc(hcText)}</div>
      ${extraNotes ? `<div class="print-section"><h2>Nota adicional</h2><div class="print-notes">${esc(extraNotes)}</div></div>` : ''}`;
  }

  function openExportModal(ctx, showToast) {
    const { patient, submission, displayName, vaultUnlocked } = ctx;
    const sc = submission ? window.AppScoring.scoreSubmission(submission) : {};
    const hasRealName = vaultUnlocked && displayName !== patient.paciente_id;
    let mode = submission ? 'paciente' : 'hc';
    const modal = document.createElement('div'); modal.className = 'modal-backdrop';
    function render() {
      const avail = [
        { k: 'asrs', l: 'ASRS v1.1', ok: !!sc.asrs_v11 }, { k: 'baars', l: 'BAARS-IV', ok: !!(sc.baars_infancia || sc.baars_actual) },
        { k: 'bdefs', l: 'BDEFS-LF', ok: !!sc.bdefs_lf }, { k: 'bfis', l: 'BFIS-LF', ok: !!sc.bfis_lf },
        { k: 'aci', l: 'ACI (CDS)', ok: !!sc.aci_cds }, { k: 'gad7', l: 'GAD-7', ok: !!sc.gad7 },
        { k: 'isi', l: 'ISI', ok: !!sc.isi }, { k: 'phq9', l: 'PHQ-9', ok: !!sc.phq9 }
      ].filter(x => x.ok);
      const hcText = buildHcText({ ...ctx, useRealName: hasRealName });
      modal.innerHTML = `
        <div class="modal-card" style="max-width:680px;">
          <div class="card-header" style="margin-bottom:10px;"><div><h3 class="card-title">Exportar informe</h3></div><button type="button" class="btn btn-sm btn-ghost" id="exp-x">✕</button></div>
          <div style="display:flex;gap:8px;margin-bottom:14px;">
            <button type="button" class="btn ${mode === 'paciente' ? 'btn-primary' : ''}" id="exp-mode-pac" style="flex:1;" ${!submission ? 'disabled' : ''}>Para el paciente (PDF)</button>
            <button type="button" class="btn ${mode === 'hc' ? 'btn-primary' : ''}" id="exp-mode-hc" style="flex:1;">Historia Clínica (PDF / Texto)</button>
          </div>
          ${mode === 'paciente' ? `
            <div class="field"><label>Identificación</label><select id="exp-pac-id" class="select">${hasRealName ? `<option value="name">Nombre real (${esc(displayName)}) y código</option>` : ''}<option value="code">Solo código (${esc(patient.paciente_id)})</option></select></div>
            <div class="field"><label>Secciones</label>${avail.map(x => `<label class="scale-check-item"><input type="checkbox" name="exp-sc" value="${x.k}" checked><span>${esc(x.l)}</span></label>`).join('')}</div>
            <div class="field"><label>Observaciones para el paciente</label><textarea id="exp-pac-notes" class="textarea"></textarea></div>
            <div class="modal-actions"><button type="button" class="btn" id="exp-cancel">Cancelar</button><button type="button" class="btn btn-primary" id="exp-print-pac">Imprimir / PDF</button></div>
          ` : `
            <div class="field"><label>Identificación</label><select id="exp-hc-id" class="select">${hasRealName ? `<option value="name">Nombre real (${esc(displayName)}) y código</option>` : ''}<option value="code">Solo código (${esc(patient.paciente_id)})</option></select></div>
            <div class="field"><label>Texto técnico estructurado (editable)</label><textarea id="exp-hc-text" class="hc-preview-box">${esc(hcText)}</textarea></div>
            <div class="field"><label>Nota adicional para PDF</label><textarea id="exp-hc-notes" class="textarea" rows="2"></textarea></div>
            <div class="modal-actions"><button type="button" class="btn" id="exp-cancel">Cancelar</button><button type="button" class="btn btn-accent" id="exp-copy-hc">Copiar para HC</button><button type="button" class="btn btn-primary" id="exp-print-hc">PDF técnico</button></div>
          `}
        </div>`;
      modal.querySelector('#exp-x').addEventListener('click', () => modal.remove());
      modal.querySelector('#exp-cancel').addEventListener('click', () => modal.remove());
      modal.querySelector('#exp-mode-pac').addEventListener('click', () => { if (submission) { mode = 'paciente'; render(); } });
      modal.querySelector('#exp-mode-hc').addEventListener('click', () => { mode = 'hc'; render(); });
      if (mode === 'paciente') {
        modal.querySelector('#exp-print-pac').addEventListener('click', () => {
          document.getElementById('print-report').innerHTML = buildPatientPrintHtml(ctx, { scales: Array.from(modal.querySelectorAll('input[name="exp-sc"]:checked')).map(el => el.value), useRealName: modal.querySelector('#exp-pac-id').value === 'name', notes: modal.querySelector('#exp-pac-notes').value.trim() });
          modal.remove(); setTimeout(() => window.print(), 120);
        });
      } else {
        const selId = modal.querySelector('#exp-hc-id'), txtBox = modal.querySelector('#exp-hc-text');
        selId.addEventListener('change', () => { txtBox.value = buildHcText({ ...ctx, useRealName: selId.value === 'name' }); });
        modal.querySelector('#exp-copy-hc').addEventListener('click', () => { navigator.clipboard.writeText(txtBox.value).then(() => showToast('Resumen técnico copiado para HC.')); });
        modal.querySelector('#exp-print-hc').addEventListener('click', () => { document.getElementById('print-report').innerHTML = buildHcPrintHtml({ ...ctx, useRealName: selId.value === 'name' }, txtBox.value, modal.querySelector('#exp-hc-notes').value.trim()); modal.remove(); setTimeout(() => window.print(), 120); });
      }
    }
    document.body.appendChild(modal); modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); }); render();
  }
  return { openExportModal, buildHcText };
})();
