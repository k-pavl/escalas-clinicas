/**
 * Escalas Clínicas — Manual de Escalas + Campo de Licencias + Ayuda Contextual (?) (v1.2.0)
 */
window.ManualUI = (function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  const LIC_META = {
    libre:   { label: 'Uso libre', cls: 'lic-libre' },
    permiso: { label: 'Requiere permiso / registro', cls: 'lic-permiso' },
    paga:    { label: 'Con licencia paga', cls: 'lic-paga' }
  };

  const ENTRIES = [
    { key: 'gad7', grupo: 'Ansiedad', titulo: 'GAD-7 — Escala de Trastorno de Ansiedad Generalizada', modalidad: 'Autorreporte (7 ítems · últimos 14 días)', autor: 'Spitzer, Kroenke, Williams & Löwe (2006)', licencia_tipo: 'libre', licencia_nota: 'Dominio público / liberada sin restricción por Pfizer.', estructura: '7 ítems Likert 0–3 (rango 0–21).', cortes: '0–4: Mínima · 5–9: Leve · 10–14: Moderada (corte ≥10) · 15–21: Severa.', fortalezas: 'Breve, alta sensibilidad/especificidad para TAG (≥10) y excelente sensibilidad al cambio.', limitaciones: 'No diferencia ansiedad primaria de secundaria a TDAH, abstinencia o estados mixtos.', omisiones: 'Si falta 1 ítem (≤20%), prorrateo orientativo sin imputar 0.', referencia: 'Spitzer, R. L., Kroenke, K., Williams, J. B. W., & Löwe, B. (2006). Archives of Internal Medicine, 166(10), 1092–1097.' },
    { key: 'phq9', grupo: 'Depresión', titulo: 'PHQ-9 — Cuestionario de Salud del Paciente', modalidad: 'Autorreporte (9 ítems + impacto · últimos 14 días)', autor: 'Kroenke, Spitzer & Williams (2001)', licencia_tipo: 'libre', licencia_nota: 'Dominio público / liberada sin restricción por Pfizer.', estructura: '9 ítems DSM-5 (0–3; rango 0–27) + 1 ítem de impacto funcional.', cortes: '0–4 Mín. · 5–9 Leve · 10–14 Mod. (corte ≥10) · 15–19 Mod. grave · 20–27 Grave. Ítem 9 ≥1 activa Alerta de Seguridad.', fortalezas: 'Mapeo directo DSM, sensible al cambio y monitoreo sistemático del ítem 9.', limitaciones: 'Solapamiento somático con TDAH/insomnio; Ítem 9 positivo requiere evaluación directa (C-SSRS).', omisiones: 'Prorrateo orientativo con 1 omisión; indagar siempre si falta ítem 9.', referencia: 'Kroenke, K., Spitzer, R. L., & Williams, J. B. W. (2001). Journal of General Internal Medicine, 16(9), 606–613.' },
    { key: 'madrs', grupo: 'Depresión', titulo: 'MADRS — Escala de Depresión de Montgomery-Åsberg', modalidad: 'Heteroadministrada en consulta (10 ítems · última semana)', autor: 'Montgomery & Åsberg (1979)', licencia_tipo: 'libre', licencia_nota: 'Uso clínico libre (verificar permisos solo si se incluyen guías estructuradas editoriales).', estructura: '10 ítems puntuados por el clínico de 0 a 6 (rango 0–60).', cortes: '0–6 Normal/Remisión · 7–19 Leve · 20–34 Moderada · ≥35 Grave. Ítem 10 ≥2 activa alerta.', fortalezas: 'Alta sensibilidad al cambio farmacológico y menor sesgo por síntomas somáticos.', limitaciones: 'No evalúa síntomas depresivos atípicos (hipersomnia, hiperfagia).', omisiones: 'Evaluar los 10 ítems en entrevista.', referencia: 'Montgomery, S. A., & Åsberg, M. (1979). British Journal of Psychiatry, 134(4), 382–389.' },
    { key: 'cssrs', grupo: 'Depresión', titulo: 'C-SSRS — Escala Columbia de Ideación Suicida (Screener)', modalidad: 'Heteroadministrada en consulta (6 preguntas)', autor: 'Posner et al. (2011)', licencia_tipo: 'permiso', licencia_nota: 'Uso clínico gratuito vía Columbia Lighthouse Project; verificar registro/acuerdo para distribución digital a terceros.', estructura: '5 preguntas de ideación (último mes; si P2=No se saltean P3–P5) + pregunta 6 de conducta suicida (vida / ≤3 m).', cortes: 'Bajo: P1/P2 · Moderado: P3 o conducta >3 m · Alto: P4, P5 o conducta ≤3 m.', fortalezas: 'Estandariza la estratificación de riesgo tras una alerta en PHQ-9 o MADRS.', limitaciones: 'Complementa, no reemplaza el juicio clínico ni el plan de seguridad.', omisiones: 'Registrar todas las preguntas aplicables.', referencia: 'Posner, K., et al. (2011). American Journal of Psychiatry, 168(12), 1266–1277.' },
    { key: 'isi', grupo: 'Sueño', titulo: 'ISI — Índice de Gravedad del Insomnio', modalidad: 'Autorreporte (7 ítems · últimos 14 días)', autor: 'Bastien, Vallières & Morin (2001)', licencia_tipo: 'permiso', licencia_nota: 'Administrada por Mapi Research Trust (ePROVIDE); verificar permiso antes de redistribuir en software a terceros.', estructura: '7 ítems 0–4 (rango 0–28).', cortes: '0–7 Sin insomnio · 8–14 Subumbral · 15–21 Clínico moderado · 22–28 Grave.', fortalezas: 'Sensible a TCC-I y ajustes farmacológicos (caída ≥8 pts = respuesta clínica).', limitaciones: 'No discrimina apnea obstructiva ni fase retrasada de sueño.', omisiones: 'Prorrateo orientativo con 1 omisión.', referencia: 'Bastien, C. H., Vallières, A., & Morin, C. M. (2001). Sleep Medicine, 2(4), 297–307.' },
    { key: 'asrs_v11', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'ASRS v1.1 — Escala de Autorreporte de TDAH (OMS)', modalidad: 'Autorreporte (18 ítems: Parte A 6 + Parte B 12 · 6 meses)', autor: 'Kessler et al. / OMS (2005)', licencia_tipo: 'libre', licencia_nota: 'Uso clínico y académico gratuito con atribución a la OMS.', estructura: '18 ítems 0–4. Parte A (1–6) tiene zonas sombreadas oficiales (ítems 1–3 ≥2; ítems 4–6 ≥3).', cortes: 'Tamizaje POSITIVO si ≥4/6 ítems de Parte A caen en zona sombreada.', fortalezas: 'Breve, libre y excelente tamizaje inicial de adultos.', limitaciones: 'No evalúa edad de inicio ni descarta comorbilidades.', omisiones: 'Conteo calculado sobre ítems respondidos.', referencia: 'Kessler, R. C., et al. (2005). Psychological Medicine, 35(2), 245–256.' },
    { key: 'baars_infancia', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BAARS-IV Infancia — Retrospectivo (5 a 12 años)', modalidad: 'Autorreporte y Allegado (18 ítems + ámbitos)', autor: 'Russell A. Barkley (2011)', licencia_tipo: 'paga', licencia_nota: 'Licencia editorial de The Guilford Press (Barkley, 2011). No redistribuir a terceros sin licencia.', estructura: '18 ítems (1–9 Inat., 10–18 H/I) escala 1–4 + ámbitos.', cortes: 'Ítems en 3 o 4: ≥3 inicio (<12 a) · ≥6 umbral infantil clásico.', fortalezas: 'Contrasta inicio infantil entre paciente y múltiples informantes.', limitaciones: 'Sesgo de recuerdo retrospectivo.', omisiones: 'Nunca imputa 1; media real y prorrateo si falta ≤20%.', referencia: 'Barkley, R. A. (2011). BAARS-IV. Guilford Press.' },
    { key: 'baars_actual', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BAARS-IV Actual + SCT (últimos 6 meses)', modalidad: 'Autorreporte y Allegado (27 ítems + inicio + ámbitos)', autor: 'Russell A. Barkley (2011)', licencia_tipo: 'paga', licencia_nota: 'Licencia editorial de The Guilford Press (Barkley, 2011).', estructura: '1–9 Inat., 10–14 Hip., 15–18 Imp., 19–27 SCT/CDS (1–4) + edad de inicio y ámbitos.', cortes: 'DSM-5-TR adulto: ≥5/9 síntomas en Inatención y/o H/I. SCT ≥5 sugiere explorar CDS.', fortalezas: 'Alineación DSM-5-TR, contraste multi-allegado y módulo SCT.', limitaciones: 'Sensible a depresión, ansiedad o insomnio.', omisiones: 'Sin imputación de 1; alerta si falta >20%.', referencia: 'Barkley, R. A. (2011). BAARS-IV. Guilford Press.' },
    { key: 'bdefs_lf', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BDEFS-LF — Funciones Ejecutivas (89 ítems)', modalidad: 'Autorreporte y Allegado (89 ítems · últimos 6 meses)', autor: 'Russell A. Barkley (2011)', licencia_tipo: 'paga', licencia_nota: 'Licencia editorial de The Guilford Press (Barkley, 2011).', estructura: '5 dimensiones (1–4): Tiempo, Organización, Autocontrol, Automotivación y Autorreg. Emocional.', cortes: 'Ref. orientativa actual: media ≥2,0 moderada · ≥2,5 elevada (manual: ≥Percentil 93).', fortalezas: 'Alta validez ecológica para impacto ejecutivo cotidiano.', limitaciones: 'Extensión de 89 ítems; también se eleva en depresión.', omisiones: 'Media y prorrateo independientes por dimensión.', referencia: 'Barkley, R. A. (2011). BDEFS for Adults. Guilford Press.' },
    { key: 'bfis_lf', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BFIS-LF — Deterioro Funcional (15 áreas)', modalidad: 'Autorreporte y Allegado (15 dominios · 0–9 / NO)', autor: 'Russell A. Barkley (2011)', licencia_tipo: 'paga', licencia_nota: 'Licencia editorial de The Guilford Press (Barkley, 2011).', estructura: '15 áreas de la vida adulta puntuadas de 0 a 9 + NO (No corresponde).', cortes: 'Por área: ≥5 moderado · ≥7 severo. DSM-5-TR: ≥5 en ≥2 áreas.', fortalezas: 'Operacionaliza el impacto funcional real por área concreta.', limitaciones: 'No discrimina causalidad diagnóstica aislada.', omisiones: '"NO" se excluye del denominador.', referencia: 'Barkley, R. A. (2011). BFIS for Adults. Guilford Press.' },
    { key: 'aci_cds', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'ACI — Inventario de Concentración del Adulto (CDS)', modalidad: 'Autorreporte (16 ítems · últimos 6 meses)', autor: 'Becker, Burns, Garner et al. (2018)', licencia_tipo: 'permiso', licencia_nota: 'Uso clínico/investigación libre; confirmar autorización del autor para redistribución digital abierta.', estructura: '16 ítems 0–3 (total 48). Núcleo discriminante CDS de 10 ítems (rango 0–30).', cortes: 'Núcleo 10: <15 bajo · 15–19 moderado/limítrofe · ≥20 elevado.', fortalezas: 'Separa CDS respecto de inatención TDAH y depresión.', limitaciones: 'Descartar hipotiroidismo, anemia, apnea o sedación.', omisiones: 'Media real en total y núcleo 10.', referencia: 'Becker, S. P., et al. (2018). Assessment, 25(6), 763–774.' },
    { key: 'wurs25', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'WURS-25 — Escala Retrospectiva de Wender Utah', modalidad: 'Autorreporte (25 ítems · infancia)', autor: 'Ward, Wender & Reimherr (1993)', licencia_tipo: 'libre', licencia_nota: 'Uso clínico/académico habitualmente libre (verificar en caso de uso comercial).', estructura: '25 ítems 0–4 (rango 0–100) sobre síntomas atencionales, conducta y regulación afectiva en primaria.', cortes: '<36 bajo umbral · 36–45 sugestivo (alta sensibilidad) · ≥46 muy sugestivo (alta especificidad).', fortalezas: 'Útil cuando el recuerdo de síntomas DSM puros es difuso o hubo labilidad emocional infantil.', limitaciones: 'Puede elevarse en depresión, TLP o trauma infantil.', omisiones: 'Prorrateo orientativo si falta ≤20%.', referencia: 'Ward, M. F., Wender, P. H., & Reimherr, F. W. (1993). American Journal of Psychiatry, 150(6), 885–890.' },
    { key: 'diva5', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'DIVA-5 — Entrevista Diagnóstica del TDAH en Adultos', modalidad: 'Heteroadministrada en consulta (60–90 min)', autor: 'Kooij, Francken & Bron (2019 · 3.ª ed.)', licencia_tipo: 'paga', licencia_nota: 'Licencia paga de DIVA Foundation (licencia individual por clínico y aparte para plataformas online).', estructura: 'Partes 1 (A1–A9), 2 (H/I 1–9), 3 (Inicio y disfunción en 5 áreas) + Formulario DSM-5.', cortes: 'Infancia ≥3 síntomas (<12 a); Adultez ≥5/9 Inatención y/o H/I (≥6 m) + ≥2 áreas + Criterio E.', fortalezas: 'Estándar clínico semiestructurado de referencia en adultos.', limitaciones: 'Complementar siempre con tamizaje de comorbilidades.', omisiones: 'Juicio clínico integrando paciente, allegados e informes.', referencia: 'Kooij, J. J. S., Francken, M. H., & Bron, T. I. (2019). DIVA-5 (3.ª ed.). DIVA Foundation.' },
    { key: 'mdq', grupo: 'Trastorno bipolar', titulo: 'MDQ — Cuestionario de Trastornos del Estado de Ánimo', modalidad: 'Autorreporte (13 ítems Sí/No + P2–P5)', autor: 'Hirschfeld et al. (2000)', licencia_tipo: 'permiso', licencia_nota: 'Uso clínico extendido con copyright del autor; confirmar permiso para software compartido.', estructura: '13 síntomas vitales + concurrencia (P2) + impacto (P3) + flia (P4) + dx previo (P5).', cortes: 'Positivo completo: ≥7 Sí + P2 (Sí) + P3 (Moderado/Serio). Parcial: ≥7 + P2 (valorar TB-II).', fortalezas: 'Muy alta especificidad antes de iniciar antidepresivos o estimulantes.', limitaciones: 'Baja sensibilidad en TB-II; falsos positivos en TLP/TDAH irritable.', omisiones: 'Cuenta ítems con "Sí" y reporta omisiones.', referencia: 'Hirschfeld, R. M. A., et al. (2000). American Journal of Psychiatry, 157(11), 1873–1875.' },
    { key: 'hcl32', grupo: 'Trastorno bipolar', titulo: 'HCL-32 — Lista de Comprobación de Hipomanía', modalidad: 'Autorreporte (32 ítems Sí/No + duración/impacto)', autor: 'Angst et al. (2005)', licencia_tipo: 'libre', licencia_nota: 'Uso clínico e investigación habitualmente libre.', estructura: '32 ítems Sí/No con Factor 1 (Activo/Eufórico, 18 ítems) y Factor 2 (Irritable/Riesgo, 8 ítems).', cortes: '≥14/32 Sí sugiere hipomanía pasada (11–13 limítrofe).', fortalezas: 'Alta sensibilidad para TB-II; separa activación productiva de irritabilidad.', limitaciones: 'Especificidad moderada; diferenciar siempre de TLP y TDAH.', omisiones: 'Suma ítems "Sí" e informa omisiones.', referencia: 'Angst, J., et al. (2005). Journal of Affective Disorders, 88(2), 217–233.' },
    { key: 'bsds', grupo: 'Trastorno bipolar', titulo: 'BSDS — Escala Diagnóstica del Espectro Bipolar', modalidad: 'Autorreporte narrativo (19 frases + ajuste global)', autor: 'Ghaemi et al. (2005) · Arg. Zaratiegui et al. (2011)', licencia_tipo: 'libre', licencia_nota: 'Uso clínico y académico habitualmente libre con atribución.', estructura: '19 oraciones tildables (1 pt c/u) + ajuste global (0, 2, 4 o 6 pts; rango 0–25).', cortes: '0–6 improbable · 7–12 baja · 13–19 moderada (corte ≥13) · ≥20 alta probabilidad.', fortalezas: 'Validada en 11 centros de Argentina; captura el patrón bifásico completo (depresión + elevación).', limitaciones: 'Posibles falsos positivos en TLP/TDAH; revisar frase 6 si está tildada (ideación en fases bajas).', omisiones: 'Requiere el ajuste global final para el puntaje sobre 25.', referencia: 'Zaratiegui, R. M., et al. (2011). Journal of Affective Disorders, 132(3), 445–449.' },
    { key: 'ymrs', grupo: 'Trastorno bipolar', titulo: 'YMRS — Escala de Manía de Young', modalidad: 'Heteroadministrada en consulta (11 ítems · 48 h)', autor: 'Young et al. (1978)', licencia_tipo: 'libre', licencia_nota: 'Uso clínico habitualmente libre.', estructura: '11 ítems (7 ítems 0–4 y 4 ítems 0–8; rango 0–60).', cortes: '0–12 Remisión · 13–19 Hipomanía/mínimos · 20–25 Manía leve · 26–37 Moderada · ≥38 Grave.', fortalezas: 'Estándar de cuantificación basal y monitoreo de viraje en seguimiento.', limitaciones: 'Diferenciar presión del habla maníaca de verborragia TDAH.', omisiones: 'Total calculado sobre ítems evaluados.', referencia: 'Young, R. C., et al. (1978). British Journal of Psychiatry, 133(5), 429–435.' },
    { key: 'bipolarity_index', grupo: 'Trastorno bipolar', titulo: 'Bipolarity Index (BI) — Índice de Bipolaridad de Sachs', modalidad: 'Heteroadministrada en consulta (5 dominios · 0–100)', autor: 'Sachs (2004) · Aiken et al. (2015)', licencia_tipo: 'libre', licencia_nota: 'Uso clínico y académico libre con atribución.', estructura: '5 dominios (0–20 c/u): Episodio, Edad de inicio, Curso, Respuesta a tratamiento y Antecedentes familiares.', cortes: '<30 baja · 30–49 intermedia · ≥50 alta probabilidad de espectro bipolar.', fortalezas: 'Integra validadores longitudinales clave más allá de la foto sintomática transversal.', limitaciones: 'Depende de la calidad de la anamnesis longitudinal.', omisiones: 'Completar los 5 dominios para lectura sobre 100.', referencia: 'Aiken, C. B., Weisler, R. H., & Sachs, G. S. (2015). Journal of Affective Disorders, 177, 59–64.' }
  ];

  const EXTRA_HELP = {
    perfil_cognitivo: { titulo: 'Perfil Cognitivo — TDAH vs. Desconexión Cognitiva (CDS)', cortes: 'Comparación normalizada (0–100%). Referencia en 50%.', fortalezas: 'Contrasta síntomas TDAH clásicos frente a CDS (SCT/ACI).', limitaciones: 'Confirmar siempre con los cortes propios de cada escala.' },
    contraste_allegado: { titulo: 'Comparativa Horizontal — Paciente vs. Allegados', cortes: 'Barras horizontales por dimensión con todos los allegados identificados por vínculo.', fortalezas: 'Permite contrastar múltiples informantes sin recortar nombres de dimensiones.', limitaciones: 'Ponderar siempre contexto y etapa de conocimiento.' }
  };

  function showHelpModal(key) {
    const entry = ENTRIES.find(e => e.key === key) || EXTRA_HELP[key]; if (!entry) return;
    const lic = entry.licencia_tipo ? LIC_META[entry.licencia_tipo] : null;
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:560px;">
        <div class="card-header" style="margin-bottom:8px;">
          <div>
            <h3 class="card-title">${esc(entry.titulo)}</h3>
            ${entry.modalidad ? `<p class="small muted" style="margin:2px 0 0;">${esc(entry.modalidad)}${entry.autor ? ' · ' + esc(entry.autor) : ''}</p>` : ''}
            ${lic ? `<div style="margin-top:6px;"><span class="lic-badge ${lic.cls}">${esc(lic.label)}</span></div>` : ''}
          </div>
          <button type="button" class="btn btn-sm btn-ghost" id="help-x">✕</button>
        </div>
        <div class="manual-body" style="padding:8px 0 0;border-top:1px solid var(--border);">
          <div><div class="manual-section-title">Puntos de corte</div><div>${esc(entry.cortes)}</div></div>
          ${entry.estructura ? `<div><div class="manual-section-title">Estructura</div><div>${esc(entry.estructura)}</div></div>` : ''}
          ${entry.fortalezas ? `<div><div class="manual-section-title">Puntos fuertes</div><div>${esc(entry.fortalezas)}</div></div>` : ''}
          ${entry.limitaciones ? `<div><div class="manual-section-title">Limitaciones y sesgos</div><div>${esc(entry.limitaciones)}</div></div>` : ''}
          ${entry.licencia_nota ? `<div><div class="manual-section-title">Licencia (informativo)</div><div>${esc(entry.licencia_nota)}</div></div>` : ''}
          ${entry.referencia ? `<div class="small muted" style="border-top:1px dashed var(--border);padding-top:6px;"><strong>Referencia (APA 7.ª):</strong> ${esc(entry.referencia)}</div>` : ''}
        </div>
        <div class="modal-actions"><button type="button" class="btn btn-primary" id="help-close">Entendido</button></div>
      </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    modal.querySelector('#help-x').addEventListener('click', () => modal.remove());
    modal.querySelector('#help-close').addEventListener('click', () => modal.remove());
  }

  function renderPage() {
    const groups = ['TDAH y Desconexión Cognitiva', 'Trastorno bipolar', 'Depresión', 'Ansiedad', 'Sueño'];
    return `
      <main class="container-wide">
        <div class="card">
          <div class="card-header" style="margin-bottom:8px;">
            <div>
              <h2 class="card-title">Manual de Escalas (${ENTRIES.length} instrumentos)</h2>
              <p class="card-desc">Referencia técnica con estado informativo de licencias (decisiones sobre terceros pendientes para futuras versiones).</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <select id="manual-lic-filter" class="select" style="width:auto;min-width:170px;">
                <option value="">Todas las licencias</option>
                <option value="libre">Uso libre</option>
                <option value="permiso">Requiere permiso / registro</option>
                <option value="paga">Con licencia paga</option>
              </select>
              <input type="search" id="manual-search" class="input" placeholder="Buscar escala o corte..." style="max-width:240px;">
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span class="lic-badge lic-libre">Uso libre: ${ENTRIES.filter(e => e.licencia_tipo === 'libre').length}</span>
            <span class="lic-badge lic-permiso">Permiso / registro: ${ENTRIES.filter(e => e.licencia_tipo === 'permiso').length}</span>
            <span class="lic-badge lic-paga">Licencia paga: ${ENTRIES.filter(e => e.licencia_tipo === 'paga').length}</span>
          </div>
        </div>
        <div id="manual-groups-wrap">
          ${groups.map(g => {
            const list = ENTRIES.filter(e => e.grupo === g);
            return `<section class="card manual-group-section" data-group="${esc(g)}">
              <h3 class="card-title" style="margin-bottom:12px;color:var(--primary);">${esc(g)}</h3>
              <div class="manual-grid">${list.map(e => {
                const lic = LIC_META[e.licencia_tipo] || LIC_META.permiso;
                return `<details class="manual-card" data-lic="${esc(e.licencia_tipo)}" data-search="${esc((e.titulo + ' ' + e.cortes + ' ' + e.fortalezas + ' ' + e.grupo + ' ' + lic.label).toLowerCase())}">
                  <summary>
                    <div style="min-width:0;"><div>${esc(e.titulo)}</div><div class="small muted" style="font-weight:400;margin-top:2px;">${esc(e.modalidad)} · ${esc(e.autor)}</div></div>
                    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
                      <span class="lic-badge ${lic.cls}">${esc(lic.label)}</span>
                    </div>
                  </summary>
                  <div class="manual-body">
                    <div><div class="manual-section-title">Licencia y derechos (informativo)</div><div><span class="lic-badge ${lic.cls}" style="margin-right:6px;">${esc(lic.label)}</span> ${esc(e.licencia_nota)}</div></div>
                    <div><div class="manual-section-title">Estructura</div><div>${esc(e.estructura)}</div></div>
                    <div><div class="manual-section-title">Puntos de corte</div><div>${esc(e.cortes)}</div></div>
                    <div><div class="manual-section-title">Puntos fuertes</div><div>${esc(e.fortalezas)}</div></div>
                    <div><div class="manual-section-title">Limitaciones y sesgos</div><div>${esc(e.limitaciones)}</div></div>
                    <div><div class="manual-section-title">Omisiones</div><div>${esc(e.omisiones)}</div></div>
                    <div class="small muted" style="border-top:1px dashed var(--border);padding-top:8px;"><strong>Referencia (APA 7.ª):</strong> ${esc(e.referencia)}</div>
                  </div>
                </details>`;
              }).join('')}</div>
            </section>`;
          }).join('')}
        </div>
      </main>`;
  }

  function bindEvents() {
    const inp = document.getElementById('manual-search'), sel = document.getElementById('manual-lic-filter');
    const apply = () => {
      const q = inp ? inp.value.trim().toLowerCase() : '', lf = sel ? sel.value : '';
      document.querySelectorAll('.manual-card').forEach(c => {
        const ok = (!q || c.getAttribute('data-search').indexOf(q) !== -1) && (!lf || c.getAttribute('data-lic') === lf);
        c.style.display = ok ? '' : 'none'; if (q && ok) c.open = true;
      });
      document.querySelectorAll('.manual-group-section').forEach(s => { s.style.display = Array.from(s.querySelectorAll('.manual-card')).some(c => c.style.display !== 'none') ? '' : 'none'; });
    };
    if (inp) inp.addEventListener('input', apply);
    if (sel) sel.addEventListener('change', apply);
  }

  return { ENTRIES, LIC_META, showHelpModal, renderPage, bindEvents };
})();
