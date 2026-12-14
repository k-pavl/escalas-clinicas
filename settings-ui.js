/**
 * Escalas Clínicas — Pestaña Configuración (v1.1.0)
 * Centraliza:
 * - Apariencia: Tema claro / Tema oscuro (fondo negro puro, sin llamarlo OLED)
 * - Nombres protegidos / Nombres visibles (reemplaza "Bóveda", cifrado AES-GCM 256)
 * - Textos editables de invitación para Paciente y Allegado
 * - Exportación de base completa (CSV / JSON solo con códigos)
 */
window.SettingsUI = (function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function applyTheme(theme) {
    document.body.classList.toggle('theme-dark', theme === 'dark');
    document.body.classList.remove('theme-oled');
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  function exportCsv(state) {
    const S = window.AppScoring;
    const headers = [
      'paciente_id', 'fecha_nacimiento', 'baremo_bdefs', 'rol', 'vinculo', 'fecha_envio',
      'baars_inf_inat_sum', 'baars_inf_inat_c3', 'baars_inf_hi_sum', 'baars_inf_hi_c3',
      'baars_act_inat_sum', 'baars_act_inat_c3', 'baars_act_hi_sum', 'baars_act_hi_c3', 'baars_act_sct_sum',
      'bdefs_total_sum', 'bfis_media', 'aci_total', 'aci_core10',
      'gad7_sum', 'mdq_si', 'mdq_resultado', 'isi_sum', 'phq9_sum', 'phq9_item9'
    ];
    const lines = [headers.join(';')];
    const pacMap = {};
    (state.data.pacientes || []).forEach(p => { pacMap[p.paciente_id] = p; });
    (state.data.respuestas || []).filter(r => r.fecha_envio).forEach(r => {
      const p = pacMap[r.paciente_id] || {};
      const sc = S.scoreSubmission(r);
      const bi = sc.baars_infancia || sc.baars_infancia_allegado;
      const ba = sc.baars_actual || sc.baars_actual_allegado;
      const bd = sc.bdefs_lf || sc.bdefs_lf_allegado;
      const bf = sc.bfis_lf || sc.bfis_lf_allegado;
      const row = [
        r.paciente_id, p.fecha_nacimiento || p.anio_nacimiento || '', p.baremo_bdefs || p.sexo || '',
        r.rol, r.vinculo || '', String(r.fecha_envio).slice(0, 10),
        bi ? bi.inat.sum : '', bi ? bi.inat.count3 : '', bi ? bi.hi.sum : '', bi ? bi.hi.count3 : '',
        ba ? ba.inat.sum : '', ba ? ba.inat.count3 : '', ba ? ba.hi.sum : '', ba ? ba.hi.count3 : '', ba ? ba.sct.sum : '',
        bd ? bd.total.sum : '', bf && bf.mean !== null ? S.formatNum(bf.mean, 2) : '',
        sc.aci_cds ? sc.aci_cds.total.sum : '', sc.aci_cds ? sc.aci_cds.core10.sum : '',
        sc.gad7 ? sc.gad7.sum : '', sc.mdq ? sc.mdq.yesCount : '', sc.mdq ? sc.mdq.resultado : '',
        sc.isi ? sc.isi.sum : '', sc.phq9 ? sc.phq9.sum : '', sc.phq9 ? sc.phq9.item9 : ''
      ];
      lines.push(row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'));
    });
    downloadFile('escalas-clinicas-resumen-' + new Date().toISOString().slice(0, 10) + '.csv', '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  }

  function exportJson(state) {
    const payload = {
      exportado_en: new Date().toISOString(),
      version: window.APP_CONFIG.APP_VERSION,
      nota: 'Base anonimizada por código de paciente (sin nombres reales descifrados).',
      pacientes: state.data.pacientes,
      asignaciones: state.data.asignaciones,
      respuestas: state.data.respuestas,
      evaluaciones_clinicas: state.data.evaluaciones_clinicas,
      entrevistas_clinicas: state.data.entrevistas_clinicas || []
    };
    downloadFile('escalas-clinicas-respaldo-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(payload, null, 2), 'application/json');
  }

  function renderPage(state) {
    const prefs = window.AppAPI.getPrefs();
    const isDark = prefs.theme === 'dark';
    const hasRemoteVault = !!(state.data && state.data.vault && state.data.vault.payload_cifrado);
    const unlocked = !!state.vaultUnlocked;
    const countNames = Object.keys(state.vaultNames || {}).length;

    return `
      <main class="container-wide">
        <div class="card">
          <h2 class="card-title">Configuración</h2>
          <p class="card-desc">Preferencias del panel profesional, gestión de nombres protegidos, invitaciones y respaldos.</p>
        </div>

        <div class="settings-grid">
          <!-- 1. Apariencia -->
          <section class="card">
            <h3 class="card-title">Apariencia</h3>
            <p class="card-desc">Elegí el tema visual del panel profesional (la vista del paciente mantiene siempre el tema claro de lectura).</p>
            <div style="display:flex;gap:10px;margin-top:14px;">
              <button type="button" class="btn ${!isDark ? 'btn-primary' : ''}" id="set-theme-light" style="flex:1;">Tema claro</button>
              <button type="button" class="btn ${isDark ? 'btn-primary' : ''}" id="set-theme-dark" style="flex:1;">Tema oscuro</button>
            </div>
          </section>

          <!-- 2. Nombres protegidos / Nombres visibles -->
          <section class="card">
            <div class="card-header" style="margin-bottom:6px;">
              <div>
                <h3 class="card-title">${unlocked ? 'Nombres visibles' : 'Nombres protegidos'}</h3>
                <p class="card-desc">Cifrado local AES-GCM 256-bit para asociar códigos de paciente con nombres reales entre tus dispositivos sin exponerlos en la planilla.</p>
              </div>
              <span class="badge ${unlocked ? 'badge-ok' : 'badge-warn'}">${unlocked ? 'Activos' : 'Ocultos'}</span>
            </div>

            ${unlocked ? `
              <p class="small muted">Tenés <strong>${countNames}</strong> nombre(s) real(es) cargado(s). Mientras esté abierto verás los nombres en tu panel.</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
                <button type="button" class="btn btn-sm" id="set-vault-lock">Ocultar nombres ahora</button>
                <button type="button" class="btn btn-sm" id="set-vault-export">Descargar respaldo JSON</button>
                <label class="btn btn-sm" style="cursor:pointer;">
                  Importar respaldo
                  <input type="file" id="set-vault-import" accept=".json" style="display:none;">
                </label>
              </div>
              <hr class="divider">
              <div class="field" style="margin-bottom:8px;">
                <label>Cambiar frase clave (opcional)</label>
                <div style="display:flex;gap:8px;">
                  <input type="password" id="set-vault-newpass" class="input" placeholder="Nueva frase clave (mín. 6 caracteres)">
                  <button type="button" class="btn btn-sm btn-primary" id="set-vault-changepass">Actualizar</button>
                </div>
              </div>
            ` : `
              <p class="small muted" style="margin-bottom:10px;">
                ${hasRemoteVault
                  ? 'Ingresá tu frase clave para mostrar los nombres reales de tus pacientes en este dispositivo.'
                  : 'Creá una frase clave personal (mín. 6 caracteres) para habilitar el registro cifrado de nombres reales.'}
              </p>
              <div style="display:flex;gap:8px;">
                <input type="password" id="set-vault-pass" class="input" placeholder="Frase clave personal">
                <button type="button" class="btn btn-primary" id="set-vault-unlock">${hasRemoteVault ? 'Mostrar nombres' : 'Activar protección'}</button>
              </div>
              <p id="set-vault-err" class="small" style="color:var(--alert-text);margin-top:6px;"></p>
            `}
          </section>

          <!-- 3. Datos y respaldos -->
          <section class="card">
            <h3 class="card-title">Datos y respaldos</h3>
            <p class="card-desc">Descargá tu base anonimizada (identificada únicamente por códigos de paciente, sin nombres reales) para análisis estadístico o resguardo.</p>
            <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
              <button type="button" class="btn" id="set-export-csv">Exportar resumen de puntajes (.CSV para Excel / SPSS / R)</button>
              <button type="button" class="btn" id="set-export-json">Descargar respaldo completo de la base (.JSON)</button>
            </div>
            <p class="small muted" style="margin-top:12px;">
              Versión frontend: <strong>v${esc(window.APP_CONFIG.APP_VERSION)}</strong> · Modo: <strong>${window.AppAPI.isDemoMode() ? 'Demostración local' : 'Conectado a Google Sheets'}</strong>
            </p>
          </section>

          <!-- 4. Invitaciones predeterminadas -->
          <section class="card">
            <h3 class="card-title">Invitaciones predeterminadas</h3>
            <p class="card-desc">Personalizá el texto que se copia al tocar <strong>Copiar invitación</strong>. Mantené la marca <code>{ENLACE}</code> donde debe insertarse el link único.</p>
            <div class="field" style="margin-top:10px;">
              <label>Invitación para Paciente</label>
              <textarea id="set-inv-pac" class="textarea" rows="4">${esc(prefs.invitePatient)}</textarea>
            </div>
            <div class="field">
              <label>Invitación para Allegado / Informante</label>
              <textarea id="set-inv-inf" class="textarea" rows="4">${esc(prefs.inviteInformant)}</textarea>
            </div>
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-ghost" id="set-inv-reset">Restaurar textos por defecto</button>
              <button type="button" class="btn btn-sm btn-primary" id="set-inv-save">Guardar invitaciones</button>
            </div>
          </section>
        </div>
      </main>
    `;
  }

  function bindEvents(state, callbacks) {
    const API = window.AppAPI;
    const { showToast, rerender } = callbacks;

    const btnLight = document.getElementById('set-theme-light');
    const btnDark  = document.getElementById('set-theme-dark');
    if (btnLight) btnLight.addEventListener('click', () => { API.savePrefs({ theme: 'light' }); applyTheme('light'); rerender(); });
    if (btnDark)  btnDark.addEventListener('click',  () => { API.savePrefs({ theme: 'dark' });  applyTheme('dark');  rerender(); });

    const btnUnlock = document.getElementById('set-vault-unlock');
    if (btnUnlock) {
      btnUnlock.addEventListener('click', async () => {
        const pass = document.getElementById('set-vault-pass').value;
        const errEl = document.getElementById('set-vault-err');
        errEl.textContent = '';
        if (!pass || pass.length < 6) { errEl.textContent = 'Ingresá una frase clave de al menos 6 caracteres.'; return; }
        try {
          if (state.data.vault && state.data.vault.payload_cifrado) {
            state.vaultNames = await API.VaultCrypto.decryptObject(state.data.vault.payload_cifrado, pass);
            state.vaultPassphrase = pass;
            state.vaultUnlocked = true;
            showToast('Nombres reales visibles en esta sesión.');
          } else {
            state.vaultNames = {};
            state.vaultPassphrase = pass;
            state.vaultUnlocked = true;
            const cipher = await API.VaultCrypto.encryptObject({}, pass);
            await API.clinicianSaveVault(cipher);
            state.data.vault = { payload_cifrado: cipher, actualizado_en: new Date().toISOString() };
            showToast('Protección de nombres activada.');
          }
          rerender();
        } catch (e) {
          errEl.textContent = 'Frase clave incorrecta. No se pudieron descifrar los nombres.';
        }
      });
    }

    const btnLock = document.getElementById('set-vault-lock');
    if (btnLock) btnLock.addEventListener('click', () => {
      state.vaultUnlocked = false;
      state.vaultPassphrase = '';
      state.vaultNames = {};
      showToast('Nombres ocultos (solo códigos visibles).');
      rerender();
    });

    const btnVaultExp = document.getElementById('set-vault-export');
    if (btnVaultExp) btnVaultExp.addEventListener('click', async () => {
      const cipher = await API.VaultCrypto.encryptObject(state.vaultNames, state.vaultPassphrase);
      downloadFile('nombres-protegidos-' + new Date().toISOString().slice(0, 10) + '.json', cipher, 'application/json');
      showToast('Respaldo cifrado descargado.');
    });

    const inpVaultImp = document.getElementById('set-vault-import');
    if (inpVaultImp) inpVaultImp.addEventListener('change', async (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const obj = await API.VaultCrypto.decryptObject(text, state.vaultPassphrase);
        state.vaultNames = { ...state.vaultNames, ...obj };
        const cipher = await API.VaultCrypto.encryptObject(state.vaultNames, state.vaultPassphrase);
        await API.clinicianSaveVault(cipher);
        state.data.vault = { payload_cifrado: cipher, actualizado_en: new Date().toISOString() };
        showToast('Nombres importados y sincronizados.');
        rerender();
      } catch (e) {
        showToast('No se pudo descifrar el archivo con la frase clave actual.');
      }
    });

    const btnChangePass = document.getElementById('set-vault-changepass');
    if (btnChangePass) btnChangePass.addEventListener('click', async () => {
      const np = document.getElementById('set-vault-newpass').value;
      if (!np || np.length < 6) { showToast('La nueva frase clave debe tener al menos 6 caracteres.'); return; }
      try {
        const cipher = await API.VaultCrypto.encryptObject(state.vaultNames, np);
        await API.clinicianSaveVault(cipher);
        state.vaultPassphrase = np;
        state.data.vault = { payload_cifrado: cipher, actualizado_en: new Date().toISOString() };
        showToast('Frase clave actualizada y sincronizada.');
        rerender();
      } catch (e) {
        showToast('Error al actualizar frase clave: ' + e.message);
      }
    });

    const btnCsv = document.getElementById('set-export-csv');
    if (btnCsv) btnCsv.addEventListener('click', () => { exportCsv(state); showToast('Resumen CSV descargado.'); });
    const btnJson = document.getElementById('set-export-json');
    if (btnJson) btnJson.addEventListener('click', () => { exportJson(state); showToast('Respaldo JSON descargado.'); });

    const btnInvSave = document.getElementById('set-inv-save');
    if (btnInvSave) btnInvSave.addEventListener('click', () => {
      API.savePrefs({
        invitePatient: document.getElementById('set-inv-pac').value.trim() || API.DEFAULT_PREFS.invitePatient,
        inviteInformant: document.getElementById('set-inv-inf').value.trim() || API.DEFAULT_PREFS.inviteInformant
      });
      showToast('Textos de invitación guardados.');
    });

    const btnInvReset = document.getElementById('set-inv-reset');
    if (btnInvReset) btnInvReset.addEventListener('click', () => {
      API.savePrefs({ invitePatient: API.DEFAULT_PREFS.invitePatient, inviteInformant: API.DEFAULT_PREFS.inviteInformant });
      showToast('Invitaciones restauradas a valores predeterminados.');
      rerender();
    });
  }

  return { applyTheme, renderPage, bindEvents, exportCsv, exportJson };
})();
