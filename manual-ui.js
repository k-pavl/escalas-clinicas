/**
 * Escalas Clínicas — Manual de Escalas + Fuente Única de Ayuda Contextual (?) (v1.1.0)
 * - Pestaña "Escalas": fichas técnicas por trastorno (estructura, puntos de corte,
 *   puntos fuertes, limitaciones/sesgos, omisiones y referencias APA 7.ª ed.).
 * - Botones "?" en Resultados y gráficos: muestran el recuadro exacto desde aquí.
 */
window.ManualUI = (function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  const ENTRIES = [
    {
      key: 'gad7', grupo: 'Ansiedad', titulo: 'GAD-7 — Escala de Trastorno de Ansiedad Generalizada',
      modalidad: 'Autorreporte (7 ítems · últimos 14 días)', autor: 'Spitzer, Kroenke, Williams & Löwe (2006)',
      estructura: '7 ítems en escala Likert de 0 (Nunca) a 3 (Casi todos los días). Rango total: 0 a 21.',
      cortes: '0–4: Mínima · 5–9: Leve · 10–14: Moderada (punto de corte ≥10 para tamizaje clínico) · 15–21: Severa.',
      fortalezas: 'Breve, alta sensibilidad (89%) y especificidad (82%) para TAG con punto de corte ≥10; útil además como tamizaje de pánico, ansiedad social y TEPT, y muy sensible al cambio longitudinal.',
      limitaciones: 'No diferencia entre ansiedad primaria y ansiedad secundaria a TDAH, abstinencia o cuadros bipolares mixtos; requiere entrevista clínica para diagnóstico.',
      omisiones: 'Si falta 1 ítem (≤20%), se muestra el puntaje prorrateado orientativo sin imputar 0; con ≥2 ítems sin dato interpretar con cautela.',
      referencia: 'Spitzer, R. L., Kroenke, K., Williams, J. B. W., & Löwe, B. (2006). A brief measure for assessing generalized anxiety disorder: The GAD-7. Archives of Internal Medicine, 166(10), 1092–1097.'
    },
    {
      key: 'phq9', grupo: 'Depresión', titulo: 'PHQ-9 — Cuestionario de Salud del Paciente',
      modalidad: 'Autorreporte (9 ítems + impacto · últimos 14 días)', autor: 'Kroenke, Spitzer & Williams (2001)',
      estructura: '9 ítems alineados con los criterios DSM-5 de episodio depresivo mayor (0 a 3; rango 0–27) + 1 ítem de dificultad funcional.',
      cortes: '0–4: Mínima · 5–9: Leve · 10–14: Moderada (≥10 punto de corte clínico) · 15–19: Moderadamente grave · 20–27: Grave. Ítem 9 ≥1 activa Alerta de Seguridad prioritaria.',
      fortalezas: 'Mapeo directo a criterios DSM, excelente sensibilidad al cambio terapéutico (respuesta = reducción ≥50%; remisión <5) y monitoreo sistemático del ítem 9.',
      limitaciones: 'Superposición de ítems somáticos (sueño, fatiga, concentración) con TDAH e insomnio; el ítem 9 combina ideación pasiva de muerte con autolesión y exige siempre exploración clínica directa (p. ej., C-SSRS).',
      omisiones: 'Si falta 1 ítem (≤20%), se informa el puntaje prorrateado orientativo; si el ítem faltante es el 9, verificar ideación explícitamente en consulta.',
      referencia: 'Kroenke, K., Spitzer, R. L., & Williams, J. B. W. (2001). The PHQ-9: Validity of a brief depression severity measure. Journal of General Internal Medicine, 16(9), 606–613.'
    },
    {
      key: 'isi', grupo: 'Sueño', titulo: 'ISI — Índice de Gravedad del Insomnio',
      modalidad: 'Autorreporte (7 ítems · últimos 14 días)', autor: 'Bastien, Vallières & Morin (2001)',
      estructura: '7 ítems en escala 0 a 4 que evalúan inicio, mantenimiento, despertar precoz, satisfacción, interferencia, visibilidad e inquietud. Rango: 0 a 28.',
      cortes: '0–7: Sin insomnio clínicamente significativo · 8–14: Insomnio subumbral · 15–21: Insomnio clínico moderado · 22–28: Insomnio clínico grave.',
      fortalezas: 'Estándar internacional breve para cuantificar severidad del insomnio e impacto diurno; altamente sensible a TCC-I y ajustes farmacológicos (una caída ≥8 puntos indica mejoría clínicamente significativa).',
      limitaciones: 'No discrimina causas primarias del trastorno del sueño (apnea obstructiva, síndrome de fase retrasada frecuente en TDAH, piernas inquietas o efecto de estimulantes).',
      omisiones: 'Si falta 1 ítem, se informa puntaje prorrateado orientativo; con ≥2 omisiones interpretar con cautela.',
      referencia: 'Bastien, C. H., Vallières, A., & Morin, C. M. (2001). Validation of the Insomnia Severity Index as an outcome measure for insomnia research. Sleep Medicine, 2(4), 297–307.'
    },
    {
      key: 'baars_infancia', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BAARS-IV Infancia — Síntomas Retrospectivos (5 a 12 años)',
      modalidad: 'Autorreporte y Allegado (18 ítems + ámbitos)', autor: 'Russell A. Barkley (2011)',
      estructura: '18 ítems DSM (1–9 Inatención; 10–18 Hiperactividad-Impulsividad) en escala 1 a 4 + ámbitos afectados (Escuela, Hogar, Relaciones sociales).',
      cortes: 'Conteo de síntomas = ítems puntuados en 3 (A menudo) o 4 (Muy a menudo). Criterio B DSM-5-TR / DIVA-5: ≥3 síntomas antes de los 12 años; umbral sindrómico infantil clásico: ≥6/9 por dominio. Baremos normativos estratificados por edad (18–39, 40–59, 60–89) se sumarán en próxima versión.',
      fortalezas: 'Evalúa específicamente el criterio de inicio en el neurodesarrollo y permite contrastar autorreporte con informantes familiares.',
      limitaciones: 'Susceptible a sesgo de recuerdo retrospectivo (tanto subregistro por olvido o compensación parental como sobreestimación por recuerdo selectivo); no reemplaza la entrevista clínica.',
      omisiones: 'Nunca se imputa "1" ante omisiones: se reportan los ítems respondidos, la media real y un prorrateo orientativo solo si falta ≤20%.',
      referencia: 'Barkley, R. A. (2011). Barkley Adult ADHD Rating Scale-IV (BAARS-IV). Guilford Press.'
    },
    {
      key: 'baars_actual', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BAARS-IV Actual + SCT — Últimos 6 meses',
      modalidad: 'Autorreporte y Allegado (27 ítems + edad de inicio + ámbitos)', autor: 'Russell A. Barkley (2011)',
      estructura: 'Ítems 1–9 Inatención, 10–14 Hiperactividad, 15–18 Impulsividad (10–18 H/I total) y 19–27 Sluggish Cognitive Tempo (SCT / CDS), en escala 1 a 4 + edad de inicio y ámbitos actuales.',
      cortes: 'Umbral adulto DSM-5-TR: ≥5/9 síntomas (ítems en 3 o 4) en Inatención y/o Hiperactividad-Impulsividad. En SCT (ítems 19–27), ≥5 síntomas o puntaje elevado sugiere explorar CDS con ACI.',
      fortalezas: 'Alineación directa con DSM-5-TR en adultos, versión paralela para allegados y módulo integrado de SCT/CDS para diagnóstico diferencial.',
      limitaciones: 'Autorreporte sensible a estados anímicos, ansiedad o privación de sueño; requiere confirmar cronicidad, inicio infantil y deterioro en ≥2 ámbitos.',
      omisiones: 'Sin imputación de "1"; se señala la cantidad de ítems sin dato y se advierte si supera el 20% de alguna subescala.',
      referencia: 'Barkley, R. A. (2011). Barkley Adult ADHD Rating Scale-IV (BAARS-IV). Guilford Press.'
    },
    {
      key: 'bdefs_lf', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BDEFS-LF — Escala de Déficits en Funciones Ejecutivas (Versión Larga)',
      modalidad: 'Autorreporte y Allegado (89 ítems · últimos 6 meses)', autor: 'Russell A. Barkley (2011)',
      estructura: '89 ítems (escala 1 a 4, sin pregunta extra de ámbitos en el original) divididos en 5 dimensiones: Gestión del Tiempo (1–21), Organización y Resolución de Problemas (22–45), Autocontrol (46–64), Automotivación (65–76) y Autorregulación Emocional (77–89).',
      cortes: 'Referencia orientativa actual mientras se cargan los baremos oficiales por edad y tabla Combinado/Femenino/Masculino: media <2,0 esperable · 2,0–2,49 dificultad moderada · ≥2,50 disfunción ejecutiva elevada (en el manual original el corte clínico normativo es ≥Percentil 93).',
      fortalezas: 'Mayor validez ecológica que los tests neuropsicológicos de consultorio para predecir deterioro laboral, académico y cotidiano; incluye autorregulación emocional.',
      limitaciones: 'Extensión de 89 ítems (por eso la app la administra en 13 bloques cortos con autoguardado) y ausencia de especificidad diagnóstica aislada (también se eleva en depresión o sobrecarga crónica).',
      omisiones: 'Media y prorrateo calculados independientemente por cada una de las 5 dimensiones si falta ≤20%.',
      referencia: 'Barkley, R. A. (2011). Barkley Deficits in Executive Functioning Scale (BDEFS for Adults). Guilford Press.'
    },
    {
      key: 'bfis_lf', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BFIS-LF — Escala de Deterioro Funcional (15 áreas)',
      modalidad: 'Autorreporte y Allegado (15 dominios · últimos 6 meses)', autor: 'Russell A. Barkley (2011)',
      estructura: '15 dominios de la vida adulta puntuados de 0 (Sin dificultad) a 9 (Dificultad severa), más opción oficial "NO" (No corresponde).',
      cortes: 'Por dominio: 0–4 bajo/leve · 5–6 deterioro moderado/relevante · 7–9 deterioro severo. Criterio C/D DSM-5-TR: deterioro clínicamente significativo (≥5) en al menos 2 áreas. Los ítems "NO" se excluyen del denominador de la media.',
      fortalezas: 'Operacionaliza el impacto funcional real requerido por el DSM-5-TR y distingue qué áreas concretas priorizar en el plan terapéutico.',
      limitaciones: 'No identifica por sí sola qué trastorno produce el deterioro; un puntaje alto en pocas áreas puede diluirse en la media global, por lo que conviene leer siempre el gráfico de las 15 áreas.',
      omisiones: '"NO" se computa oficialmente fuera del promedio; las omisiones reales se reportan por separado.',
      referencia: 'Barkley, R. A. (2011). Barkley Functional Impairment Scale (BFIS for Adults). Guilford Press.'
    },
    {
      key: 'aci_cds', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'ACI — Inventario de Concentración del Adulto (CDS)',
      modalidad: 'Autorreporte (16 ítems · últimos 6 meses)', autor: 'Becker, Burns, Garner et al. (2018)',
      estructura: '16 ítems en escala 0 (Nunca) a 3 (Muy a menudo; rango 0–48). Subescala discriminante de 10 ítems nucleares de Cognitive Disengagement Syndrome (ítems 3, 4, 5, 7, 8, 9, 10, 12, 13 y 15; rango 0–30) que separan CDS de TDAH-Inatento y depresión.',
      cortes: 'Núcleo de 10 ítems: <15/30 (media <1,5) bajo · 15–19/30 (media 1,5–1,99) moderado/limítrofe · ≥20/30 (media ≥2,0) elevado.',
      fortalezas: 'Mejor validez discriminante que el módulo SCT clásico para diferenciar ensoñación diurna, lentitud mental e hipoactividad cognitiva respecto de inatención TDAH y anhedonia depresiva.',
      limitaciones: 'Instrumento dimensional sin categoría diagnóstica formal en DSM-5-TR; requiere descartar hipotiroidismo, anemia, apnea del sueño o sedación farmacológica.',
      omisiones: 'Media real calculada sobre los ítems respondidos tanto en los 16 totales como en el núcleo de 10 ítems.',
      referencia: 'Becker, S. P., Burns, G. L., Garner, A. A., Jarrett, M. A., Luebbe, A. M., Epstein, J. N., & Willcutt, E. G. (2018). Sluggish cognitive tempo in adults: Psychometric validation of the Adult Concentration Inventory. Assessment, 25(6), 763–774.'
    },
    {
      key: 'diva5', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'DIVA-5 — Entrevista Diagnóstica del TDAH en Adultos',
      modalidad: 'Heteroadministrada en consulta (60–90 min)', autor: 'Kooij, Francken & Bron (2019 · 3.ª ed.)',
      estructura: 'Entrevista semiestructurada en 3 partes: Parte 1 (A1–A9 Inatención), Parte 2 (H/I 1–9 Hiperactividad-Impulsividad) con ejemplos tildables en Adultez e Infancia (5–12 años), Parte 3 (Criterio B inicio y Criterios C/D disfunción en 5 áreas) + Formulario de Puntuación DSM-5 (Criterio E y heteroanamnesis).',
      cortes: 'Infancia (Criterio A/B): varios síntomas (≥3 en DIVA-5) antes de los 12 años. Adultez (≥17 años): ≥5/9 en Inatención y/o ≥5/9 en Hiperactividad-Impulsividad durante ≥6 meses + disfunción en ≥2 áreas + Criterio E (no mejor explicado por otro trastorno).',
      fortalezas: 'Estándar clínico de referencia para diagnóstico formal de TDAH en adultos; ancla cada criterio en ejemplos conductuales concretos e integra información colateral.',
      limitaciones: 'No evalúa trastornos comórbidos de forma sistemática (el TDAH adulto coexiste con comorbilidad en ~75% de los casos), por lo que debe complementarse con tamizaje afectivo, ansioso, bipolar y del sueño.',
      omisiones: 'Cada criterio se define clínicamente como Sí o No integrando relato del paciente, allegados e informes escolares.',
      referencia: 'Kooij, J. J. S., Francken, M. H., & Bron, T. I. (2019). Entrevista Diagnóstica del TDAH en adultos (3.ª ed.; DIVA-5). DIVA Foundation.'
    },
    {
      key: 'mdq', grupo: 'Trastorno bipolar', titulo: 'MDQ — Cuestionario de Trastornos del Estado de Ánimo',
      modalidad: 'Autorreporte (13 ítems Sí/No + preguntas P2–P5)', autor: 'Hirschfeld et al. (2000)',
      estructura: '13 síntomas de activación maníaca/hipomaníaca a lo largo de la vida + P2 (concurrencia temporal), P3 (impacto funcional), P4 (antecedentes familiares) y P5 (diagnóstico previo). Incluye subíndices de Activación Positiva (ítems 1, 3, 4, 8, 9) y Activación Negativa/Irritable (2, 6, 7, 12, 13).',
      cortes: 'Positivo completo: ≥7 "Sí" en P1 + P2 = "Sí" + P3 = "Problema moderado" o "Problema serio". Parcial (≥7 "Sí" + P2 = "Sí" con P3 menor): merece explorar hipomanía / TB-II.',
      fortalezas: 'Tamizaje rápido esencial antes de indicar antidepresivos o estimulantes en pacientes con sospecha de TDAH o depresión.',
      limitaciones: 'Baja sensibilidad en TB-II si se exige P3 moderado/serio, y elevada tasa de falsos positivos en TLP, TEPT y TDAH (en especial cuando predomina Activación Negativa sin euforia/disminución de necesidad de sueño). Nunca hace diagnóstico por sí solo.',
      omisiones: 'El conteo refleja únicamente los ítems respondidos con "Sí"; se informa si quedaron preguntas sin marcar.',
      referencia: 'Hirschfeld, R. M. A., Williams, J. B. W., Spitzer, R. L., Calabrese, J. R., Flynn, L., Keck, P. E., Jr., Lewis, L., McElroy, S. L., Post, R. M., Rapport, D. J., Russell, J. M., Sachs, G. S., & Zajecka, J. (2000). Development and validation of a screening instrument for bipolar spectrum disorder: The Mood Disorder Questionnaire. American Journal of Psychiatry, 157(11), 1873–1875.'
    }
  ];

  // Ayudas resumidas adicionales para gráficos compuestos
  const EXTRA_HELP = {
    perfil_cognitivo: {
      titulo: 'Perfil Cognitivo — TDAH (BAARS) vs. Desconexión Cognitiva (SCT / ACI)',
      cortes: 'Comparación normalizada (0 a 100% de intensidad de escala). Línea punteada en 50% como referencia orientativa de intensidad moderada-alta.',
      fortalezas: 'Permite visualizar de un vistazo si el cuadro atencional se explica predominantemente por síntomas clásicos de TDAH (inatención ejecutiva / H-I) o por un perfil de Cognitive Disengagement Syndrome (ensoñación, enlentecimiento mental, hipoactividad).',
      limitaciones: 'La normalización porcentual facilita la comparación visual entre escalas con distinto puntaje máximo, pero las decisiones clínicas deben apoyarse en los cortes propios de BAARS-IV y del núcleo de 10 ítems del ACI.'
    },
    comorbilidades: {
      titulo: 'Tamizaje de Comorbilidades (GAD-7 · ISI · PHQ-9)',
      cortes: 'Normalizado a porcentaje de severidad (0–100%) para comparar escalas en un mismo eje. Cortes de referencia: GAD-7 ≥10 (48%), ISI ≥15 (54%), PHQ-9 ≥10 (37%). En la etiqueta superior de cada columna se muestra el puntaje bruto exacto.',
      fortalezas: 'Resume en una vista la carga ansiosa, insomnio y sintomatología depresiva concomitante para orientar prioridad terapéutica y diagnóstico diferencial.',
      limitaciones: 'El MDQ se reporta aparte por su regla compuesta (≥7 Sí + concurrencia + deterioro).'
    },
    contraste_allegado: {
      titulo: 'Contraste Paciente vs. Allegado',
      cortes: 'Se marca discrepancia destacada cuando la diferencia entre autorreporte e informante supera el 18% del rango máximo de la subescala.',
      fortalezas: 'En TDAH adulto es frecuente tanto la subestimación por baja conciencia de déficit como la discrepancia contextual (hogar vs. trabajo). Identificar diferencias orienta la entrevista clínica.',
      limitaciones: 'Según la guía de la DIVA-5, cuando existe discrepancia el juicio clínico debe ponderar el contexto y grado de convivencia del informante.'
    }
  };

  function showHelpModal(key) {
    const entry = ENTRIES.find(e => e.key === key) || EXTRA_HELP[key];
    if (!entry) return;
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:560px;">
        <div class="card-header" style="margin-bottom:8px;">
          <div>
            <h3 class="card-title">${esc(entry.titulo)}</h3>
            ${entry.modalidad ? `<p class="small muted" style="margin:2px 0 0;">${esc(entry.modalidad)}${entry.autor ? ' · ' + esc(entry.autor) : ''}</p>` : ''}
          </div>
          <button type="button" class="btn btn-sm btn-ghost" id="help-x" aria-label="Cerrar">✕</button>
        </div>
        <div class="manual-body" style="padding:8px 0 0;border-top:1px solid var(--border);">
          <div><div class="manual-section-title">Puntos de corte e interpretación</div><div>${esc(entry.cortes)}</div></div>
          ${entry.estructura ? `<div><div class="manual-section-title">Estructura</div><div>${esc(entry.estructura)}</div></div>` : ''}
          ${entry.fortalezas ? `<div><div class="manual-section-title">Puntos fuertes y utilidad clínica</div><div>${esc(entry.fortalezas)}</div></div>` : ''}
          ${entry.limitaciones ? `<div><div class="manual-section-title">Limitaciones y sesgos a considerar</div><div>${esc(entry.limitaciones)}</div></div>` : ''}
          ${entry.omisiones ? `<div><div class="manual-section-title">Manejo de omisiones</div><div>${esc(entry.omisiones)}</div></div>` : ''}
          ${entry.referencia ? `<div class="small muted" style="margin-top:4px;border-top:1px dashed var(--border);padding-top:6px;"><strong>Referencia (APA 7.ª ed.):</strong> ${esc(entry.referencia)}</div>` : ''}
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-primary" id="help-close">Entendido</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    modal.querySelector('#help-x').addEventListener('click', () => modal.remove());
    modal.querySelector('#help-close').addEventListener('click', () => modal.remove());
  }

  function renderPage() {
    const groups = ['Ansiedad', 'Depresión', 'Sueño', 'TDAH y Desconexión Cognitiva', 'Trastorno bipolar'];
    return `
      <main class="container-wide">
        <div class="card">
          <div class="card-header" style="margin-bottom:6px;">
            <div>
              <h2 class="card-title">Manual de Escalas Clínicas</h2>
              <p class="card-desc">Referencia técnica integrada: estructura, puntos de corte, puntos fuertes, sesgos frecuentes y bibliografía. Los botones <strong>?</strong> de <em>Resultados y gráficos</em> leen directamente estas fichas.</p>
            </div>
            <input type="search" id="manual-search" class="input" placeholder="Buscar escala, corte o tema..." style="max-width:260px;">
          </div>
        </div>
        <div id="manual-groups-wrap">
          ${groups.map(g => {
            const list = ENTRIES.filter(e => e.grupo === g);
            return `
              <section class="card manual-group-section" data-group="${esc(g)}">
                <h3 class="card-title" style="margin-bottom:12px;color:var(--primary);">${esc(g)}</h3>
                <div class="manual-grid">
                  ${list.map(e => `
                    <details class="manual-card" data-search="${esc((e.titulo + ' ' + e.cortes + ' ' + e.fortalezas + ' ' + e.limitaciones + ' ' + e.grupo).toLowerCase())}">
                      <summary>
                        <div>
                          <div>${esc(e.titulo)}</div>
                          <div class="small muted" style="font-weight:400;margin-top:2px;">${esc(e.modalidad)} · ${esc(e.autor)}</div>
                        </div>
                        <span class="badge badge-primary">Ver ficha</span>
                      </summary>
                      <div class="manual-body">
                        <div><div class="manual-section-title">Estructura</div><div>${esc(e.estructura)}</div></div>
                        <div><div class="manual-section-title">Puntos de corte</div><div>${esc(e.cortes)}</div></div>
                        <div><div class="manual-section-title">Puntos fuertes y utilidad clínica</div><div>${esc(e.fortalezas)}</div></div>
                        <div><div class="manual-section-title">Limitaciones y sesgos frecuentes</div><div>${esc(e.limitaciones)}</div></div>
                        <div><div class="manual-section-title">Manejo de omisiones en la app</div><div>${esc(e.omisiones)}</div></div>
                        <div class="small muted" style="border-top:1px dashed var(--border);padding-top:8px;"><strong>Referencia (APA 7.ª ed.):</strong> ${esc(e.referencia)}</div>
                      </div>
                    </details>
                  `).join('')}
                </div>
              </section>
            `;
          }).join('')}
        </div>
      </main>
    `;
  }

  function bindEvents() {
    const inp = document.getElementById('manual-search');
    if (!inp) return;
    inp.addEventListener('input', () => {
      const q = inp.value.trim().toLowerCase();
      document.querySelectorAll('.manual-card').forEach(card => {
        const match = !q || card.getAttribute('data-search').indexOf(q) !== -1;
        card.style.display = match ? '' : 'none';
        if (q && match) card.open = true;
      });
      document.querySelectorAll('.manual-group-section').forEach(sec => {
        const visible = Array.from(sec.querySelectorAll('.manual-card')).some(c => c.style.display !== 'none');
        sec.style.display = visible ? '' : 'none';
      });
    });
  }

  return { ENTRIES, showHelpModal, renderPage, bindEvents };
})();
