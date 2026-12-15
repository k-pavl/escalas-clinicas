/**
 * Escalas Clínicas — Pestaña Configuración (v1.4.0)
 */
window.SettingsUI = (function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('theme-dark', isDark);
    document.body.classList.toggle('theme-dark', isDark);
    document.body.classList.remove('theme-oled');
  }
  function downloadFile(filename, content, mime) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type: mime })); a.download = filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400); }

  function exportCsv(state) {
    const S = window.AppScoring;
    const headers = [
      'paciente_id','fecha_nacimiento','baremo_bdefs','rol','vinculo','etapa_conocimiento','fecha_envio',
      'asrs_parta','asrs_total','wurs25','baars_inf_inat_c3','baars_inf_hi_c3','baars_act_inat_c3','baars_act_hi_c3','baars_act_sct_c3',
      'bdefs_total','bfis_media','aci_core10','gad7','phq9','phq9_item9','isi','mdq_si','mdq_res','hcl32_si','bsds_sum',
      'raads14','aq50','raads_r','cat_q','gsq','ocir','spin','pdss_sr','itq_ptsd','itq_dso','ders_sf','msi_bpd','pcl5','audit','audit_c','dast10','rmeq','ess','bes','salsex','fibser_burden','who5_pct'
    ];
    const lines = [headers.join(';')], pacMap = {};
    (state.data.pacientes || []).forEach(p => { pacMap[p.paciente_id] = p; });
    (state.data.respuestas || []).filter(r => r.fecha_envio).forEach(r => {
      const p = pacMap[r.paciente_id] || {}, sc = S.scoreSubmission(r);
      const bi = sc.baars_infancia || sc.baars_infancia_allegado, ba = sc.baars_actual || sc.baars_actual_allegado, bd = sc.bdefs_lf || sc.bdefs_lf_allegado, bf = sc.bfis_lf || sc.bfis_lf_allegado;
      const row = [
        r.paciente_id, p.fecha_nacimiento || p.anio_nacimiento || '', p.baremo_bdefs || p.sexo || '', r.rol, r.vinculo || '', r.etapa_conocimiento || '', String(r.fecha_envio).slice(0, 10),
        sc.asrs_v11 ? sc.asrs_v11.partAShaded : '', sc.asrs_v11 ? sc.asrs_v11.total.sum : '', sc.wurs25 ? sc.wurs25.sum : '',
        bi ? bi.inat.count3 : '', bi ? bi.hi.count3 : '', ba ? ba.inat.count3 : '', ba ? ba.hi.count3 : '', ba ? ba.sct.count3 : '',
        bd ? bd.total.sum : '', bf && bf.mean !== null ? S.formatNum(bf.mean, 2) : '', sc.aci_cds ? sc.aci_cds.core10.sum : '',
        sc.gad7 ? sc.gad7.sum : '', sc.phq9 ? sc.phq9.sum : '', sc.phq9 ? sc.phq9.item9 : '', sc.isi ? sc.isi.sum : '',
        sc.mdq ? sc.mdq.yesCount : '', sc.mdq ? sc.mdq.resultado : '', sc.hcl32 ? sc.hcl32.yesCount : '', sc.bsds ? sc.bsds.sum : '',
        sc.raads14 ? sc.raads14.sum : '', sc.aq50 ? sc.aq50.sum : '', sc.raads_r ? sc.raads_r.sum : '', sc.cat_q ? sc.cat_q.sum : '',
        sc.gsq ? sc.gsq.sum : '', sc.ocir ? sc.ocir.sum : '', sc.spin ? sc.spin.sum : '', sc.pdss_sr ? sc.pdss_sr.sum : '', sc.itq ? sc.itq.ptsdSym : '', sc.itq ? sc.itq.dsoSym : '', sc.ders_sf ? sc.ders_sf.sum : '', sc.msi_bpd ? sc.msi_bpd.yesCount : '', sc.pcl5 ? sc.pcl5.sum : '', sc.audit ? sc.audit.sum : '', sc.audit ? sc.audit.auditC : '', sc.dast10 ? sc.dast10.sum : '', sc.rmeq ? sc.rmeq.sum : '', sc.ess ? sc.ess.sum : '', sc.bes ? sc.bes.sum : '', sc.salsex ? sc.salsex.sum : '', sc.fibser ? sc.fibser.burden : '', sc.who5 ? sc.who5.pct : ''
      ];
      lines.push(row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'));
    });
    downloadFile('escalas-clinicas-resumen-' + new Date().toISOString().slice(0, 10) + '.csv', '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  }

  function exportJson(state) {
    const payload = { exportado_en: new Date().toISOString(), version: window.APP_CONFIG.APP_VERSION, nota: 'Base anonimizada (sin nombres reales descifrados).', pacientes: state.data.pacientes, asignaciones: state.data.asignaciones, respuestas: state.data.respuestas, evaluaciones_clinicas: state.data.evaluaciones_clinicas, entrevistas_clinicas: state.data.entrevistas_clinicas || [] };
    downloadFile('escalas-clinicas-respaldo-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(payload, null, 2), 'application/json');
  }

  function renderPage(state) {
    const API = window.AppAPI, prefs = API.getPrefs(), isDark = prefs.theme === 'dark';
    const hasRemoteVault = !!(state.data && state.data.vault && state.data.vault.payload_cifrado), unlocked = !!state.vaultUnlocked;
    const sessExp = API.getSessionExpiresAt();
    return `
      <main class="container-wide">
        <div class="card"><h2 class="card-title">Configuración</h2><p class="card-desc">Apariencia, nombres protegidos, sesión automática, invitaciones y respaldos.</p></div>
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
            <div class="card-header" style="margin-bottom:6px;">
              <div><h3 class="card-title">${unlocked ? 'Nombres visibles' : 'Nombres protegidos'}</h3><p class="card-desc">Cifrado local AES-GCM 256-bit para nombres reales sincronizados.</p></div>
              <span class="badge ${unlocked ? 'badge-ok' : 'badge-warn'}">${unlocked ? 'Activos' : 'Ocultos'}</span>
            </div>
            ${unlocked ? `
              <p class="small muted"><strong>${Object.keys(state.vaultNames || {}).length}</strong> nombre(s) cargado(s).</p>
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
              <p id="set-vault-err" class="small" style="color:var(--alert-text);margin-top:6px;"></p>
            `}
          </section>
          <section class="card">
            <h3 class="card-title">Sesión y respaldos</h3>
            <p class="card-desc">${API.isDemoMode() ? 'Modo demostración local activo.' : (sessExp ? `Sesión automática activa hasta el <strong>${window.AppScoring.formatDateAR(sessExp)}</strong> (se renueva automáticamente).` : 'Sesión activa en este dispositivo.')}</p>
            <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
              <button type="button" class="btn" id="set-export-csv">Exportar puntajes (.CSV)</button>
              <button type="button" class="btn" id="set-export-json">Descargar respaldo completo (.JSON)</button>
            </div>
            <p class="small muted" style="margin-top:12px;">Versión frontend: <strong>v${esc(window.APP_CONFIG.APP_VERSION)}</strong></p>
          </section>
          <section class="card">
            <h3 class="card-title">Invitaciones predeterminadas</h3>
            <p class="card-desc">Mantené la marca <code>{ENLACE}</code> donde se inserta el link.</p>
            <div class="field" style="margin-top:10px;"><label>Invitación para Paciente</label><textarea id="set-inv-pac" class="textarea" rows="3">${esc(prefs.invitePatient)}</textarea></div>
            <div class="field"><label>Invitación para Allegados (enlace compartido)</label><textarea id="set-inv-inf" class="textarea" rows="3">${esc(prefs.inviteInformant)}</textarea></div>
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-ghost" id="set-inv-reset">Restaurar</button>
              <button type="button" class="btn btn-sm btn-primary" id="set-inv-save">Guardar</button>
            </div>
          </section>
        </div>
      </main>`;
  }

  function bindEvents(state, callbacks) {
    const API = window.AppAPI, { showToast, rerender } = callbacks;
    const bL = document.getElementById('set-theme-light'), bD = document.getElementById('set-theme-dark');
    if (bL) bL.addEventListener('click', () => { API.savePrefs({ theme: 'light' }); applyTheme('light'); rerender(); });
    if (bD) bD.addEventListener('click', () => { API.savePrefs({ theme: 'dark' });  applyTheme('dark');  rerender(); });

    const bU = document.getElementById('set-vault-unlock');
    if (bU) bU.addEventListener('click', async () => {
      const pass = document.getElementById('set-vault-pass').value, errEl = document.getElementById('set-vault-err'); errEl.textContent = '';
      if (!pass || pass.length < 6) { errEl.textContent = 'Mínimo 6 caracteres.'; return; }
      try {
        if (state.data.vault && state.data.vault.payload_cifrado) { state.vaultNames = await API.VaultCrypto.decryptObject(state.data.vault.payload_cifrado, pass); }
        else { state.vaultNames = {}; const c = await API.VaultCrypto.encryptObject({}, pass); await API.clinicianSaveVault(c); state.data.vault = { payload_cifrado: c, actualizado_en: new Date().toISOString() }; }
        state.vaultPassphrase = pass; state.vaultUnlocked = true; showToast('Nombres visibles en esta sesión.'); rerender();
      } catch (e) { errEl.textContent = 'Frase clave incorrecta.'; }
    });
    const bLk = document.getElementById('set-vault-lock');
    if (bLk) bLk.addEventListener('click', () => { state.vaultUnlocked = false; state.vaultPassphrase = ''; state.vaultNames = {}; showToast('Nombres ocultos.'); rerender(); });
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
      const c = await API.VaultCrypto.encryptObject(state.vaultNames, np); await API.clinicianSaveVault(c); state.vaultPassphrase = np; state.data.vault = { payload_cifrado: c, actualizado_en: new Date().toISOString() }; showToast('Frase clave actualizada.'); rerender();
    });
    const bCsv = document.getElementById('set-export-csv'), bJson = document.getElementById('set-export-json');
    if (bCsv) bCsv.addEventListener('click', () => { exportCsv(state); showToast('CSV descargado.'); });
    if (bJson) bJson.addEventListener('click', () => { exportJson(state); showToast('JSON descargado.'); });
    const bIs = document.getElementById('set-inv-save'), bIr = document.getElementById('set-inv-reset');
    if (bIs) bIs.addEventListener('click', () => { API.savePrefs({ invitePatient: document.getElementById('set-inv-pac').value.trim() || API.DEFAULT_PREFS.invitePatient, inviteInformant: document.getElementById('set-inv-inf').value.trim() || API.DEFAULT_PREFS.inviteInformant }); showToast('Invitaciones guardadas.'); });
    if (bIr) bIr.addEventListener('click', () => { API.savePrefs({ invitePatient: API.DEFAULT_PREFS.invitePatient, inviteInformant: API.DEFAULT_PREFS.inviteInformant }); showToast('Invitaciones restauradas.'); rerender(); });
  }

  return { applyTheme, renderPage, bindEvents, exportCsv, exportJson };
})();
