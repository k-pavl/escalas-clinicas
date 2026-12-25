/**
 * Escalas Clínicas — Pestaña Configuración organizada en 5 subpestañas (v1.8.0)
 * 1. General (tema, ventana temporal con allegados)
 * 2. Informes y PDF (encabezado, matrícula, firma/sello digital, textos base y orden de escalas)
 * 3. Mensajes (invitaciones predeterminadas y contención/urgencias)
 * 4. Privacidad y sesión (nombres protegidos, recordar clave, versiones, forzar actualización y cerrar sesión)
 * 5. Respaldos (exportación selectiva .JSON / .CSV resumen / .CSV ítem por ítem y restauración .JSON)
 */
window.SettingsUI = (function () {
  'use strict';

  const SCALE_LABELS = {
    diva5: 'DIVA-5 (En consulta)', asrs_v11: 'ASRS v1.1 (Tamizaje TDAH)', wurs25: 'WURS-25 (Infancia)',
    baars_infancia: 'BAARS-IV Infancia', baars_actual: 'BAARS-IV Actual + SCT', aci_cds: 'ACI (CDS)',
    bdefs_lf: 'BDEFS-LF (Funciones Ejecutivas)', bfis_lf: 'BFIS-LF (Impacto Funcional)',
    raads14: 'RAADS-14 Screen', aq50: 'AQ-50', raads_r: 'RAADS-R', cat_q: 'CAT-Q', gsq: 'GSQ (Sensorial)',
    bipolarity_index: 'Bipolarity Index (En consulta)', ymrs: 'YMRS (En consulta)', fast: 'FAST (En consulta)',
    mdq: 'MDQ', hcl32: 'HCL-32', bsds: 'BSDS',
    cssrs: 'C-SSRS (En consulta)', madrs: 'MADRS (En consulta)', phq9: 'PHQ-9',
    gad7: 'GAD-7', spin: 'SPIN', pdss_sr: 'PDSS-SR',
    ybocs: 'Y-BOCS (En consulta)', ocir: 'OCI-R',
    isi: 'ISI (Insomnio)', rmeq: 'rMEQ (Cronotipo)', ess: 'Epworth (ESS)',
    pcl5: 'PCL-5', itq: 'ITQ', ders_sf: 'DERS-SF',
    msi_bpd: 'MSI-BPD', audit: 'AUDIT', dast10: 'DAST-10', bes: 'BES',
    who5: 'WHO-5', fibser: 'FIBSER', salsex: 'PRSexDQ-SALSEX'
  };

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function compareSemver(a, b) {
    const pa = String(a || '0').split('.').map(n => Number(n) || 0);
    const pb = String(b || '0').split('.').map(n => Number(n) || 0);
    for (let i = 0; i < 3; i++) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    }
    return 0;
  }
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('theme-dark', isDark);
    document.body.classList.toggle('theme-dark', isDark);
    document.body.classList.remove('theme-oled');
  }
  function downloadFile(filename, content, mime) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 450);
  }
  function csvCell(v) { return `"${String(v == null ? '' : v).replace(/"/g, '""')}"`; }
  function makeSuffix(ids, allCount) {
    const today = new Date().toISOString().slice(0, 10);
    if (!ids || ids.length === 0 || ids.length === allCount) return today;
    if (ids.length === 1) return `${String(ids[0]).replace(/[^a-zA-Z0-9_-]/g, '_')}-${today}`;
    return `seleccion-${ids.length}pac-${today}`;
  }
  function filterByIds(arr, idSet) { return idSet ? (arr || []).filter(x => idSet.has(x.paciente_id)) : (arr || []); }

  function exportSummaryCsvForIds(state, ids) {
    const S = window.AppScoring, allPacs = state.data.pacientes || [], idSet = Array.isArray(ids) && ids.length ? new Set(ids) : null;
    const headers = [
      'paciente_id','fecha_nacimiento','baremo_bdefs','pronombres','rol','vinculo','etapa_conocimiento','fecha_envio',
      'asrs_parta','asrs_total','wurs25','baars_inf_inat_c3','baars_inf_hi_c3','baars_act_inat_c3','baars_act_hi_c3','baars_act_sct_c3',
      'bdefs_total','bfis_media','aci_core10','gad7','phq9','phq9_item9','isi','mdq_si','mdq_res','hcl32_si','bsds_sum',
      'raads14','aq50','raads_r','cat_q','gsq','ocir','spin','pdss_sr','itq_ptsd','itq_dso','ders_sf','msi_bpd','pcl5','audit','audit_c','dast10','rmeq','ess','bes','salsex','fibser_burden','who5_pct','consentimiento_investigacion'
    ];
    const lines = [headers.join(';')], pacMap = {};
    allPacs.forEach(p => { pacMap[p.paciente_id] = p; });
    filterByIds((state.data.respuestas || []).filter(r => r.fecha_envio), idSet).forEach(r => {
      const p = pacMap[r.paciente_id] || {}, sc = S.scoreSubmission(r);
      const bi = sc.baars_infancia || sc.baars_infancia_allegado, ba = sc.baars_actual || sc.baars_actual_allegado, bd = sc.bdefs_lf || sc.bdefs_lf_allegado, bf = sc.bfis_lf || sc.bfis_lf_allegado;
      const row = [
        r.paciente_id, p.fecha_nacimiento || p.anio_nacimiento || '', p.baremo_bdefs || p.sexo || '', p.pronombres || S.inferPronouns(p),
        r.rol, r.vinculo || '', r.etapa_conocimiento || '', String(r.fecha_envio).slice(0, 10),
        sc.asrs_v11 ? sc.asrs_v11.partAShaded : '', sc.asrs_v11 ? sc.asrs_v11.total.sum : '', sc.wurs25 ? sc.wurs25.sum : '',
        bi ? bi.inat.count3 : '', bi ? bi.hi.count3 : '', ba ? ba.inat.count3 : '', ba ? ba.hi.count3 : '', ba ? ba.sct.count3 : '',
        bd ? bd.total.sum : '', bf && bf.mean !== null ? S.formatNum(bf.mean, 2) : '', sc.aci_cds ? sc.aci_cds.core10.sum : '',
        sc.gad7 ? sc.gad7.sum : '', sc.phq9 ? sc.phq9.sum : '', sc.phq9 ? sc.phq9.item9 : '', sc.isi ? sc.isi.sum : '',
        sc.mdq ? sc.mdq.yesCount : '', sc.mdq ? sc.mdq.resultado : '', sc.hcl32 ? sc.hcl32.yesCount : '', sc.bsds ? sc.bsds.sum : '',
        sc.raads14 ? sc.raads14.sum : '', sc.aq50 ? sc.aq50.sum : '', sc.raads_r ? sc.raads_r.sum : '', sc.cat_q ? sc.cat_q.sum : '',
        sc.gsq ? sc.gsq.sum : '', sc.ocir ? sc.ocir.sum : '', sc.spin ? sc.spin.sum : '', sc.pdss_sr ? sc.pdss_sr.sum : '',
        sc.itq ? sc.itq.ptsdSym : '', sc.itq ? sc.itq.dsoSym : '', sc.ders_sf ? sc.ders_sf.sum : '', sc.msi_bpd ? sc.msi_bpd.yesCount : '',
        sc.pcl5 ? sc.pcl5.sum : '', sc.audit ? sc.audit.sum : '', sc.audit ? sc.audit.auditC : '', sc.dast10 ? sc.dast10.sum : '',
        sc.rmeq ? sc.rmeq.sum : '', sc.ess ? sc.ess.sum : '', sc.bes ? sc.bes.sum : '', sc.salsex ? sc.salsex.sum : '',
        sc.fibser ? sc.fibser.burden : '', sc.who5 ? sc.who5.pct : '', (r.metadatos && r.metadatos.research_consent === true) ? 'Sí' : ((r.metadatos && r.metadatos.research_consent === false) ? 'No' : '')
      ];
      lines.push(row.map(csvCell).join(';'));
    });
    downloadFile('escalas-resumen-' + makeSuffix(ids, allPacs.length) + '.csv', '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  }

  function exportItemsCsvForIds(state, ids) {
    const allPacs = state.data.pacientes || [], idSet = Array.isArray(ids) && ids.length ? new Set(ids) : null;
    const headers = ['paciente_id', 'rol', 'vinculo', 'etapa_conocimiento', 'fecha_envio', 'token', 'sub_token', 'escala_id', 'item_id', 'valor', 'comentario'];
    const lines = [headers.join(';')];
    filterByIds((state.data.respuestas || []).filter(r => r.fecha_envio), idSet).forEach(r => {
      const respObj = r.respuestas || {}, commObj = r.comentarios || {}, fEnv = String(r.fecha_envio || '').slice(0, 10);
      Object.keys(respObj).forEach(sid => {
        const sMap = respObj[sid] || {};
        Object.keys(sMap).forEach(iid => {
          const valRaw = sMap[iid], val = Array.isArray(valRaw) ? valRaw.join(' | ') : valRaw;
          lines.push([r.paciente_id, r.rol, r.vinculo || '', r.etapa_conocimiento || '', fEnv, r.token, r.sub_token || r.token, sid, iid, val, commObj[sid + '.' + iid] || ''].map(csvCell).join(';'));
        });
      });
      if (commObj._general) lines.push([r.paciente_id, r.rol, r.vinculo || '', r.etapa_conocimiento || '', fEnv, r.token, r.sub_token || r.token, '_general', '_general', '', commObj._general].map(csvCell).join(';'));
    });
    downloadFile('escalas-items-' + makeSuffix(ids, allPacs.length) + '.csv', '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  }

  function exportJsonForIds(state, ids) {
    const allPacs = state.data.pacientes || [], idSet = Array.isArray(ids) && ids.length ? new Set(ids) : null;
    const payload = {
      exportado_en: new Date().toISOString(),
      version: window.APP_CONFIG.APP_VERSION,
      nota: 'Base anonimizada (sin nombres reales descifrados). Compatible con Restaurar respaldo (.JSON).',
      alcance: idSet ? `Selectivo (${idSet.size} paciente/s)` : 'Completo',
      pacientes: filterByIds(allPacs, idSet),
      asignaciones: filterByIds(state.data.asignaciones, idSet),
      respuestas: filterByIds(state.data.respuestas, idSet),
      evaluaciones_clinicas: filterByIds(state.data.evaluaciones_clinicas, idSet),
      entrevistas_clinicas: filterByIds(state.data.entrevistas_clinicas, idSet)
    };
    downloadFile('escalas-respaldo-' + makeSuffix(ids, allPacs.length) + '.json', JSON.stringify(payload, null, 2), 'application/json');
  }

  function resizeSignatureImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Formato de imagen no soportado.'));
        img.onload = () => {
          const maxW = 420, maxH = 160;
          let w = img.width, h = img.height;
          const ratio = Math.min(1, maxW / w, maxH / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          let out = canvas.toDataURL('image/png');
          if (out.length > 44000) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            out = canvas.toDataURL('image/jpeg', 0.82);
          }
          if (out.length > 46000) {
            reject(new Error('La imagen sigue siendo muy pesada; recortala o reducí el tamaño.'));
            return;
          }
          resolve(out);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function exportCsv(state) { exportSummaryCsvForIds(state, null); }
  function exportJson(state) { exportJsonForIds(state, null); }

  function renderPage(state) {
    const API = window.AppAPI, prefs = API.getPrefs(), isDark = prefs.theme === 'dark';
    const subTab = state.configSubTab || 'general';
    const TABS = [
      { id: 'general',    label: 'General' },
      { id: 'informes',   label: 'Informes y PDF' },
      { id: 'mensajes',   label: 'Mensajes' },
      { id: 'privacidad', label: 'Privacidad y sesión' },
      { id: 'respaldos',  label: 'Respaldos' }
    ];

    let bodyHtml = '';

    if (subTab === 'general') {
      const windowDays = Number(prefs.windowDays) > 0 ? Number(prefs.windowDays) : 30;
      bodyHtml = `
        <div class="settings-grid">
          <section class="card">
            <h3 class="card-title">Apariencia</h3>
            <p class="card-desc">Tema del panel profesional (la vista del paciente mantiene siempre tema claro).</p>
            <div style="display:flex;gap:10px;margin-top:14px;">
              <button type="button" class="btn ${!isDark ? 'btn-primary' : ''}" id="set-theme-light" style="flex:1;">Tema claro</button>
              <button type="button" class="btn ${isDark ? 'btn-primary' : ''}" id="set-theme-dark" style="flex:1;">Tema oscuro</button>
            </div>
          </section>
          <section class="card">
            <h3 class="card-title">Ventana de coincidencia con allegados</h3>
            <p class="card-desc">Define cuántos días de diferencia se permiten entre la toma del paciente y los heteroinformes actuales (<code>BAARS-IV Infancia</code> siempre muestra todos).</p>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px;">
              <input type="number" min="1" max="365" id="set-window-days" class="input" style="max-width:100px;" value="${windowDays}">
              <span class="small muted">días (±)</span>
              <div class="window-presets">${[30, 45, 60, 90].map(d => `<button type="button" class="btn btn-sm ${windowDays === d ? 'btn-primary' : ''}" data-win-preset="${d}">${d}</button>`).join('')}</div>
            </div>
          </section>
          <section class="card" style="grid-column: 1 / -1;">
            <h3 class="card-title">Variante lingüística de escalas (vista paciente)</h3>
            <p class="card-desc">Define la variante predeterminada al generar nuevos enlaces (también podés cambiarla puntualmente al asignar cada enlace). En <strong>Español estándar</strong> se utiliza tuteo neutro y textos estándar en escalas de acceso abierto.</p>
            ${(() => {
              const langVar = (API.getReportConfig().languageVariant === 'estandar') ? 'estandar' : 'rioplatense';
              return `<div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;">
                <button type="button" class="btn ${langVar === 'rioplatense' ? 'btn-primary' : ''}" id="set-lang-rio" style="flex:1;min-width:180px;">Español rioplatense (voseo)</button>
                <button type="button" class="btn ${langVar === 'estandar' ? 'btn-primary' : ''}" id="set-lang-est" style="flex:1;min-width:180px;">Español estándar (tuteo neutro)</button>
              </div>`;
            })()}
          </section>
        </div>`;
    } else if (subTab === 'informes') {
      const rcfg = API.getReportConfig();
      const sigImg = (state.data && state.data.signature_img !== undefined && state.data.signature_img !== '') ? state.data.signature_img : API.getSignatureLocal();
      const orderList = rcfg.scaleOrder || API.DEFAULT_SCALE_ORDER;
      bodyHtml = `
        <div class="settings-grid">
          <section class="card">
            <h3 class="card-title">Encabezado profesional</h3>
            <p class="card-desc">Estos datos se muestran en el encabezado y al pie de firma de ambos PDF (sin sigla "Dr." salvo que vos la escribas).</p>
            <div class="field" style="margin-top:10px;"><label>Nombre profesional</label><input type="text" id="set-rep-name" class="input" value="${esc(rcfg.clinicianName)}" placeholder="Pablo Fleitas Rumak"></div>
            <div class="form-grid">
              <div class="field"><label>Especialidad / título</label><input type="text" id="set-rep-sub" class="input" value="${esc(rcfg.clinicianSubtitle)}" placeholder="Médico psiquiatra"></div>
              <div class="field"><label>Matrícula profesional (opcional)</label><input type="text" id="set-rep-mat" class="input" value="${esc(rcfg.matricula || '')}" placeholder="Ej.: M.N. 123456"></div>
            </div>
            <div class="form-grid">
              <div class="field"><label>Título informe Historia Clínica</label><input type="text" id="set-rep-hctitle" class="input" value="${esc(rcfg.hcTitle)}"></div>
              <div class="field"><label>Título informe Paciente</label><input type="text" id="set-rep-pactitle" class="input" value="${esc(rcfg.pacTitle)}"></div>
            </div>
          </section>

          <section class="card">
            <h3 class="card-title">Firma y sello en el PDF</h3>
            <p class="card-desc">Subí una imagen de tu firma y sello (PNG con fondo transparente o JPG con fondo blanco). Se sincroniza en tu planilla.</p>
            <div class="sig-preview-box" id="set-sig-preview">
              ${sigImg ? `<img src="${sigImg}" alt="Firma y sello" class="sig-preview-img">` : '<span class="small muted">Sin imagen cargada (se dejará espacio amplio de ~4 cm para firma y sello manuscritos).</span>'}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
              <label class="btn btn-sm btn-primary" style="cursor:pointer;">Subir imagen de firma/sello<input type="file" id="set-sig-file" accept="image/png,image/jpeg,image/webp" style="display:none;"></label>
              ${sigImg ? `<button type="button" class="btn btn-sm btn-danger" id="set-sig-clear">Quitar imagen</button>` : ''}
            </div>
            <label class="remember-vault-label" style="margin-top:12px;">
              <input type="checkbox" id="set-rep-usesig" ${rcfg.useSignatureImage !== false ? 'checked' : ''}>
              <span>Insertar imagen de firma y sello en los PDF (destildado deja espacio amplio para firmar en papel)</span>
            </label>
          </section>

          <section class="card" style="grid-column: 1 / -1;">
            <h3 class="card-title">Textos base editables de los informes</h3>
            <p class="card-desc">Se usan como punto de partida cada vez que generás un informe (y podés seguir editándolos puntualmente antes de imprimir).</p>
            <div class="form-grid" style="margin-top:10px;">
              <div class="field"><label>Apertura predeterminada — Historia Clínica</label><textarea id="set-rep-hcintro" class="textarea" rows="3">${esc(rcfg.hcIntroBase || '')}</textarea></div>
              <div class="field"><label>Apertura predeterminada — Devolución al Paciente</label><textarea id="set-rep-pacintro" class="textarea" rows="3">${esc(rcfg.pacIntroBase || '')}</textarea></div>
            </div>
            <div class="field"><label>Nota metodológica base (siempre al cierre en párrafo aparte)</label><textarea id="set-rep-method" class="textarea" rows="2">${esc(rcfg.methodNote || '')}</textarea></div>
            <div class="field"><label>Aclaración adicional sobre adaptaciones lingüísticas / baremos (se incluye automáticamente solo cuando corresponde)</label><textarea id="set-rep-method-adapt" class="textarea" rows="2">${esc(rcfg.methodNoteAdapt || '')}</textarea></div>
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-ghost" id="set-rep-reset">Restaurar textos y encabezado</button>
              <button type="button" class="btn btn-primary" id="set-rep-save">Guardar configuración de informes</button>
            </div>
          </section>

          <section class="card" style="grid-column: 1 / -1;">
            <div class="card-header" style="margin-bottom:8px;">
              <div><h3 class="card-title">Orden clínico predeterminado de escalas en informes</h3><p class="card-desc">Usá <strong>↑</strong> y <strong>↓</strong> para definir el orden con el que aparecen las escalas en el texto y las tablas de los informes.</p></div>
              <button type="button" class="btn btn-sm btn-ghost" id="set-ord-reset">Restaurar orden clínico</button>
            </div>
            <details class="manual-card">
              <summary><span>Ver y reordenar las ${orderList.length} escalas / entrevistas</span><span class="small muted">Tocá para desplegar</span></summary>
              <div style="padding:10px 12px;border-top:1px solid var(--border);">
                <div class="order-editor-list">
                  ${orderList.map((sid, idx) => `
                    <div class="order-editor-row">
                      <span class="order-idx">${idx + 1}.</span>
                      <span class="order-label">${esc(SCALE_LABELS[sid] || sid)}</span>
                      <div style="display:flex;gap:4px;">
                        <button type="button" class="btn btn-sm" data-ord-move="${idx}" data-ord-dir="-1" ${idx === 0 ? 'disabled' : ''}>↑</button>
                        <button type="button" class="btn btn-sm" data-ord-move="${idx}" data-ord-dir="1" ${idx === orderList.length - 1 ? 'disabled' : ''}>↓</button>
                      </div>
                    </div>`).join('')}
                </div>
                <div style="display:flex;justify-content:flex-end;margin-top:10px;">
                  <button type="button" class="btn btn-sm btn-primary" id="set-ord-save">Guardar orden</button>
                </div>
              </div>
            </details>
          </section>
        </div>`;
    } else if (subTab === 'mensajes') {
      const crisisMsg = (state.data && state.data.crisis_msg) || prefs.crisisMsg || API.DEFAULT_CRISIS_MSG;
      bodyHtml = `
        <div class="settings-grid">
          <section class="card" style="grid-column: 1 / -1;">
            <h3 class="card-title">Invitaciones predeterminadas</h3>
            <p class="card-desc">Mantené la marca <code>{ENLACE}</code> donde se inserta el link.</p>
            <div class="form-grid" style="margin-top:10px;">
              <div class="field"><label>Invitación para Paciente</label><textarea id="set-inv-pac" class="textarea" rows="4">${esc(prefs.invitePatient)}</textarea></div>
              <div class="field"><label>Invitación para Allegados (enlace compartido)</label><textarea id="set-inv-inf" class="textarea" rows="4">${esc(prefs.inviteInformant)}</textarea></div>
            </div>
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-ghost" id="set-inv-reset">Restaurar</button>
              <button type="button" class="btn btn-sm btn-primary" id="set-inv-save">Guardar invitaciones</button>
            </div>
          </section>

          <section class="card" style="grid-column: 1 / -1;">
            <h3 class="card-title">Contención y urgencias (vista paciente)</h3>
            <p class="card-desc">Se muestra automáticamente al cierre si se marcan ítems de riesgo (<code>PHQ-9</code> ítem 9, <code>MSI-BPD</code> ítem 2 o <code>BSDS</code> frase 6). Se guarda en Apps Script para llegar al celular de cada paciente.</p>
            <div class="field" style="margin-top:10px;"><textarea id="set-crisis-msg" class="textarea" rows="5">${esc(crisisMsg)}</textarea></div>
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-ghost" id="set-crisis-reset">Restaurar Argentina</button>
              <button type="button" class="btn btn-sm btn-primary" id="set-crisis-save">Guardar mensaje</button>
            </div>
          </section>
        </div>`;
    } else if (subTab === 'privacidad') {
      const hasRemoteVault = !!(state.data && state.data.vault && state.data.vault.payload_cifrado), unlocked = !!state.vaultUnlocked;
      const sessExp = API.getSessionExpiresAt();
      const vf = String(window.APP_CONFIG.APP_VERSION || ''), vb = String((state.data && state.data.version_backend) || '');
      const minVb = String(window.APP_CONFIG.MIN_BACKEND_VERSION || '1.7.0');
      const isDemo = API.isDemoMode(), backendOutdated = !isDemo && vb && compareSemver(vb, minVb) < 0;
      const rcfgPriv = API.getReportConfig();
      const rcEnabled = !!rcfgPriv.researchConsentEnabled;
      const rcScope = rcfgPriv.researchConsentScope === 'all' ? 'all' : 'patient';
      bodyHtml = `
        <div class="settings-grid">
          <section class="card">
            <div class="card-header" style="margin-bottom:6px;">
              <div><h3 class="card-title">${unlocked ? 'Nombres visibles' : 'Nombres protegidos'}</h3><p class="card-desc">Cifrado local AES-GCM 256-bit para nombres reales sincronizados.</p></div>
              <span class="badge ${unlocked ? 'badge-ok' : 'badge-warn'}">${unlocked ? 'Activos' : 'Ocultos'}</span>
            </div>
            ${unlocked ? `
              <p class="small muted"><strong>${Object.keys(state.vaultNames || {}).length}</strong> nombre(s) cargado(s).${API.getRememberedVaultPass() ? ' <span class="badge badge-ok" style="margin-left:4px;">Recordada en este dispositivo</span>' : ''}</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
                <button type="button" class="btn btn-sm" id="set-vault-lock">Ocultar nombres</button>
                <button type="button" class="btn btn-sm" id="set-vault-export">Respaldo JSON</button>
                <label class="btn btn-sm" style="cursor:pointer;">Importar<input type="file" id="set-vault-import" accept=".json" style="display:none;"></label>
              </div>
              <hr class="divider">
              <div style="display:flex;gap:8px;"><input type="password" id="set-vault-newpass" class="input" placeholder="Nueva frase clave (mín. 6)"><button type="button" class="btn btn-sm btn-primary" id="set-vault-changepass">Cambiar</button></div>
            ` : `
              <p class="small muted" style="margin-bottom:10px;">${hasRemoteVault ? 'Ingresá tu frase clave para mostrar nombres reales.' : 'Creá una frase clave personal (mín. 6 caracteres).'}</p>
              <div style="display:flex;gap:8px;"><input type="password" id="set-vault-pass" class="input" placeholder="Frase clave"><button type="button" class="btn btn-primary" id="set-vault-unlock">${hasRemoteVault ? 'Mostrar' : 'Activar'}</button></div>
              <label class="remember-vault-label"><input type="checkbox" id="set-vault-remember" checked><span>Recordar en este dispositivo (no volver a pedirla al abrir la app)</span></label>
              <p id="set-vault-err" class="small" style="color:var(--alert-text);margin-top:6px;"></p>
            `}
          </section>

          <section class="card">
            <h3 class="card-title">Sesión y versiones</h3>
            <p class="card-desc">${isDemo ? 'Modo demostración local activo.' : (sessExp ? `Sesión automática activa hasta el <strong>${window.AppScoring.formatDateAR(sessExp)}</strong> (se renueva automáticamente).` : 'Sesión activa en este dispositivo.')}</p>
            <div class="version-grid" style="margin-top:12px;">
              <div class="version-chip"><span class="small muted">Frontend</span><strong>v${esc(vf)}</strong></div>
              <div class="version-chip"><span class="small muted">Backend</span><strong>${vb ? 'v' + esc(vb) : '—'}</strong></div>
            </div>
            ${backendOutdated ? `<div class="alert-banner alert-warn" style="margin-top:10px;margin-bottom:0;font-size:0.83rem;"><strong>Backend desactualizado:</strong> esta versión requiere Backend <code>v${esc(minVb)}</code> o superior (actual: <code>v${esc(vb)}</code>).</div>` : ''}
            ${!backendOutdated && !isDemo && vb && vb !== vf ? `<p class="small muted" style="margin-top:8px;margin-bottom:0;">Backend <code>v${esc(vb)}</code> compatible (mínimo requerido: <code>v${esc(minVb)}</code>).</p>` : ''}
            <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px;">
              <button type="button" class="btn btn-primary" id="set-force-update">Forzar actualización de la app</button>
              <p class="small muted" style="margin:0;">Limpia la caché vieja del navegador y descarga la última versión publicada sin borrar tu sesión ni la clave de nombres.</p>
              ${!isDemo ? `<hr class="divider" style="margin:6px 0;"><button type="button" class="btn btn-danger" id="set-logout-btn">Cerrar sesión en este dispositivo</button>` : ''}
            </div>
          </section>

          <section class="card" style="grid-column: 1 / -1;">
            <div class="card-header" style="margin-bottom:6px;">
              <div>
                <h3 class="card-title">Consentimiento optativo para investigación anonimizada</h3>
                <p class="card-desc">Apagado por defecto. Al activarlo, aparece una casilla <strong>destildada por defecto y opcional</strong> al confirmar el envío del cuestionario, sin interferir con la atención clínica.</p>
              </div>
              <span class="badge ${rcEnabled ? 'badge-accent' : ''}">${rcEnabled ? 'Activado' : 'Apagado'}</span>
            </div>
            <label class="remember-vault-label" style="margin-top:8px;">
              <input type="checkbox" id="set-rc-enabled" ${rcEnabled ? 'checked' : ''}>
              <span>Mostrar casilla optativa de autorización para investigación anonimizada al finalizar</span>
            </label>
            <div class="field ${rcEnabled ? '' : 'hidden'}" id="set-rc-scope-wrap" style="margin-top:10px;max-width:340px;margin-bottom:0;">
              <label>A quién se le muestra</label>
              <select id="set-rc-scope" class="select">
                <option value="patient" ${rcScope === 'patient' ? 'selected' : ''}>Solo a pacientes (recomendado)</option>
                <option value="all" ${rcScope === 'all' ? 'selected' : ''}>A pacientes y allegados</option>
              </select>
            </div>
          </section>
        </div>`;
    } else {
      // respaldos
      const allPacs = state.data.pacientes || [];
      if (!state._exportSelectedIds) state._exportSelectedIds = allPacs.map(p => p.paciente_id);
      const selSet = new Set(state._exportSelectedIds), expQ = String(state._exportSearch || '').trim().toLowerCase();
      const filteredPacs = allPacs.filter(p => {
        if (!expQ) return true;
        const dn = (state.vaultUnlocked && state.vaultNames[p.paciente_id] ? API.formatVaultDisplay(state.vaultNames[p.paciente_id], 'comma') : '').toLowerCase();
        return String(p.paciente_id).toLowerCase().indexOf(expQ) !== -1 || dn.indexOf(expQ) !== -1;
      }).slice().sort((a, b) => {
        const ka = state.vaultUnlocked ? API.formatVaultSortKey(state.vaultNames[a.paciente_id], a.paciente_id) : String(a.paciente_id).toLowerCase();
        const kb = state.vaultUnlocked ? API.formatVaultSortKey(state.vaultNames[b.paciente_id], b.paciente_id) : String(b.paciente_id).toLowerCase();
        return ka.localeCompare(kb, 'es', { sensitivity: 'base', numeric: true });
      });

      bodyHtml = `
        <section class="card">
          <div class="card-header" style="margin-bottom:8px;">
            <div><h3 class="card-title">Respaldos y exportación selectiva</h3><p class="card-desc">Elegí todos los pacientes, solo reales (sin <code>TEST-*</code>), un grupo puntual o uno individual.</p></div>
            <span class="badge badge-primary" id="exp-sel-count">${selSet.size} / ${allPacs.length} seleccionado(s)</span>
          </div>
          <div class="export-picker-toolbar">
            <input type="search" id="set-exp-search" class="input" placeholder="Filtrar paciente..." value="${esc(state._exportSearch || '')}" style="max-width:240px;">
            <button type="button" class="btn btn-sm" id="set-exp-all">Todos</button>
            <button type="button" class="btn btn-sm" id="set-exp-none">Ninguno</button>
            <button type="button" class="btn btn-sm" id="set-exp-real">Solo reales (sin TEST-*)</button>
          </div>
          <div class="export-patient-picker">
            ${filteredPacs.length ? filteredPacs.map(p => {
              const pid = p.paciente_id, fmt = state.vaultUnlocked && state.vaultNames[pid] ? API.formatVaultDisplay(state.vaultNames[pid], 'comma') : '', real = fmt ? `${fmt} (${pid})` : pid;
              return `<label class="export-pac-item"><input type="checkbox" data-exp-pid="${esc(pid)}" ${selSet.has(pid) ? 'checked' : ''}><span>${esc(real)}</span></label>`;
            }).join('') : '<p class="small muted" style="margin:6px;">No hay pacientes que coincidan con el filtro.</p>'}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
            <button type="button" class="btn btn-primary" id="set-export-json">Respaldo completo (.JSON)</button>
            <button type="button" class="btn" id="set-export-csv">CSV Resumen de puntajes</button>
            <button type="button" class="btn" id="set-export-items-csv">CSV Detalle ítem por ítem</button>
            <label class="btn btn-accent" style="cursor:pointer;">Importar / Restaurar (.JSON)<input type="file" id="set-import-backup" accept=".json" style="display:none;"></label>
          </div>
        </section>`;
    }

    return `
      <main class="container-wide">
        <div class="card" style="padding-bottom:12px;">
          <h2 class="card-title">Configuración</h2>
          <p class="card-desc">Organizada por área temática.</p>
          <div class="subtabs-bar" style="margin-top:12px;" role="tablist">
            ${TABS.map(t => `<button type="button" class="subtab-btn ${subTab === t.id ? 'active' : ''}" data-cfg-tab="${esc(t.id)}">${esc(t.label)}</button>`).join('')}
          </div>
        </div>
        ${bodyHtml}
      </main>`;
  }

  function bindEvents(state, callbacks) {
    const API = window.AppAPI, { showToast, rerender, reloadAll, onLogout } = callbacks;

    document.querySelectorAll('[data-cfg-tab]').forEach(btn => btn.addEventListener('click', () => {
      state.configSubTab = btn.getAttribute('data-cfg-tab');
      rerender();
    }));

    // General
    const bL = document.getElementById('set-theme-light'), bD = document.getElementById('set-theme-dark');
    if (bL) bL.addEventListener('click', () => { API.savePrefs({ theme: 'light' }); applyTheme('light'); rerender(); });
    if (bD) bD.addEventListener('click', () => { API.savePrefs({ theme: 'dark' });  applyTheme('dark');  rerender(); });

    const wInp = document.getElementById('set-window-days');
    const saveWin = (val) => { const n = Math.max(1, Math.min(365, Math.round(Number(val) || 30))); API.savePrefs({ windowDays: n }); showToast(`Ventana temporal fijada en ±${n} días.`); rerender(); };
    if (wInp) wInp.addEventListener('change', () => saveWin(wInp.value));
    document.querySelectorAll('[data-win-preset]').forEach(btn => btn.addEventListener('click', () => saveWin(btn.getAttribute('data-win-preset'))));
    const saveLang = async (variant) => {
      const nextCfg = API.saveReportConfigLocal({ languageVariant: variant });
      try { await API.clinicianSaveReportConfig(nextCfg); if (state.data) state.data.report_config = nextCfg; } catch (e) {}
      showToast(variant === 'estandar' ? 'Variante predeterminada: Español estándar.' : 'Variante predeterminada: Español rioplatense.');
      rerender();
    };
    const bLangRio = document.getElementById('set-lang-rio'), bLangEst = document.getElementById('set-lang-est');
    if (bLangRio) bLangRio.addEventListener('click', () => saveLang('rioplatense'));
    if (bLangEst) bLangEst.addEventListener('click', () => saveLang('estandar'));

    // Informes y PDF
    const bRepSave = document.getElementById('set-rep-save');
    if (bRepSave) bRepSave.addEventListener('click', async () => {
      const cur = API.getReportConfig();
      const nextCfg = {
        ...cur,
        clinicianName: document.getElementById('set-rep-name').value.trim() || API.DEFAULT_REPORT_CONFIG.clinicianName,
        clinicianSubtitle: document.getElementById('set-rep-sub').value.trim(),
        matricula: document.getElementById('set-rep-mat').value.trim(),
        hcTitle: document.getElementById('set-rep-hctitle').value.trim() || API.DEFAULT_REPORT_CONFIG.hcTitle,
        pacTitle: document.getElementById('set-rep-pactitle').value.trim() || API.DEFAULT_REPORT_CONFIG.pacTitle,
        hcIntroBase: document.getElementById('set-rep-hcintro').value.trim(),
        pacIntroBase: document.getElementById('set-rep-pacintro').value.trim(),
        methodNote: document.getElementById('set-rep-method').value.trim() || API.DEFAULT_REPORT_CONFIG.methodNote,
        methodNoteAdapt: document.getElementById('set-rep-method-adapt').value.trim(),
        useSignatureImage: !!document.getElementById('set-rep-usesig').checked
      };
      bRepSave.disabled = true; bRepSave.textContent = 'Guardando...';
      try {
        await API.clinicianSaveReportConfig(nextCfg);
        if (state.data) state.data.report_config = nextCfg;
        showToast('Configuración de informes guardada.');
      } catch (e) { showToast('Guardado local (error al sincronizar: ' + e.message + ')'); }
      finally { bRepSave.disabled = false; bRepSave.textContent = 'Guardar configuración de informes'; }
    });

    const bRepReset = document.getElementById('set-rep-reset');
    if (bRepReset) bRepReset.addEventListener('click', async () => {
      const cur = API.getReportConfig();
      const resetCfg = { ...API.DEFAULT_REPORT_CONFIG, scaleOrder: cur.scaleOrder || API.DEFAULT_SCALE_ORDER.slice() };
      try { await API.clinicianSaveReportConfig(resetCfg); if (state.data) state.data.report_config = resetCfg; showToast('Textos y encabezado restaurados.'); rerender(); }
      catch (e) { showToast('Restaurado localmente.'); rerender(); }
    });

    const iSig = document.getElementById('set-sig-file');
    if (iSig) iSig.addEventListener('change', async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try {
        const dataUrl = await resizeSignatureImage(f);
        const cur = API.getReportConfig();
        cur.useSignatureImage = true;
        await API.clinicianSaveReportConfig(cur, dataUrl);
        if (state.data) { state.data.signature_img = dataUrl; state.data.report_config = cur; }
        showToast('Imagen de firma y sello guardada.');
        rerender();
      } catch (e) { showToast(e.message || 'No se pudo procesar la imagen.'); }
      finally { ev.target.value = ''; }
    });

    const bSigClr = document.getElementById('set-sig-clear');
    if (bSigClr) bSigClr.addEventListener('click', async () => {
      try {
        await API.clinicianSaveReportConfig(null, '');
        if (state.data) state.data.signature_img = '';
        showToast('Imagen de firma eliminada.'); rerender();
      } catch (e) { showToast('Error: ' + e.message); }
    });

    document.querySelectorAll('[data-ord-move]').forEach(btn => btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-ord-move')), dir = Number(btn.getAttribute('data-ord-dir'));
      const cur = API.getReportConfig();
      const arr = (cur.scaleOrder || API.DEFAULT_SCALE_ORDER).slice();
      const target = idx + dir;
      if (target < 0 || target >= arr.length) return;
      const tmp = arr[idx]; arr[idx] = arr[target]; arr[target] = tmp;
      API.saveReportConfigLocal({ scaleOrder: arr });
      if (state.data) state.data.report_config = API.getReportConfig();
      rerender();
      // Keep the order details open after move
      const det = document.querySelector('.order-editor-list');
      if (det && det.closest('details')) det.closest('details').open = true;
    }));

    const bOrdSave = document.getElementById('set-ord-save');
    if (bOrdSave) bOrdSave.addEventListener('click', async () => {
      const cur = API.getReportConfig();
      bOrdSave.disabled = true;
      try { await API.clinicianSaveReportConfig(cur); if (state.data) state.data.report_config = cur; showToast('Orden de escalas guardado.'); }
      catch (e) { showToast('Guardado localmente (' + e.message + ')'); }
      finally { bOrdSave.disabled = false; }
    });

    const bOrdReset = document.getElementById('set-ord-reset');
    if (bOrdReset) bOrdReset.addEventListener('click', async () => {
      const cur = API.saveReportConfigLocal({ scaleOrder: API.DEFAULT_SCALE_ORDER.slice() });
      try { await API.clinicianSaveReportConfig(cur); if (state.data) state.data.report_config = cur; } catch (e) {}
      showToast('Orden clínico restaurado.'); rerender();
    });

    // Mensajes
    const bCrSave = document.getElementById('set-crisis-save'), bCrReset = document.getElementById('set-crisis-reset');
    if (bCrSave) bCrSave.addEventListener('click', async () => {
      const txt = document.getElementById('set-crisis-msg').value.trim() || API.DEFAULT_CRISIS_MSG;
      bCrSave.disabled = true;
      try { const res = await API.clinicianSaveCrisisMsg(txt); if (state.data) state.data.crisis_msg = res.crisis_msg || txt; showToast('Mensaje de contención guardado y sincronizado.'); }
      catch (e) { showToast('No se pudo guardar: ' + e.message); }
      finally { bCrSave.disabled = false; }
    });
    if (bCrReset) bCrReset.addEventListener('click', async () => {
      const el = document.getElementById('set-crisis-msg'); if (el) el.value = API.DEFAULT_CRISIS_MSG;
      try { const res = await API.clinicianSaveCrisisMsg(API.DEFAULT_CRISIS_MSG); if (state.data) state.data.crisis_msg = res.crisis_msg || API.DEFAULT_CRISIS_MSG; showToast('Mensaje restaurado (Argentina).'); }
      catch (e) { showToast('No se pudo restaurar: ' + e.message); }
    });

    const bIs = document.getElementById('set-inv-save'), bIr = document.getElementById('set-inv-reset');
    if (bIs) bIs.addEventListener('click', () => { API.savePrefs({ invitePatient: document.getElementById('set-inv-pac').value.trim() || API.DEFAULT_PREFS.invitePatient, inviteInformant: document.getElementById('set-inv-inf').value.trim() || API.DEFAULT_PREFS.inviteInformant }); showToast('Invitaciones guardadas.'); });
    if (bIr) bIr.addEventListener('click', () => { API.savePrefs({ invitePatient: API.DEFAULT_PREFS.invitePatient, inviteInformant: API.DEFAULT_PREFS.inviteInformant }); showToast('Invitaciones restauradas.'); rerender(); });

    // Privacidad y sesión
    const bForceUpd = document.getElementById('set-force-update');
    if (bForceUpd) bForceUpd.addEventListener('click', () => {
      bForceUpd.disabled = true; bForceUpd.textContent = 'Actualizando aplicación...';
      API.forceAppUpdate();
    });

    const logoutBtn = document.getElementById('set-logout-btn');
    if (logoutBtn && onLogout) logoutBtn.addEventListener('click', () => onLogout());
    const saveResearchCfg = async () => {
      const enEl = document.getElementById('set-rc-enabled'), scEl = document.getElementById('set-rc-scope');
      if (!enEl) return;
      const nextCfg = API.saveReportConfigLocal({
        researchConsentEnabled: !!enEl.checked,
        researchConsentScope: scEl ? scEl.value : 'patient'
      });
      try { await API.clinicianSaveReportConfig(nextCfg); if (state.data) state.data.report_config = nextCfg; } catch (e) {}
      showToast(enEl.checked ? 'Consentimiento optativo para investigación activado.' : 'Consentimiento para investigación desactivado.');
      rerender();
    };
    const rcChk = document.getElementById('set-rc-enabled'), rcSel = document.getElementById('set-rc-scope');
    if (rcChk) rcChk.addEventListener('change', saveResearchCfg);
    if (rcSel) rcSel.addEventListener('change', saveResearchCfg);

    const bU = document.getElementById('set-vault-unlock');
    if (bU) bU.addEventListener('click', async () => {
      const pass = document.getElementById('set-vault-pass').value, errEl = document.getElementById('set-vault-err'); errEl.textContent = '';
      if (!pass || pass.length < 6) { errEl.textContent = 'Mínimo 6 caracteres.'; return; }
      try {
        if (state.data.vault && state.data.vault.payload_cifrado) { state.vaultNames = await API.VaultCrypto.decryptObject(state.data.vault.payload_cifrado, pass); }
        else { state.vaultNames = {}; const c = await API.VaultCrypto.encryptObject({}, pass); await API.clinicianSaveVault(c); state.data.vault = { payload_cifrado: c, actualizado_en: new Date().toISOString() }; }
        const remEl = document.getElementById('set-vault-remember');
        if (remEl && remEl.checked) API.setRememberedVaultPass(pass); else API.setRememberedVaultPass('');
        state.vaultPassphrase = pass; state.vaultUnlocked = true; showToast(remEl && remEl.checked ? 'Nombres visibles y clave recordada en este dispositivo.' : 'Nombres visibles en esta sesión.'); rerender();
      } catch (e) { errEl.textContent = 'Frase clave incorrecta.'; }
    });
    const bLk = document.getElementById('set-vault-lock');
    if (bLk) bLk.addEventListener('click', () => { API.setRememberedVaultPass(''); state.vaultUnlocked = false; state.vaultPassphrase = ''; state.vaultNames = {}; showToast('Nombres ocultos y clave borrada de este dispositivo.'); rerender(); });
    const bVe = document.getElementById('set-vault-export');
    if (bVe) bVe.addEventListener('click', async () => { downloadFile('nombres-protegidos-' + new Date().toISOString().slice(0, 10) + '.json', await API.VaultCrypto.encryptObject(state.vaultNames, state.vaultPassphrase), 'application/json'); showToast('Respaldo descargado.'); });
    const iVi = document.getElementById('set-vault-import');
    if (iVi) iVi.addEventListener('change', async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try { const obj = await API.VaultCrypto.decryptObject(await f.text(), state.vaultPassphrase); state.vaultNames = { ...state.vaultNames, ...obj }; const c = await API.VaultCrypto.encryptObject(state.vaultNames, state.vaultPassphrase); await API.clinicianSaveVault(c); state.data.vault = { payload_cifrado: c, actualizado_en: new Date().toISOString() }; showToast('Importado.'); rerender(); }
      catch (e) { showToast('No se pudo descifrar.'); }
    });
    const bCp = document.getElementById('set-vault-changepass');
    if (bCp) bCp.addEventListener('click', async () => {
      const np = document.getElementById('set-vault-newpass').value; if (!np || np.length < 6) { showToast('Mínimo 6 caracteres.'); return; }
      const c = await API.VaultCrypto.encryptObject(state.vaultNames, np); await API.clinicianSaveVault(c); if (API.getRememberedVaultPass()) API.setRememberedVaultPass(np); state.vaultPassphrase = np; state.data.vault = { payload_cifrado: c, actualizado_en: new Date().toISOString() }; showToast('Frase clave actualizada.'); rerender();
    });

    // Respaldos
    const allPacs = state.data.pacientes || [];
    const syncCounter = () => { const el = document.getElementById('exp-sel-count'); if (el) el.textContent = `${(state._exportSelectedIds || []).length} / ${allPacs.length} seleccionado(s)`; };
    document.querySelectorAll('[data-exp-pid]').forEach(cb => cb.addEventListener('change', () => {
      const pid = cb.getAttribute('data-exp-pid'), set = new Set(state._exportSelectedIds || []);
      if (cb.checked) set.add(pid); else set.delete(pid);
      state._exportSelectedIds = Array.from(set); syncCounter();
    }));
    const sInp = document.getElementById('set-exp-search');
    if (sInp) sInp.addEventListener('input', e => {
      state._exportSearch = e.target.value; const pos = e.target.selectionStart; rerender();
      const s2 = document.getElementById('set-exp-search'); if (s2) { s2.focus(); s2.setSelectionRange(pos, pos); }
    });
    const bAll = document.getElementById('set-exp-all'), bNone = document.getElementById('set-exp-none'), bReal = document.getElementById('set-exp-real');
    if (bAll) bAll.addEventListener('click', () => { state._exportSelectedIds = allPacs.map(p => p.paciente_id); rerender(); });
    if (bNone) bNone.addEventListener('click', () => { state._exportSelectedIds = []; rerender(); });
    if (bReal) bReal.addEventListener('click', () => { state._exportSelectedIds = allPacs.map(p => p.paciente_id).filter(id => String(id).indexOf('TEST-') !== 0); rerender(); });

    const getChosenIds = () => { const ids = state._exportSelectedIds || []; if (!ids.length) { showToast('Seleccioná al menos un paciente para exportar.'); return null; } return ids; };
    const bCsv = document.getElementById('set-export-csv'), bICsv = document.getElementById('set-export-items-csv'), bJson = document.getElementById('set-export-json');
    if (bCsv) bCsv.addEventListener('click', () => { const ids = getChosenIds(); if (!ids) return; exportSummaryCsvForIds(state, ids); showToast('CSV resumen descargado.'); });
    if (bICsv) bICsv.addEventListener('click', () => { const ids = getChosenIds(); if (!ids) return; exportItemsCsvForIds(state, ids); showToast('CSV ítem por ítem descargado.'); });
    if (bJson) bJson.addEventListener('click', () => { const ids = getChosenIds(); if (!ids) return; exportJsonForIds(state, ids); showToast('Respaldo JSON descargado.'); });

    const iBk = document.getElementById('set-import-backup');
    if (iBk) iBk.addEventListener('change', async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (!parsed || (!Array.isArray(parsed.pacientes) && !Array.isArray(parsed.respuestas) && !Array.isArray(parsed.asignaciones))) {
          showToast('El archivo no parece ser un respaldo válido de Escalas Clínicas.'); return;
        }
        const res = await API.clinicianImportBackup(parsed);
        showToast(`Restauración lista: ${res.inserted} registro(s) agregado(s), ${res.skipped} ya existente(s).`);
        if (reloadAll) await reloadAll();
      } catch (e) { showToast('Error al importar respaldo: ' + e.message); }
      finally { ev.target.value = ''; }
    });
  }

  return { applyTheme, renderPage, bindEvents, exportCsv, exportJson, exportSummaryCsvForIds, exportItemsCsvForIds, exportJsonForIds, SCALE_LABELS };
})();
