/**
 * Escalas Clínicas — Manual de Escalas (40 instrumentos) y Ventanas de Ayuda (?) (v1.9.2)
 * - Puntos de corte presentados con cada rango en una línea independiente.
 * - Licencia mostrada únicamente como texto simple al desplegar la ficha (sin etiquetas de color ni filtro).
 * - Apertura exclusiva tipo acordeón: abrir una escala cierra automáticamente las demás.
 * - Estructura visual vertical (una dimensión/subescala por línea).
 * - Orden clínico jerárquico (entrevistas en consulta primero).
 * - Ventanas de ayuda (?) con botón "Cerrar".
 */
window.ManualUI = (function () {
  'use strict';
  const esc = s => window.AppRegistry.esc(s);

  function renderCutoffLines(cortes) {
    const arr = Array.isArray(cortes) ? cortes : String(cortes || '').split(/\s*·\s*/).filter(Boolean);
    return `<div class="cutoff-lines">${arr.map(line => `<div class="cutoff-line">${esc(line)}</div>`).join('')}</div>`;
  }

  function renderEstructura(est) {
    if (!est) return '';
    if (typeof est === 'object' && est.items) {
      return `<div>${est.intro ? `<div style="margin-bottom:4px;">${esc(est.intro)}</div>` : ''}<ul class="estructura-list">${est.items.map(it => `<li>${esc(it)}</li>`).join('')}</ul></div>`;
    }
    return `<div>${esc(est)}</div>`;
  }

  const ENTRIES = [
    // TDAH y CDS
    {
      key: 'asrs_v11', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'ASRS v1.1 — Escala de Autorreporte de TDAH (OMS)',
      modalidad: 'Autorreporte (18 ítems: Parte A 6 + Parte B 12 · últimos 6 meses)', autor: 'Kessler et al. / OMS (2005)',
      licencia: 'Uso libre — acceso clínico y académico gratuito con atribución a la Organización Mundial de la Salud (OMS).',
      estructura: { intro: '18 ítems en escala 0–4:', items: ['Parte A (ítems 1–6): criterios OMS con umbrales diferenciados (ítems 1–3 ≥2; ítems 4–6 ≥3)', 'Parte B (ítems 7–18): síntomas complementarios de apoyo clínico'] },
      cortes: ['Parte A <3 ítems sobre umbral OMS: Tamizaje negativo', 'Parte A = 3 (o total ≥36): Subsindrómico / valorar clínica', 'Parte A ≥4/6 ítems sobre umbral OMS: Tamizaje positivo para TDAH en adultos'],
      fortalezas: 'Breve, libre, validada internacionalmente y excelente puerta de entrada para tamizaje inicial.',
      limitaciones: 'No evalúa edad de inicio infantil ni descarta comorbilidades.',
      omisiones: 'Calcula el conteo sobre los ítems respondidos e informa omisiones.',
      referencia: 'Kessler, R. C., et al. (2005). Psychological Medicine, 35(2), 245–256.'
    },
    {
      key: 'baars_infancia', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BAARS-IV Infancia — Retrospectivo (5 a 12 años)',
      modalidad: 'Autorreporte y Allegado (18 ítems + ámbitos)', autor: 'Russell A. Barkley (2011)',
      licencia: 'Con licencia editorial paga (The Guilford Press, copyright Barkley 2011). No redistribuir a terceros sin licencia.',
      estructura: { intro: '18 ítems DSM (escala 1–4) + ámbitos:', items: ['Ítems 1–9: Inatención', 'Ítems 10–18: Hiperactividad-Impulsividad', 'Ámbitos afectados en la infancia (Escuela, Hogar, Relaciones sociales)'] },
      cortes: ['Conteo de síntomas: ítems puntuados en 3 (A menudo) o 4 (Muy a menudo)', '<3 síntomas: Negativo', '≥3 síntomas antes de los 12 años: Criterio B positivo (inicio en el neurodesarrollo)', '≥6/9 síntomas: Positivo — Umbral infantil completo'],
      fortalezas: 'Evalúa inicio infantil y permite contraste directo con padres u otros allegados.',
      limitaciones: 'Sesgo de recuerdo retrospectivo; confirmar siempre en entrevista clínica.',
      omisiones: 'Nunca imputa 1; calcula media real y prorrateo si falta ≤20%.',
      referencia: 'Barkley, R. A. (2011). Barkley Adult ADHD Rating Scale-IV (BAARS-IV). Guilford Press.'
    },
    {
      key: 'baars_actual', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BAARS-IV Actual + SCT (últimos 6 meses)',
      modalidad: 'Autorreporte y Allegado (27 ítems + inicio + ámbitos)', autor: 'Russell A. Barkley (2011)',
      licencia: 'Con licencia editorial paga (The Guilford Press, copyright Barkley 2011).',
      estructura: { intro: '27 ítems (escala 1–4) + inicio y ámbitos:', items: ['Ítems 1–9: Inatención', 'Ítems 10–14: Hiperactividad', 'Ítems 15–18: Impulsividad (10–18 H/I total)', 'Ítems 19–27: SCT / Desconexión Cognitiva (CDS)', 'Edad de inicio y ámbitos afectados'] },
      cortes: ['Conteo de síntomas: ítems puntuados en 3 o 4', '<3 síntomas: Negativo', '3–4 síntomas (o SCT ≥5 aislado): Subsindrómico / Evaluar CDS', '≥5/9 síntomas en Inatención y/o Hiperactividad-Impulsividad: Positivo según umbral adulto DSM-5-TR'],
      fortalezas: 'Alineación DSM-5-TR, contraste multi-allegado y evaluación de SCT/CDS.',
      limitaciones: 'Sensible a depresión, ansiedad o insomnio; confirmar cronicidad e inicio <12 años.',
      omisiones: 'Sin imputación de 1; alerta si falta >20%.',
      referencia: 'Barkley, R. A. (2011). Barkley Adult ADHD Rating Scale-IV (BAARS-IV). Guilford Press.'
    },
    {
      key: 'bdefs_lf', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BDEFS-LF — Funciones Ejecutivas en la Vida Cotidiana',
      modalidad: 'Autorreporte y Allegado (89 ítems · últimos 6 meses)', autor: 'Russell A. Barkley (2011)',
      licencia: 'Con licencia editorial paga (The Guilford Press, copyright Barkley 2011).',
      estructura: { intro: '89 ítems (escala 1–4) en 5 dimensiones:', items: ['Gestión del Tiempo (ítems 1–21)', 'Organización y Resolución de Problemas (ítems 22–45)', 'Autocontrol (ítems 46–64)', 'Automotivación (ítems 65–76)', 'Autorregulación Emocional (ítems 77–89)'] },
      cortes: ['Media <2,0: Sin déficit ejecutivo significativo', 'Media 2,0–2,49: Déficit ejecutivo moderado (referencia orientativa)', 'Media ≥2,50: Déficit ejecutivo marcado (corte normativo oficial del manual: ≥Percentil 93)'],
      fortalezas: 'Mayor validez ecológica que las pruebas neuropsicológicas de consultorio para predecir impacto cotidiano.',
      limitaciones: 'Extensión de 89 ítems; también puede elevarse en depresión o sobrecarga crónica.',
      omisiones: 'Media y prorrateo independientes por cada dimensión si falta ≤20%.',
      referencia: 'Barkley, R. A. (2011). BDEFS for Adults. Guilford Press.'
    },
    {
      key: 'bfis_lf', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BFIS-LF — Deterioro Funcional (15 áreas)',
      modalidad: 'Autorreporte y Allegado (15 dominios · 0–9 / NO)', autor: 'Russell A. Barkley (2011)',
      licencia: 'Con licencia editorial paga (The Guilford Press, copyright Barkley 2011).',
      estructura: '15 dominios de la vida adulta puntuados de 0 a 9, más opción oficial "NO" (No corresponde).',
      cortes: ['Por área: 0–4 sin deterioro significativo', 'Por área: 5–6 deterioro funcional moderado', 'Por área: 7–9 deterioro funcional grave', 'Global DSM-5-TR: ≥5 en ≥2 áreas = deterioro funcional clínicamente significativo'],
      fortalezas: 'Operacionaliza el impacto funcional real por área y orienta objetivos terapéuticos.',
      limitaciones: 'No discrimina etiología por sí sola; interpretar integrada al cuadro clínico.',
      omisiones: '"NO" se excluye oficialmente del denominador.',
      referencia: 'Barkley, R. A. (2011). BFIS for Adults. Guilford Press.'
    },
    {
      key: 'aci_cds', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'ACI — Inventario de Concentración del Adulto (CDS)',
      modalidad: 'Autorreporte (16 ítems · últimos 6 meses)', autor: 'Becker, Burns, Garner et al. (2018)',
      licencia: 'Requiere permiso para redistribución en software (uso clínico e investigación habitualmente libre; confirmar con autor S. Becker).',
      estructura: { intro: '16 ítems (escala 0–3; total 48):', items: ['Total general: 16 ítems (rango 0–48)', 'Núcleo discriminante CDS: 10 ítems (3, 4, 5, 7, 8, 9, 10, 12, 13 y 15; rango 0–30)'] },
      cortes: ['Núcleo 10 ítems <15/30: Sin síntomas significativos de CDS', 'Núcleo 10 ítems 15–19/30: CDS moderado', 'Núcleo 10 ítems ≥20/30: CDS marcado'],
      fortalezas: 'Separa Cognitive Disengagement Syndrome respecto de inatención TDAH y depresión.',
      limitaciones: 'Descartar hipotiroidismo, anemia, apnea del sueño o sedación farmacológica.',
      omisiones: 'Media real calculada sobre ítems respondidos.',
      referencia: 'Becker, S. P., et al. (2018). Assessment, 25(6), 763–774.'
    },
    {
      key: 'wurs25', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'WURS-25 — Escala Retrospectiva de Wender Utah',
      modalidad: 'Autorreporte (25 ítems · infancia / primaria)', autor: 'Ward, Wender & Reimherr (1993)',
      licencia: 'Uso libre en clínica e investigación académica (verificar si se comercializa).',
      estructura: '25 ítems retrospectivos sobre atención, conducta, escolaridad y labilidad emocional en la infancia (escala 0–4; rango 0–100).',
      cortes: ['<36: Negativo', '36–45: Positivo — Alta sensibilidad (96%)', '≥46: Positivo — Alta especificidad (96% frente a depresión unipolar)'],
      fortalezas: 'Útil cuando el recuerdo de síntomas DSM es difuso o hubo importante desregulación afectiva infantil.',
      limitaciones: 'Puede elevarse en trastornos afectivos, TLP o trauma infantil.',
      omisiones: 'Prorrateo orientativo si falta ≤20%.',
      referencia: 'Ward, M. F., Wender, P. H., & Reimherr, F. W. (1993). American Journal of Psychiatry, 150(6), 885–890.'
    },
    {
      key: 'diva5', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'DIVA-5 — Entrevista Diagnóstica del TDAH en Adultos',
      modalidad: 'Heteroadministrada en consulta (60–90 min)', autor: 'Kooij, Francken & Bron (2019 · 3.ª ed.)',
      licencia: 'Con licencia paga de DIVA Foundation (licencia individual por clínico y aparte para plataformas digitales).',
      estructura: { intro: 'Entrevista semiestructurada en 4 bloques:', items: ['Parte 1: Criterios de Inatención (A1–A9, adultez e infancia)', 'Parte 2: Criterios de Hiperactividad-Impulsividad (H/I 1–9)', 'Parte 3: Edad de inicio y disfunción en 5 áreas', 'Formulario resumen diagnóstico DSM-5'] },
      cortes: ['Infancia (<12 años): ≥3 síntomas en Inatención o H/I (Criterio B)', 'Adultez (últimos 6 meses): ≥5/9 en Inatención y/o Hiperactividad-Impulsividad', 'Disfunción en ≥2 áreas + Criterio E (descarte diferencial)'],
      fortalezas: 'Estándar semiestructurado de referencia para diagnóstico formal de TDAH en adultos.',
      limitaciones: 'No evalúa sistemáticamente comorbilidades; complementar con tamizaje de ánimo, ansiedad y TEA.',
      omisiones: 'Juicio clínico integrando paciente, allegados e informes escolares.',
      referencia: 'Kooij, J. J. S., Francken, M. H., & Bron, T. I. (2019). DIVA-5 (3.ª ed.). DIVA Foundation.'
    },

    // Espectro autista (TEA / CEA) — NUEVO v1.3
    {
      key: 'raads14', grupo: 'Espectro autista (TEA / CEA)', titulo: 'RAADS-14 Screen — Tamizaje de Autismo en Adultos',
      modalidad: 'Autorreporte (14 ítems · vital y actual)', autor: 'Eriksson, Andersen & Bejerot (2013)',
      licencia: 'Uso libre — publicación en acceso abierto (Molecular Autism, CC-BY) con atribución a los autores.',
      estructura: { intro: '14 ítems (escala temporal 0–3; rango 0–42; ítem 6 invertido) en 3 subescalas:', items: ['Mentalización (7 ítems)', 'Ansiedad social (4 ítems)', 'Reactividad sensorial (3 ítems)'] },
      cortes: ['0–9: Negativo', '10–13: Subsindrómico', '≥14/42: Tamizaje positivo para TEA (sensibilidad 97%, especificidad 64–95%)'],
      fortalezas: 'Muy breve, excelente capacidad para descartar TEA cuando es negativo y buena discriminación frente a TDAH y psicosis.',
      limitaciones: 'Puede arrojar falsos positivos en fobia social grave o TLP; requiere entrevista clínica.',
      omisiones: 'Suma los ítems respondidos e informa la cantidad de omisiones.',
      referencia: 'Eriksson, J. M., Andersen, L. M., & Bejerot, S. (2013). RAADS-14 Screen: Validity of a screening tool for autism spectrum disorder in an adult psychiatric population. Molecular Autism, 4(1), 49.'
    },
    {
      key: 'aq50', grupo: 'Espectro autista (TEA / CEA)', titulo: 'AQ-50 — Cociente del Espectro Autista',
      modalidad: 'Autorreporte (50 ítems · 5 dominios)', autor: 'Baron-Cohen, Wheelwright, Skinner, Martin & Clubley (2001)',
      licencia: 'Uso libre para práctica clínica e investigación no comercial (Autism Research Centre, Universidad de Cambridge).',
      estructura: { intro: '50 afirmaciones dicotómicas (0/1) en 5 subescalas de 10 ítems:', items: ['Habilidades sociales', 'Cambio atencional', 'Atención al detalle', 'Comunicación', 'Imaginación'] },
      cortes: ['<20: Negativo', '20–25: Rasgos subsindrómicos', '≥26/50: Tamizaje clínico positivo (Woodbury-Smith et al., 2005)', '≥32/50: Umbral clásico elevado (Baron-Cohen et al., 2001)'],
      fortalezas: 'Estándar internacional de autorreporte de rasgos autistas con perfil detallado en 5 dominios.',
      limitaciones: 'Menor sensibilidad en personas con alto camuflaje social (complementar con CAT-Q y RAADS-R).',
      omisiones: 'Puntúa los ítems respondidos e informa omisiones.',
      referencia: 'Baron-Cohen, S., Wheelwright, S., Skinner, R., Martin, J., & Clubley, E. (2001). The Autism-Spectrum Quotient (AQ). Journal of Autism and Developmental Disorders, 31(1), 5–17.'
    },
    {
      key: 'raads_r', grupo: 'Espectro autista (TEA / CEA)', titulo: 'RAADS-R — Escala Diagnóstica de Autismo de Ritvo Revisada',
      modalidad: 'Autorreporte guiado (80 ítems · 4 dominios)', autor: 'Ritvo, Ritvo, Guthrie et al. (2011)',
      licencia: 'Uso libre para práctica clínica e investigación académica con atribución a los autores.',
      estructura: { intro: '80 ítems (escala temporal 0–3; 17 invertidos; rango 0–240) en 4 dominios:', items: ['Relación social (corte ≥31)', 'Intereses circunscriptos (corte ≥15)', 'Lenguaje (corte ≥4)', 'Sensorio-motor (corte ≥16)'] },
      cortes: ['<50: Negativo', '50–64: Subsindrómico', '65–129: Positivo — Umbral clínico estándar (≥65)', '≥130: Positivo — Alta especificidad diagnóstica'],
      fortalezas: 'Diseñada específicamente para adultos con inteligencia normativa que escaparon al diagnóstico infantil; integra perspectiva evolutiva y actual.',
      limitaciones: 'Extensa (80 ítems); originalmente validada en presencia del clínico para aclarar interpretaciones literales.',
      omisiones: 'Suma ítems respondidos y detalla el puntaje por dominio.',
      referencia: 'Ritvo, R. A., et al. (2011). The Ritvo Autism Asperger Diagnostic Scale-Revised (RAADS-R): A scale to assist the diagnosis of autism spectrum disorder in adults. Journal of Autism and Developmental Disorders, 41(8), 1076–1089.'
    },
    {
      key: 'cat_q', grupo: 'Espectro autista (TEA / CEA)', titulo: 'CAT-Q — Cuestionario de Rasgos de Camuflaje Autista',
      modalidad: 'Autorreporte (25 ítems · escala 1–7)', autor: 'Hull, Mandy, Lai, Baron-Cohen et al. (2019)',
      licencia: 'Uso libre para práctica clínica e investigación académica (UCL / Hull et al., 2019).',
      estructura: { intro: '25 ítems Likert (1–7; 5 invertidos; rango 25–175) en 3 subescalas:', items: ['Compensación (9 ítems)', 'Enmascaramiento (8 ítems)', 'Asimilación (8 ítems)'] },
      cortes: ['<100: Sin camuflaje elevado', '100–124: Camuflaje autista elevado (rango típico de adultos en el espectro)', '≥125: Camuflaje autista muy elevado (alto costo cognitivo/fatiga social)'],
      fortalezas: 'Clave en mujeres, diversidades y adultos diagnosticados tardíamente que obtienen puntajes atenuados en escalas clásicas por compensación aprendida.',
      limitaciones: 'No es diagnóstica de TEA por sí sola (personas con ansiedad social o TDAH también pueden puntuar elevado en enmascaramiento).',
      omisiones: 'Calcula total y subescalas sobre los ítems respondidos.',
      referencia: 'Hull, L., Mandy, W., Lai, M. C., Baron-Cohen, S., Allison, C., Smith, P., & Petrides, K. V. (2019). Development and validation of the Camouflaging Autistic Traits Questionnaire (CAT-Q). Journal of Autism and Developmental Disorders, 49(3), 819–833.'
    },

    // Trastorno bipolar
    {
      key: 'mdq', grupo: 'Trastorno bipolar', titulo: 'MDQ — Cuestionario de Trastornos del Estado de Ánimo',
      modalidad: 'Autorreporte (13 ítems Sí/No + P2–P5)', autor: 'Hirschfeld et al. (2000)',
      licencia: 'Requiere permiso para redistribución en software comercial (copyright R. M. A. Hirschfeld).',
      estructura: { intro: '5 secciones complementarias:', items: ['P1: 13 síntomas vitales (Sí/No)', 'P2: Concurrencia temporal en el mismo período', 'P3: Impacto / gravedad del problema', 'P4: Antecedentes familiares', 'P5: Diagnóstico previo'] },
      cortes: ['Negativo: <7 Sí o sin concurrencia', 'Positivo parcial (evaluar TB-II): ≥7 Sí + P2 (Sí) con impacto menor', 'Positivo completo: ≥7 Sí + P2 (Sí) + P3 (Problema moderado o serio)'],
      fortalezas: 'Muy alta especificidad antes de iniciar antidepresivos o estimulantes.',
      limitaciones: 'Baja sensibilidad en TB-II; falsos positivos en TLP o TDAH con irritabilidad.',
      omisiones: 'Cuenta ítems con "Sí" y reporta omisiones.',
      referencia: 'Hirschfeld, R. M. A., et al. (2000). American Journal of Psychiatry, 157(11), 1873–1875.'
    },
    {
      key: 'hcl32', grupo: 'Trastorno bipolar', titulo: 'HCL-32 — Lista de Comprobación de Hipomanía',
      modalidad: 'Autorreporte (32 ítems Sí/No + duración/impacto)', autor: 'Angst et al. (2005)',
      licencia: 'Uso libre en práctica clínica e investigación académica.',
      estructura: { intro: '32 ítems (Sí/No) con 2 factores principales:', items: ['Factor 1 — Activo / Eufórico (18 ítems)', 'Factor 2 — Irritable / Toma de riesgos (8 ítems)', 'Preguntas de duración, impacto y reacción de terceros'] },
      cortes: ['<11: Negativo', '11–13: Subsindrómico', '≥14/32 Sí: Positivo para hipomanía pasada'],
      fortalezas: 'Alta sensibilidad para TB-II; diferencia activación productiva de irritabilidad.',
      limitaciones: 'Especificidad moderada; diferenciar siempre de TLP y TDAH.',
      omisiones: 'Suma ítems "Sí" e informa omisiones.',
      referencia: 'Angst, J., et al. (2005). Journal of Affective Disorders, 88(2), 217–233.'
    },
    {
      key: 'bsds', grupo: 'Trastorno bipolar', titulo: 'BSDS — Escala Diagnóstica del Espectro Bipolar',
      modalidad: 'Autorreporte narrativo (19 frases + ajuste global)', autor: 'Ghaemi et al. (2005) · Arg. Zaratiegui et al. (2011)',
      licencia: 'Uso libre en clínica e investigación académica con atribución a los autores.',
      estructura: '19 oraciones tildables (1 pt c/u) + ajuste global (0, 2, 4 o 6 pts; rango 0–25).',
      cortes: ['0–6: Muy poco probable', '7–12: Baja probabilidad', '13–19: Probabilidad moderada / Corte positivo (≥13)', '20–25: Alta probabilidad de espectro bipolar'],
      fortalezas: 'Validada en 11 centros de Argentina; captura el patrón bifásico completo.',
      limitaciones: 'Posibles falsos positivos en TLP/TDAH; revisar frase 6 si está tildada (ideación suicida).',
      omisiones: 'Requiere el ajuste global final para el puntaje sobre 25.',
      referencia: 'Zaratiegui, R. M., et al. (2011). Journal of Affective Disorders, 132(3), 445–449.'
    },
    {
      key: 'ymrs', grupo: 'Trastorno bipolar', titulo: 'YMRS — Escala de Manía de Young',
      modalidad: 'Heteroadministrada en consulta (11 ítems · 48 h)', autor: 'Young et al. (1978)',
      licencia: 'Uso libre en práctica clínica.',
      estructura: '11 ítems evaluados por el clínico (7 ítems 0–4 y 4 ítems 0–8; rango 0–60).',
      cortes: ['0–12: Remisión / Sin manía', '13–19: Síntomas subsindrómicos / hipomanía leve', '20–25: Manía leve', '26–37: Manía moderada', '≥38: Manía grave'],
      fortalezas: 'Estándar de cuantificación basal y monitoreo de viraje afectivo.',
      limitaciones: 'Diferenciar presión del habla maníaca de verborragia TDAH.',
      omisiones: 'Total calculado sobre ítems evaluados.',
      referencia: 'Young, R. C., et al. (1978). British Journal of Psychiatry, 133(5), 429–435.'
    },
    {
      key: 'bipolarity_index', grupo: 'Trastorno bipolar', titulo: 'Bipolarity Index (BI) — Índice de Bipolaridad de Sachs',
      modalidad: 'Heteroadministrada en consulta (5 dominios · 0–100)', autor: 'Sachs (2004) · Aiken et al. (2015)',
      licencia: 'Uso libre para práctica clínica e investigación con atribución.',
      estructura: { intro: '5 dominios ponderados (0–20 pts c/u; total 0–100):', items: ['Características del episodio', 'Edad de inicio', 'Curso evolutivo', 'Respuesta a tratamiento', 'Antecedentes familiares'] },
      cortes: ['<30: Baja probabilidad', '30–49: Probabilidad intermedia', '≥50/100: Alta probabilidad de trastorno del espectro bipolar'],
      fortalezas: 'Integra validadores diagnósticos longitudinales más allá de la foto transversal.',
      limitaciones: 'Depende de la calidad de la historia longitudinal.',
      omisiones: 'Completar los 5 dominios para lectura sobre 100.',
      referencia: 'Aiken, C. B., Weisler, R. H., & Sachs, G. S. (2015). Journal of Affective Disorders, 177, 59–64.'
    },

    // Depresión y riesgo
    {
      key: 'phq9', grupo: 'Depresión', titulo: 'PHQ-9 — Cuestionario de Salud del Paciente',
      modalidad: 'Autorreporte (9 ítems + impacto · últimos 14 días)', autor: 'Kroenke, Spitzer & Williams (2001)',
      licencia: 'Uso libre — dominio público (liberada sin restricción por Pfizer).',
      estructura: '9 ítems DSM-5 (0–3; rango 0–27) + 1 ítem de impacto funcional.',
      cortes: ['0–4: Mínima', '5–9: Leve', '10–14: Moderada (≥10 corte clínico)', '15–19: Moderadamente grave', '20–27: Grave', 'Ítem 9 ≥1: Alerta de riesgo suicida (evaluar con C-SSRS)'],
      fortalezas: 'Mapeo directo DSM, sensible al cambio y monitoreo del ítem 9.',
      limitaciones: 'Solapamiento somático con TDAH/insomnio.',
      omisiones: 'Prorrateo orientativo con 1 omisión; indagar siempre si falta el ítem 9.',
      referencia: 'Kroenke, K., Spitzer, R. L., & Williams, J. B. W. (2001). Journal of General Internal Medicine, 16(9), 606–613.'
    },
    {
      key: 'madrs', grupo: 'Depresión', titulo: 'MADRS — Escala de Depresión de Montgomery-Åsberg',
      modalidad: 'Heteroadministrada en consulta (10 ítems · última semana)', autor: 'Montgomery & Åsberg (1979)',
      licencia: 'Uso libre en práctica clínica.',
      estructura: '10 ítems puntuados por el clínico de 0 a 6 (rango 0–60).',
      cortes: ['0–6: Sin síntomas depresivos clínicos / Remisión', '7–19: Síntomas depresivos leves', '20–34: Síntomas depresivos moderados', '≥35: Síntomas depresivos graves', 'Ítem 10 ≥2: Alerta de riesgo suicida'],
      fortalezas: 'Alta sensibilidad al cambio farmacológico y menor sesgo somático.',
      limitaciones: 'No evalúa síntomas depresivos atípicos (hipersomnia, hiperfagia).',
      omisiones: 'Evaluar los 10 ítems durante la entrevista.',
      referencia: 'Montgomery, S. A., & Åsberg, M. (1979). British Journal of Psychiatry, 134(4), 382–389.'
    },
    {
      key: 'cssrs', grupo: 'Depresión', titulo: 'C-SSRS — Escala Columbia de Ideación Suicida (Screener)',
      modalidad: 'Heteroadministrada en consulta (6 preguntas)', autor: 'Posner et al. (2011)',
      licencia: 'Requiere registro / acuerdo para integración en software comercial (uso clínico gratuito vía Columbia Lighthouse Project).',
      estructura: { intro: '6 preguntas estructuradas en 2 componentes:', items: ['Preguntas 1–5: Ideación suicida en el último mes (si P2 = No, se saltean P3–P5)', 'Pregunta 6: Conducta suicida (vida / últimos 3 meses)'] },
      cortes: ['Todo No: Sin ideación ni conducta suicida', 'P1 o P2 Sí: Riesgo bajo (ideación pasiva o inespecífica)', 'P3 Sí o conducta previa (>3 m): Riesgo moderado', 'P4, P5 o conducta reciente (≤3 m): Riesgo alto'],
      fortalezas: 'Estandariza la estratificación del riesgo suicida tras alertas en PHQ-9, MADRS o MSI-BPD.',
      limitaciones: 'Complementa, no reemplaza el juicio clínico ni el plan de seguridad.',
      omisiones: 'Registrar todas las preguntas aplicables.',
      referencia: 'Posner, K., et al. (2011). American Journal of Psychiatry, 168(12), 1266–1277.'
    },

    // Ansiedad y Sueño
    {
      key: 'gad7', grupo: 'Ansiedad', titulo: 'GAD-7 — Escala de Trastorno de Ansiedad Generalizada',
      modalidad: 'Autorreporte (7 ítems · últimos 14 días)', autor: 'Spitzer, Kroenke, Williams & Löwe (2006)',
      licencia: 'Uso libre — dominio público (liberada sin restricción por Pfizer).',
      estructura: '7 ítems Likert 0–3 (rango 0–21).',
      cortes: ['0–4: Mínima', '5–9: Leve', '10–14: Moderada (≥10 corte clínico)', '15–21: Grave'],
      fortalezas: 'Breve, alta sensibilidad/especificidad para TAG y seguimiento longitudinal.',
      limitaciones: 'No discrimina ansiedad primaria de secundaria a TDAH o abstinencia.',
      omisiones: 'Prorrateo orientativo con 1 omisión.',
      referencia: 'Spitzer, R. L., et al. (2006). Archives of Internal Medicine, 166(10), 1092–1097.'
    },
    {
      key: 'isi', grupo: 'Sueño y cronotipo', titulo: 'ISI — Índice de Gravedad del Insomnio',
      modalidad: 'Autorreporte (7 ítems · últimos 14 días)', autor: 'Bastien, Vallières & Morin (2001)',
      licencia: 'Requiere permiso / registro (Mapi Research Trust / ePROVIDE) para redistribución en software.',
      estructura: '7 ítems 0–4 (rango 0–28).',
      cortes: ['0–7: Sin insomnio clínico', '8–14: Insomnio subsindrómico', '15–21: Insomnio clínico moderado', '22–28: Insomnio clínico grave'],
      fortalezas: 'Muy sensible a TCC-I y ajustes farmacológicos (descenso ≥8 pts = respuesta clínica).',
      limitaciones: 'No discrimina apnea obstructiva ni trastorno de fase retrasada.',
      omisiones: 'Prorrateo orientativo con 1 omisión.',
      referencia: 'Bastien, C. H., Vallières, A., & Morin, C. M. (2001). Sleep Medicine, 2(4), 297–307.'
    },

    // Tamizajes diferenciales — NUEVO v1.3
    {
      key: 'msi_bpd', grupo: 'Tamizajes diferenciales', titulo: 'MSI-BPD — Tamizaje McLean para Trastorno Límite de la Personalidad',
      modalidad: 'Autorreporte (10 ítems Sí/No)', autor: 'Zanarini, Vujanovic, Parachini et al. (2003)',
      licencia: 'Uso libre en práctica clínica e investigación académica (McLean Hospital / Zanarini et al.).',
      estructura: '10 preguntas dicotómicas Sí/No alineadas a los 9 criterios DSM-5 de TLP (rango 0–10). El ítem 2 evalúa autolesiones e intentos suicidas.',
      cortes: ['0–4: Negativo', '5–6: Subsindrómico', '≥7/10: Tamizaje positivo para TLP (sensibilidad ~81%, especificidad ~85%)', 'Ítem 2 = Sí: Alerta de riesgo autolesivo / suicida'],
      fortalezas: 'Tamizaje rápido de gran utilidad en el diagnóstico diferencial con trastorno bipolar II, TDAH con desregulación emocional y TEPT complejo.',
      limitaciones: 'No sustituye entrevista diagnóstica longitudinal; menor especificidad en episodios afectivos agudos.',
      omisiones: 'Cuenta los ítems respondidos con "Sí" e informa omisiones.',
      referencia: 'Zanarini, M. C., Vujanovic, A. A., Parachini, E. A., Boulanger, J. L., Frankenburg, F. R., & Hennen, J. (2003). A screening measure for BPD: The McLean Screening Instrument for Borderline Personality Disorder (MSI-BPD). Journal of Personality Disorders, 17(6), 568–573.'
    },
    {
      key: 'pcl5', grupo: 'Trauma y regulación emocional', titulo: 'PCL-5 — Lista de Verificación de TEPT para el DSM-5',
      modalidad: 'Autorreporte (20 ítems · último mes)', autor: 'Weathers, Litz, Keane, Palmieri, Marx & Schnurr (2013)',
      licencia: 'Uso libre — dominio público (National Center for PTSD, Departamento de Asuntos de Veteranos de EE. UU.).',
      estructura: { intro: '20 ítems (escala 0–4; rango 0–80) en los 4 clusters DSM-5:', items: ['Cluster B — Intrusión (ítems 1–5)', 'Cluster C — Evitación (ítems 6–7)', 'Cluster D — Cogniciones y ánimo negativos (ítems 8–14)', 'Cluster E — Hiperactivación y reactividad (ítems 15–20)'] },
      cortes: ['0–19: Negativo', '20–32: Subsindrómico', '≥33/80: Sobre punto de corte de síntomas postraumáticos', 'Regla DSM-5 por clusters (ítem ≥2 = presente): B≥1, C≥1, D≥2 y E≥2'],
      fortalezas: 'Estándar de referencia para tamizaje y seguimiento longitudinal de síntomas postraumáticos (cambio ≥10 pts = variación clínicamente significativa).',
      limitaciones: 'Requiere verificar previamente la exposición a un evento traumático (Criterio A) en consulta.',
      omisiones: 'Informa ítems respondidos y aplica criterio de clusters sobre respuestas válidas.',
      referencia: 'Weathers, F. W., et al. (2013). The PTSD Checklist for DSM-5 (PCL-5). National Center for PTSD.'
    },
    {
      key: 'audit', grupo: 'Tamizajes diferenciales', titulo: 'AUDIT — Test de Identificación de Trastornos por Consumo de Alcohol (OMS)',
      modalidad: 'Autorreporte (10 ítems · último año)', autor: 'Saunders et al. (1993) / Babor et al. — OMS (2001)',
      licencia: 'Uso libre — instrumento de acceso público desarrollado por la Organización Mundial de la Salud (OMS).',
      estructura: { intro: '10 ítems (ítems 1–8: 0–4; ítems 9–10: 0, 2 o 4; rango 0–40):', items: ['Total AUDIT: 10 ítems (rango 0–40)', 'Subíndice breve AUDIT-C: ítems 1–3 (rango 0–12)'] },
      cortes: ['0–7 (Zona I): Consumo de bajo riesgo', '8–15 (Zona II): Consumo de riesgo (consejo breve / monitoreo)', '16–19 (Zona III): Consumo perjudicial', '≥20 (Zona IV): Probable dependencia al alcohol (evaluación diagnóstica completa)'],
      fortalezas: 'Estándar internacional de la OMS; fundamental en comorbilidad con TDAH, trastorno bipolar y depresión.',
      limitaciones: 'Susceptible a subreporte; complementar con anamnesis y marcadores clínicos si corresponde.',
      omisiones: 'Suma los ítems respondidos e informa el subíndice AUDIT-C.',
      referencia: 'Babor, T. F., Higgins-Biddle, J. C., Saunders, J. B., & Monteiro, M. G. (2001). AUDIT: The Alcohol Use Disorders Identification Test (2nd ed.). World Health Organization.'
    }
    ,{
      key: 'gsq', grupo: 'Espectro autista (TEA / CEA)', titulo: 'GSQ — Cuestionario Sensorial de Glasgow',
      modalidad: 'Autorreporte (42 ítems · 7 modalidades sensoriales)', autor: 'Robertson & Simmons (2013)',
      licencia: 'Uso clínico y académico libre con atribución a los autores (verificar si se comercializa).',
      estructura: { intro: '42 ítems (escala 0–4; rango 0–168) diferenciando Hipersensibilidad (0–84) e Hiposensibilidad (0–84) en 7 modalidades:', items: ['Visual', 'Auditiva', 'Gustativa', 'Olfativa', 'Táctil', 'Vestibular', 'Propioceptiva'] },
      cortes: ['<55: Perfil sensorial dentro de rango esperado', '55–79: Sensibilidad sensorial elevada', '≥80: Sensibilidad sensorial atípica marcada (frecuente en adultos TEA/CEA)'],
      fortalezas: 'Desglosa hiper e hiporreactividad por modalidad sensorial, muy útil para adaptaciones ambientales.',
      limitaciones: 'No es diagnóstica de TEA aisladamente (puede elevarse en migraña, ansiedad o TDAH).',
      omisiones: 'Suma las respuestas válidas y muestra perfil por modalidad.',
      referencia: 'Robertson, A. E., & Simmons, D. R. (2013). Journal of Autism and Developmental Disorders, 43(4), 775–784.'
    },
    {
      key: 'ocir', grupo: 'TOC', titulo: 'OCI-R — Inventario Obsesivo-Compulsivo Revisado',
      modalidad: 'Autorreporte (18 ítems · último mes)', autor: 'Foa, Huppert, Leiberg et al. (2002)',
      licencia: 'Uso clínico e investigación académica libre con atribución.',
      estructura: { intro: '18 ítems (escala 0–4; rango 0–72) en 6 subescalas de 3 ítems:', items: ['Lavado', 'Obsesión', 'Acumulación', 'Orden / Simetría', 'Comprobación', 'Neutralización'] },
      cortes: ['0–14: Negativo', '15–20: Síntomas obsesivo-compulsivos subsindrómicos', '≥21/72: Tamizaje positivo para TOC (corte clínico estándar)'],
      fortalezas: 'Breve, discrimina perfiles de síntomas obsesivo-compulsivos frente a rigidez TEA o rumiación ansiosa.',
      limitaciones: 'No mide tiempo ocupado ni grado de insight (complementar con Y-BOCS en consulta).',
      omisiones: 'Suma los ítems respondidos e informa subescalas.',
      referencia: 'Foa, E. B., et al. (2002). Psychological Assessment, 14(4), 485–496.'
    },
    {
      key: 'ybocs', grupo: 'TOC', titulo: 'Y-BOCS — Escala de Obsesiones y Compulsiones de Yale-Brown',
      modalidad: 'Heteroadministrada en consulta (10 ítems · última semana)', autor: 'Goodman et al. (1989)',
      licencia: 'Uso clínico libre (consultar licencia si se distribuye en software comercial).',
      estructura: { intro: '10 ítems (escala 0–4; rango 0–40) evaluando tiempo, interferencia, malestar, resistencia y control:', items: ['Obsesiones (ítems 1–5; rango 0–20)', 'Compulsiones (ítems 6–10; rango 0–20)'] },
      cortes: ['0–7: TOC subclínico / remisión', '8–15: TOC leve', '16–23: TOC moderado', '24–31: TOC grave', '32–40: TOC extremo'],
      fortalezas: 'Estándar de oro internacional para cuantificar gravedad y respuesta farmacológica/psicoterapéutica en TOC.',
      limitaciones: 'Evalúa gravedad y no el diagnóstico diferencial per se.',
      omisiones: 'Completar los 10 ítems durante la entrevista.',
      referencia: 'Goodman, W. K., et al. (1989). Archives of General Psychiatry, 46(11), 1006–1011.'
    },
    {
      key: 'spin', grupo: 'Ansiedad', titulo: 'SPIN — Inventario de Fobia Social',
      modalidad: 'Autorreporte (17 ítems · última semana)', autor: 'Connor, Davidson, Churchill et al. (2000)',
      licencia: 'Copyright Jonathan Davidson (uso clínico habitual; verificar licencia para plataformas comerciales).',
      estructura: { intro: '17 ítems (escala 0–4; rango 0–68) en 3 subescalas:', items: ['Miedo (6 ítems)', 'Evitación (7 ítems)', 'Síntomas físicos (4 ítems)'] },
      cortes: ['0–18: Sin ansiedad social significativa', '19–20: Corte de tamizaje positivo', '21–30: Ansiedad social leve', '31–40: Ansiedad social moderada', '41–50: Ansiedad social grave', '≥51: Ansiedad social muy grave'],
      fortalezas: 'Clave para diferenciar fobia social de falsos positivos en RAADS-14 o AQ-50.',
      limitaciones: 'Puede superponerse con incomodidad social secundaria a experiencias negativas en TEA o TDAH.',
      omisiones: 'Suma los ítems respondidos.',
      referencia: 'Connor, K. M., et al. (2000). British Journal of Psychiatry, 176(4), 379–386.'
    },
    {
      key: 'pdss_sr', grupo: 'Ansiedad', titulo: 'PDSS-SR — Escala de Gravedad del Trastorno de Pánico',
      modalidad: 'Autorreporte (7 ítems · última semana)', autor: 'Houck, Spiegel, Shear & Rucci (2002)',
      licencia: 'Uso clínico e investigación académica con atribución.',
      estructura: { intro: '7 ítems (escala 0–4; rango 0–28) sobre pánico y agorafobia:', items: ['Frecuencia de crisis', 'Angustia durante las crisis', 'Ansiedad anticipatoria', 'Evitación agorafóbica', 'Evitación interoceptiva', 'Interferencia laboral', 'Interferencia social'] },
      cortes: ['0–1: Sin síntomas de pánico', '2–5: Síntomas leves / limítrofes', '6–9: Trastorno de pánico moderado (≥6 corte clínico)', '10–15: Trastorno de pánico marcado', '≥16: Trastorno de pánico grave'],
      fortalezas: 'Sensible al cambio terapéutico semanal en crisis de pánico y agorafobia.',
      limitaciones: 'No evalúa causas médicas (tiroides, arritmias, estimulantes).',
      omisiones: 'Suma ítems respondidos.',
      referencia: 'Houck, P. R., et al. (2002). Depression and Anxiety, 15(4), 183–185.'
    },
    {
      key: 'rmeq', grupo: 'Sueño y cronotipo', titulo: 'rMEQ — Cuestionario Reducido de Matutinidad-Vespertinidad',
      modalidad: 'Autorreporte (5 ítems · preferencia circadiana)', autor: 'Adan & Almirall (1991)',
      licencia: 'Uso libre en práctica clínica e investigación académica.',
      estructura: '5 ítems ponderados (rango 4–25) que ubican el cronotipo biológico independientemente de horarios laborales.',
      cortes: ['4–7: Definitivamente vespertino (alto riesgo de trastorno de fase retrasada)', '8–11: Moderadamente vespertino', '12–17: Tipo intermedio', '18–21: Moderadamente matutino', '22–25: Definitivamente matutino'],
      fortalezas: 'Ultrabreve; el retraso de fase es muy prevalente en TDAH y trastorno bipolar y suele confundirse con insomnio primario.',
      limitaciones: 'Evalúa preferencia circadiana y no arquitectura del sueño.',
      omisiones: 'Requiere las 5 respuestas para clasificar con exactitud.',
      referencia: 'Adan, A., & Almirall, H. (1991). Personality and Individual Differences, 12(3), 241–253.'
    },
    {
      key: 'ess', grupo: 'Sueño y cronotipo', titulo: 'Epworth (ESS) — Escala de Somnolencia Diurna',
      modalidad: 'Autorreporte (8 ítems · vida actual)', autor: 'Murray W. Johns (1991)',
      licencia: 'Uso clínico individual libre (licencia Mapi Research Trust para distribución comercial).',
      estructura: '8 situaciones cotidianas puntuadas de 0 a 3 según probabilidad de quedarse dormido/a (rango 0–24).',
      cortes: ['0–10: Sin somnolencia diurna excesiva', '11–12: Somnolencia diurna leve', '13–15: Somnolencia diurna moderada', '≥16: Somnolencia diurna grave (investigar apnea del sueño, hipersomnia o sedación farmacológica)'],
      fortalezas: 'Detecta hipersomnia diurna y sedación secundaria a psicofármacos que pueden simular inatención o fatiga depresiva.',
      limitaciones: 'No mide fatiga sin tendencia al sueño ni insomnio de conciliación.',
      omisiones: 'Suma los ítems respondidos.',
      referencia: 'Johns, M. W. (1991). Sleep, 14(6), 540–545.'
    },
    {
      key: 'itq', grupo: 'Trauma y regulación emocional', titulo: 'ITQ — Cuestionario Internacional de Trauma (CIE-11)',
      modalidad: 'Autorreporte (18 ítems · último mes)', autor: 'Cloitre, Shevlin, Brewin et al. (2018)',
      licencia: 'Dominio público — uso libre en clínica e investigación (International Trauma Consortium).',
      estructura: { intro: '18 ítems (CIE-11) divididos en 2 bloques:', items: ['Parte 1 — TEPT: 3 clusters + 3 ítems de deterioro funcional', 'Parte 2 — DSO (autoorganización): desregulación afectiva, autoconcepto negativo, dificultades vinculares + 3 deterioro'] },
      cortes: ['Criterio positivo de cluster: al menos un ítem ≥2', 'TEPT (CIE-11): cumple los 3 clusters de TEPT + deterioro funcional (ítem ≥2)', 'TEPT Complejo (CIE-11): cumple criterios de TEPT + los 3 clusters de DSO + deterioro funcional'],
      fortalezas: 'Operacionaliza directamente TEPT complejo de la CIE-11, clave en el diagnóstico diferencial con TLP y TDAH.',
      limitaciones: 'Requiere verificar historia de exposición traumática en entrevista.',
      omisiones: 'Aplica el algoritmo CIE-11 sobre ítems respondidos.',
      referencia: 'Cloitre, M., et al. (2018). Acta Psychiatrica Scandinavica, 138(6), 536–546.'
    },
    {
      key: 'ders_sf', grupo: 'Trauma y regulación emocional', titulo: 'DERS-SF — Dificultades en la Regulación Emocional (Forma Breve)',
      modalidad: 'Autorreporte (18 ítems · escala 1–5)', autor: 'Kaufman, Xia, Fosco et al. (2016)',
      licencia: 'Uso libre en clínica e investigación académica con atribución.',
      estructura: { intro: '18 ítems (escala 1–5; ítems 1, 4 y 6 invertidos; rango 18–90) en 6 subescalas:', items: ['Conciencia emocional', 'Claridad emocional', 'No aceptación', 'Dificultades con metas', 'Control de impulsos', 'Acceso a estrategias'] },
      cortes: ['<45: Sin dificultades significativas en regulación emocional', '45–54: Desregulación emocional moderada', '≥55: Desregulación emocional marcada (transdiagnóstica en TDAH, TB, TLP y trauma)'],
      fortalezas: 'Mide en detalle qué eslabón de la regulación emocional está comprometido y permite seguimiento longitudinal.',
      limitaciones: 'Es una medida dimensional transdiagnóstica, no específica de un único trastorno.',
      omisiones: 'Calcula total y medias por dimensión sobre ítems respondidos.',
      referencia: 'Kaufman, E. A., et al. (2016). Journal of Psychopathology and Behavioral Assessment, 38(3), 443–455.'
    },
    {
      key: 'dast10', grupo: 'Tamizajes diferenciales', titulo: 'DAST-10 — Tamizaje de Consumo de Sustancias (No Alcohol)',
      modalidad: 'Autorreporte (10 ítems Sí/No · últimos 12 meses)', autor: 'Harvey A. Skinner (1982)',
      licencia: 'Uso clínico e investigación académica libre con atribución.',
      estructura: '10 preguntas dicotómicas sobre uso de drogas no prescriptas en los últimos 12 meses (ítem 3 invertido: «No» suma 1 punto; rango 0–10).',
      cortes: ['0: Sin problemas reportados', '1–2: Nivel bajo (monitoreo / consejo breve)', '3–5: Nivel moderado (profundizar evaluación)', '6–8: Nivel sustancial', '9–10: Nivel grave'],
      fortalezas: 'Bandera roja rápida complementaria al AUDIT antes de iniciar estimulantes o estabilizadores.',
      limitaciones: 'No especifica tipo ni patrón de sustancia; indagar siempre en entrevista.',
      omisiones: 'Cuenta ítems positivos considerando la inversión del ítem 3.',
      referencia: 'Skinner, H. A. (1982). Addictive Behaviors, 7(4), 363–371.'
    },
    {
      key: 'bes', grupo: 'Tamizajes diferenciales', titulo: 'BES — Escala de Atracones Alimentarios (Binge Eating Scale)',
      modalidad: 'Autorreporte (16 bloques ponderados)', autor: 'Gormally, Black, Daston & Rardin (1982)',
      licencia: 'Uso clínico e investigación académica libre con atribución.',
      estructura: '16 grupos de afirmaciones ponderadas (0 a 3 puntos; rango 0–46) que evalúan conductas de atracón y cogniciones asociadas.',
      cortes: ['0–17: Sin conductas de atracón significativas', '18–26: Atracones moderados', '≥27: Atracones graves (alta probabilidad de trastorno por atracón)'],
      fortalezas: 'Muy útil en TDAH adulto y trastornos del ánimo donde la impulsividad alimentaria orienta la elección farmacológica.',
      limitaciones: 'No evalúa conductas compensatorias (purga) ni restricción extrema.',
      omisiones: 'Suma los bloques respondidos.',
      referencia: 'Gormally, J., Black, S., Daston, S., & Rardin, D. (1982). Addictive Behaviors, 7(1), 47–55.'
    },
    {
      key: 'salsex', grupo: 'Seguimiento psicofarmacológico', titulo: 'PRSexDQ-SALSEX — Disfunción Sexual por Psicofármacos',
      modalidad: 'Autorreporte (7 ítems · tratamiento actual)', autor: 'Montejo, García, Espada et al. (2000)',
      licencia: 'Uso clínico e investigación académica libre (validada originalmente en español).',
      estructura: { intro: '7 ítems sobre medicación actual (rango 0–15 en ítems 3–7):', items: ['Ítems 1–2: Tamizaje y reporte espontáneo', 'Ítem 3: Disminución del deseo (libido)', 'Ítem 4: Retraso orgásmico', 'Ítem 5: Anorgasmia', 'Ítem 6: Dificultad de excitación', 'Ítem 7: Tolerabilidad y riesgo de abandono'] },
      cortes: ['0: Sin disfunción sexual reportada', '1–5: Disfunción sexual leve', '6–10: Disfunción sexual moderada', '11–15: Disfunción sexual grave', 'Ítem 7 ≥2: Mala o regular tolerabilidad (riesgo de abandono del tratamiento)'],
      fortalezas: 'Validada en español para psicofármacos y capta explícitamente el riesgo de suspensión por efectos sexuales.',
      limitaciones: 'No diferencia automáticamente disfunción basal depresiva de efecto adverso farmacológico.',
      omisiones: 'Puntúa ítems 3 a 7.',
      referencia: 'Montejo, A. L., et al. (2000). Journal of Sex & Marital Therapy, 26(3), 217–228.'
    },
    {
      key: 'fibser', grupo: 'Seguimiento psicofarmacológico', titulo: 'FIBSER — Carga Global de Efectos Adversos',
      modalidad: 'Autorreporte (3 ítems · última semana)', autor: 'Wisniewski, Rush, Balasubramani et al. / STAR*D (2006)',
      licencia: 'Dominio público — uso libre (estudio STAR*D / NIMH).',
      estructura: { intro: '3 ítems (escala 0–6) sobre efectos adversos de la última semana:', items: ['Frecuencia de efectos adversos', 'Intensidad máxima', 'Interferencia / carga en el funcionamiento diario'] },
      cortes: ['Interferencia (Ítem 3) 0–2: Efectos adversos aceptables / bien tolerados', 'Interferencia 3–4: Carga moderada a marcada (considerar ajuste de dosis o manejo de RAM)', 'Interferencia 5–6: Carga grave / intolerable (modificar esquema farmacológico)'],
      fortalezas: 'Se completa en menos de 30 segundos y cuantifica tolerabilidad longitudinalmente en cada control.',
      limitaciones: 'No identifica qué efecto adverso específico ocurre (indagar en consulta o comentarios).',
      omisiones: 'Evalúa cada uno de los 3 ejes por separado.',
      referencia: 'Wisniewski, S. R., et al. (2006). Journal of Psychiatric Practice, 12(2), 71–79.'
    },
    {
      key: 'who5', grupo: 'Seguimiento psicofarmacológico', titulo: 'WHO-5 — Índice de Bienestar de la OMS',
      modalidad: 'Autorreporte (5 ítems · últimas 2 semanas)', autor: 'Organización Mundial de la Salud (OMS · 1998)',
      licencia: 'Uso libre — dominio público con atribución a la OMS.',
      estructura: '5 afirmaciones positivas puntuadas 0–5 (bruto 0–25) multiplicadas por 4 para obtener porcentaje de bienestar (0–100%).',
      cortes: ['>50%: Bienestar subjetivo adecuado', '29–50%: Bienestar reducido (tamizaje positivo para evaluar estado de ánimo)', '≤28%: Bienestar muy bajo (alta probabilidad de depresión clínica)', 'Cambio ≥10 puntos porcentuales: variación clínicamente relevante en el seguimiento'],
      fortalezas: 'Evalúa recuperación positiva y calidad de vida, complementando escalas centradas solo en síntomas.',
      limitaciones: 'Inespecífica respecto de la causa del malestar.',
      omisiones: 'Calcula porcentaje sobre ítems respondidos.',
      referencia: 'Topp, C. W., Østergaard, S. D., Søndergaard, S., & Bech, P. (2015). Psychotherapy and Psychosomatics, 84(3), 167–176.'
    },
    {
      key: 'fast', grupo: 'Trastorno bipolar', titulo: 'FAST — Prueba Breve de Evaluación del Funcionamiento',
      modalidad: 'Heteroadministrada en consulta (24 ítems · últimos 15 días)', autor: 'Rosa, Sánchez-Moreno, Martínez-Arán et al. (2007)',
      licencia: 'Uso clínico e investigación académica libre (Hospital Clínic de Barcelona / Vieta et al.).',
      estructura: { intro: '24 ítems (escala 0–3; rango 0–72) en 6 dominios funcionales:', items: ['Autonomía', 'Laboral', 'Cognitivo', 'Finanzas', 'Relaciones interpersonales', 'Ocio'] },
      cortes: ['0–11: Sin deterioro funcional significativo', '12–20: Deterioro funcional leve', '21–40: Deterioro funcional moderado', '>40: Deterioro funcional grave'],
      fortalezas: 'Instrumento de referencia para evaluar recuperación funcional real en trastorno bipolar y depresión.',
      limitaciones: 'Requiere entrevista clínica breve (5–10 min).',
      omisiones: 'Suma los 6 dominios evaluados.',
      referencia: 'Rosa, A. R., et al. (2007). Clinical Practice and Epidemiology in Mental Health, 3, 5.'
    }
  ];

  const CARD_META = {
    bipolarity_index: { modType: 'hetero',   modLabel: 'Heteroadministrada · En consulta', items: '5 dominios ponderados',     time: '~5–10 min',  period: 'Historia longitudinal' },
    ymrs:             { modType: 'hetero',   modLabel: 'Heteroadministrada · En consulta', items: '11 ítems clínicos',         time: '~10–15 min', period: 'Últimas 48 horas' },
    fast:             { modType: 'hetero',   modLabel: 'Heteroadministrada · En consulta', items: '24 ítems clínicos',         time: '~5–10 min',  period: 'Últimos 15 días' },
    mdq:              { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '13 preguntas + 4 cierre',   time: '~3–5 min',   period: 'A lo largo de la vida' },
    hcl32:            { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '32 preguntas + cierre',     time: '~5–8 min',   period: 'Períodos de ánimo elevado en la vida' },
    bsds:             { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '19 frases + ajuste global', time: '~3–5 min',   period: 'A lo largo de la vida' },
    cssrs:            { modType: 'hetero',   modLabel: 'Heteroadministrada · En consulta', items: '6 preguntas estructuradas', time: '~3–5 min',   period: 'Último mes y a lo largo de la vida' },
    madrs:            { modType: 'hetero',   modLabel: 'Heteroadministrada · En consulta', items: '10 ítems clínicos',         time: '~10–15 min', period: 'Última semana' },
    phq9:             { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '9 preguntas + impacto',     time: '~2–3 min',   period: 'Últimas 2 semanas' },
    isi:              { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '7 preguntas',               time: '~2 min',     period: 'Últimas 2 semanas' },
    ess:              { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '8 preguntas',               time: '~2 min',     period: 'Vida cotidiana actual' },
    rmeq:             { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '5 preguntas',               time: '~2 min',     period: 'Preferencia circadiana habitual' },
    gad7:             { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '7 preguntas',               time: '~2 min',     period: 'Últimas 2 semanas' },
    spin:             { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '17 preguntas',              time: '~4–5 min',   period: 'Última semana' },
    pdss_sr:          { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '7 preguntas',               time: '~2–3 min',   period: 'Última semana' },
    ybocs:            { modType: 'hetero',   modLabel: 'Heteroadministrada · En consulta', items: '10 ítems clínicos',         time: '~10–15 min', period: 'Última semana' },
    ocir:             { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '18 preguntas',              time: '~4–5 min',   period: 'Último mes' },
    pcl5:             { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '20 preguntas',              time: '~5–7 min',   period: 'Último mes' },
    itq:              { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '18 preguntas',              time: '~5–6 min',   period: 'Último mes y forma habitual' },
    ders_sf:          { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '18 preguntas',              time: '~4–6 min',   period: 'Forma habitual' },
    raads14:          { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '14 preguntas',              time: '~3–5 min',   period: 'A lo largo de la vida y actual' },
    aq50:             { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '50 preguntas',              time: '~10–12 min', period: 'Forma habitual' },
    raads_r:          { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '80 preguntas',              time: '~15–20 min', period: 'A lo largo de la vida y actual' },
    cat_q:            { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '25 preguntas',              time: '~5–8 min',   period: 'Interacciones sociales habituales' },
    gsq:              { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '42 preguntas',              time: '~8–10 min',  period: 'Vida cotidiana actual' },
    diva5:            { modType: 'hetero',   modLabel: 'Heteroadministrada · En consulta', items: '18 criterios + 5 áreas',    time: '~60–90 min', period: 'Adultez (6 meses) e infancia (5–12 años)' },
    asrs_v11:         { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '18 preguntas',              time: '~3–5 min',   period: 'Últimos 6 meses' },
    wurs25:           { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '25 preguntas',              time: '~5–7 min',   period: 'Infancia (escuela primaria)' },
    baars_infancia:   { modType: 'auto_inf', modLabel: 'Autoadministrada y allegado',      items: '18 preguntas + ámbitos',    time: '~4–5 min',   period: 'Infancia (5 a 12 años)' },
    baars_actual:     { modType: 'auto_inf', modLabel: 'Autoadministrada y allegado',      items: '27 preguntas + inicio/ámb.',time: '~5–7 min',   period: 'Últimos 6 meses' },
    aci_cds:          { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '16 preguntas',              time: '~3–4 min',   period: 'Últimos 6 meses' },
    bdefs_lf:         { modType: 'auto_inf', modLabel: 'Autoadministrada y allegado',      items: '89 preguntas',              time: '~15–20 min', period: 'Últimos 6 meses' },
    bfis_lf:          { modType: 'auto_inf', modLabel: 'Autoadministrada y allegado',      items: '15 dominios funcionales',   time: '~4–5 min',   period: 'Últimos 6 meses' },
    audit:            { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '10 preguntas',              time: '~2–3 min',   period: 'Último año (12 meses)' },
    dast10:           { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '10 preguntas',              time: '~2 min',     period: 'Últimos 12 meses' },
    msi_bpd:          { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '10 preguntas',              time: '~2–3 min',   period: 'A lo largo de la vida' },
    bes:              { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '16 grupos de afirmaciones', time: '~5–7 min',   period: 'Experiencia habitual' },
    who5:             { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '5 preguntas',               time: '~1–2 min',   period: 'Últimas 2 semanas' },
    fibser:           { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '3 preguntas',               time: '~1 min',     period: 'Últimos 7 días' },
    salsex:           { modType: 'auto',     modLabel: 'Autoadministrada',                 items: '7 preguntas',               time: '~2 min',     period: 'Tratamiento farmacológico actual' }
  };

  const EXTRA_HELP = {
    contraste_allegado: {
      titulo: 'Comparativa Horizontal — Paciente vs. Allegados',
      cortes: ['Barras horizontales por dimensión mostrando al Paciente y a todos los allegados identificados por su vínculo real.', 'Permite detectar concordancias o discrepancias contextuales (hogar, pareja, familia de origen).'],
      fortalezas: 'No recorta nombres de dimensiones y escala limpiamente hasta 4 o más allegados.',
      limitaciones: 'Según la guía DIVA-5, el juicio clínico pondera siempre el contexto y la etapa de conocimiento de cada informante.'
    }
  };

  function getValidationInfo(key) {
    const S = window.AppScoring;
    if (!S || !S.SCALE_VALIDATION_STATUS) return '';
    const code = S.SCALE_VALIDATION_STATUS[key];
    return code ? S.getValidationStatusLabel(code) : '';
  }
  function renderValBadge(key) {
    const R = window.AppRegistry;
    if (!R || !R.SCALE_VALIDATION_STATUS || !R.getValidationBadgeMeta) return '';
    const code = R.SCALE_VALIDATION_STATUS[key];
    if (!code) return '';
    const meta = R.getValidationBadgeMeta(code);
    return `<span class="val-badge ${meta.cls}" title="${esc(meta.label)}">${esc(meta.shortLabel)}</span>`;
  }

  function showHelpModal(key) {
    const entry = ENTRIES.find(e => e.key === key) || EXTRA_HELP[key]; if (!entry) return;
    const cm = CARD_META[key], valTxt = getValidationInfo(key);
    const m = window.AppRegistry.createModal({});
    const modal = m.el;
    modal.innerHTML = `
      <div class="modal-card" style="max-width:560px;">
        <div class="card-header" style="margin-bottom:8px;">
          <div>
            <h3 class="card-title">${esc(entry.titulo)}</h3>
            ${cm ? `<p class="small muted" style="margin:2px 0 0;">${esc(cm.modLabel)} · ${esc(cm.items)} (${esc(cm.time)}) · ${esc(cm.period)}</p>` : (entry.modalidad ? `<p class="small muted" style="margin:2px 0 0;">${esc(entry.modalidad)}</p>` : '')}
          </div>
          <button type="button" class="btn btn-sm btn-ghost" id="help-x" aria-label="Cerrar">✕</button>
        </div>
        <div class="manual-body" style="padding:8px 0 0;border-top:1px solid var(--border);">
          <div><div class="manual-section-title">Puntos de corte</div>${renderCutoffLines(entry.cortes)}</div>
          ${entry.estructura ? `<div><div class="manual-section-title">Estructura</div>${renderEstructura(entry.estructura)}</div>` : ''}
          ${entry.fortalezas ? `<div><div class="manual-section-title">Puntos fuertes</div><div>${esc(entry.fortalezas)}</div></div>` : ''}
          ${entry.limitaciones ? `<div><div class="manual-section-title">Limitaciones y sesgos</div><div>${esc(entry.limitaciones)}</div></div>` : ''}
          ${valTxt ? `<div><div class="manual-section-title">Estatus de validación</div><div>${esc(valTxt)}</div></div>` : ''}
          ${entry.autor ? `<div><div class="manual-section-title">Autoría</div><div>${esc(entry.autor)}</div></div>` : ''}
          ${entry.licencia ? `<div><div class="manual-section-title">Licencia (informativo)</div><div>${esc(entry.licencia)}</div></div>` : ''}
          ${entry.referencia ? `<div class="small muted" style="border-top:1px dashed var(--border);padding-top:6px;"><strong>Referencia (APA 7.ª):</strong> ${esc(entry.referencia)}</div>` : ''}
        </div>
        <div class="modal-actions"><button type="button" class="btn btn-primary" id="help-close">Cerrar</button></div>
      </div>`;
    modal.querySelector('#help-x').addEventListener('click', m.close);
    modal.querySelector('#help-close').addEventListener('click', m.close);
  }

  let activeSubTab = 'manual'; // 'manual' | 'paquetes'
  let activeArea = 'todas';

  const GROUPS_ORDER = window.AppRegistry.MASTER_GROUPS_ORDER;
  const GROUP_DISPLAY_TITLE = window.AppRegistry.GROUP_DISPLAY_TITLE;

  const AREA_TABS = [
    { id: 'todas', label: 'Todas' },
    { id: 'consulta', label: 'En consulta' },
    { id: 'Trastorno bipolar', label: 'TB' },
    { id: 'Depresión', label: 'Depresión' },
    { id: 'Sueño y cronotipo', label: 'Sueño' },
    { id: 'Ansiedad', label: 'Ansiedad' },
    { id: 'TOC', label: 'TOC' },
    { id: 'Trauma y regulación emocional', label: 'Trauma' },
    { id: 'Espectro autista (TEA / CEA)', label: 'TEA / CEA' },
    { id: 'TDAH y Desconexión Cognitiva', label: 'TDAH y CDS' },
    { id: 'Tamizajes diferenciales', label: 'Diferenciales' },
    { id: 'Seguimiento psicofarmacológico', label: 'Seguimiento' }
  ];

  function renderModBadge(cm) {
    if (!cm) return '';
    if (cm.modType === 'hetero') return `<span class="badge-consult">${esc(cm.modLabel)}</span>`;
    if (cm.modType === 'auto_inf') return `<span class="badge badge-accent" style="padding:1px 7px;font-size:0.7rem;">${esc(cm.modLabel)}</span>`;
    return `<span class="badge" style="padding:1px 7px;font-size:0.7rem;">${esc(cm.modLabel)}</span>`;
  }

  function renderManualTab() {
    const _ord = (window.AppAPI && window.AppAPI.DEFAULT_SCALE_ORDER) || [];
    return `
      <div id="manual-groups-wrap">
        ${GROUPS_ORDER.map(g => {
          const list = ENTRIES.filter(e => e.grupo === g).sort((a, b) => (_ord.indexOf(a.key) === -1 ? 999 : _ord.indexOf(a.key)) - (_ord.indexOf(b.key) === -1 ? 999 : _ord.indexOf(b.key)));
          const dispTitle = GROUP_DISPLAY_TITLE[g] || g;
          return `<details class="disorder-accordion manual-group-section" data-group="${esc(g)}">
            <summary>
              <div class="disorder-sum-left">
                <div class="disorder-sum-title">${esc(dispTitle)}</div>
                <div class="disorder-sum-meta" data-group-meta="${esc(g)}">${list.length} instrumento(s)</div>
              </div>
              <div class="disorder-sum-right"><span class="disorder-chevron">▼</span></div>
            </summary>
            <div class="disorder-body">
              <div class="manual-grid">${list.map(e => {
                const cm = CARD_META[e.key] || { modType: 'auto', modLabel: e.modalidad || 'Autoadministrada', items: '', time: '', period: '' };
                const isConsult = cm.modType === 'hetero';
                const valTxt = getValidationInfo(e.key);
                const searchStr = (e.titulo + ' ' + (Array.isArray(e.cortes) ? e.cortes.join(' ') : e.cortes) + ' ' + e.fortalezas + ' ' + dispTitle + ' ' + g + ' ' + cm.modLabel + ' ' + cm.period + ' ' + valTxt).toLowerCase();
                return `<details class="manual-card" data-search="${esc(searchStr)}" data-group="${esc(g)}" data-consult="${isConsult ? '1' : '0'}">
                  <summary>
                    <div class="manual-card-lines">
                      <div class="manual-line-1">
                        <span>${esc(e.titulo)}</span>
                        <div class="manual-badge-pair">${renderModBadge(cm)}${renderValBadge(e.key)}</div>
                      </div>
                      <div class="manual-line-2">${esc(cm.items)}${cm.time ? ` · ${esc(cm.time)}` : ''}</div>
                      <div class="manual-line-3">Período: ${esc(cm.period)}</div>
                    </div>
                  </summary>
                  <div class="manual-body">
                    <div><div class="manual-section-title">Puntos de corte</div>${renderCutoffLines(e.cortes)}</div>
                    <div><div class="manual-section-title">Estructura</div>${renderEstructura(e.estructura)}</div>
                    <div><div class="manual-section-title">Puntos fuertes</div><div>${esc(e.fortalezas)}</div></div>
                    <div><div class="manual-section-title">Limitaciones y sesgos</div><div>${esc(e.limitaciones)}</div></div>
                    <div><div class="manual-section-title">Manejo de omisiones</div><div>${esc(e.omisiones)}</div></div>
                    ${valTxt ? `<div><div class="manual-section-title">Estatus de validación</div><div>${esc(valTxt)}</div></div>` : ''}
                    <div><div class="manual-section-title">Autoría</div><div>${esc(e.autor)}</div></div>
                    <div><div class="manual-section-title">Licencia (informativo)</div><div>${esc(e.licencia)}</div></div>
                    <div class="small muted" style="border-top:1px dashed var(--border);padding-top:8px;"><strong>Referencia (APA 7.ª):</strong> ${esc(e.referencia)}</div>
                  </div>
                </details>`;
              }).join('')}</div>
            </div>
          </details>`;
        }).join('')}
      </div>`;
  }

  function renderPackagesTab(state) {
    const API = window.AppAPI;
    const pkgs = API.getScalePackages();
    const cat = (state && state.data && state.data.catalogo) || [];
    const catMap = {};
    cat.forEach(c => { catMap[c.scale_id] = c; });
    const labelOf = sid => (catMap[sid] && catMap[sid].titulo_corto) || sid;

    const pacPkgs = pkgs.filter(p => p.rol !== 'Allegado');
    const infPkgs = pkgs.filter(p => p.rol === 'Allegado');

    const renderGroup = (title, list) => `
      <div class="card">
        <h3 class="card-title" style="margin-bottom:10px;color:var(--primary);">${esc(title)} (${list.length})</h3>
        ${!list.length ? '<p class="small muted">No hay paquetes guardados en esta categoría.</p>' : `
          <div class="pkg-grid">
            ${list.map(pk => `
              <div class="pkg-card">
                <div class="pkg-card-head">
                  <div>
                    <strong class="pkg-card-name">${esc(pk.name)}</strong>
                    <div class="small muted">${(pk.scales || []).length} escala(s)</div>
                  </div>
                  <span class="badge ${pk.rol === 'Allegado' ? 'badge-accent' : 'badge-primary'}">${pk.rol === 'Allegado' ? 'Allegados' : 'Paciente'}</span>
                </div>
                <div class="pkg-chips">
                  ${(pk.scales || []).map(sid => `<span class="pi-count-pill">${esc(labelOf(sid))}</span>`).join('')}
                </div>
                <div class="pkg-actions">
                  <button type="button" class="btn btn-sm btn-primary" data-pkg-edit="${esc(pk.id)}">Editar</button>
                  <button type="button" class="btn btn-sm" data-pkg-dup="${esc(pk.id)}">Duplicar</button>
                  <button type="button" class="btn btn-sm btn-danger" data-pkg-del="${esc(pk.id)}">Eliminar</button>
                </div>
              </div>`).join('')}
          </div>`}
      </div>`;

    return `
      <div class="card">
        <div class="card-header" style="margin-bottom:4px;">
          <div>
            <h3 class="card-title">Paquetes de escalas</h3>
            <p class="card-desc">Baterías guardadas para asignar en un clic desde <strong>Asignar escalas</strong>. Se sincronizan automáticamente en Google Sheets.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-ghost" id="pkg-restore-btn">Restaurar sugeridos</button>
            <button type="button" class="btn btn-sm btn-primary" id="pkg-new-btn">Nuevo paquete</button>
          </div>
        </div>
      </div>
      ${renderGroup('Paquetes para Paciente', pacPkgs)}
      ${renderGroup('Paquetes para Allegados', infPkgs)}`;
  }

  function openPackageEditorModal(state, existingPkg, callbacks) {
    const API = window.AppAPI;
    const cat = (state && state.data && state.data.catalogo) || [];
    let rol = existingPkg ? (existingPkg.rol || 'Paciente') : 'Paciente';
    let nameVal = existingPkg ? existingPkg.name : '';
    const checkedMap = {};
    if (existingPkg && Array.isArray(existingPkg.scales)) {
      existingPkg.scales.forEach(s => { checkedMap[s] = true; });
    }

    const _mWrap = window.AppRegistry.createModal({}); const modal = _mWrap.el;

    const grpRank = g => {
      const i = GROUPS_ORDER.indexOf(g);
      return i === -1 ? 99 : i;
    };

    function renderModal() {
      const filtered = cat.filter(c => c.rol_destinatario === rol);
      const groupSet = new Set();
      filtered.forEach(c => groupSet.add(c.grupo || 'Otras'));
      const groups = Array.from(groupSet).sort((a, b) => grpRank(a) - grpRank(b) || a.localeCompare(b, 'es'));

      modal.innerHTML = `
        <div class="modal-card modal-card-sticky-foot" style="max-width:620px;">
          <div class="modal-sticky-head">
            <div class="card-header" style="margin-bottom:0;">
              <h3 class="card-title">${existingPkg ? 'Editar paquete de escalas' : 'Nuevo paquete de escalas'}</h3>
              <button type="button" class="btn btn-sm btn-ghost" id="pk-x">✕</button>
            </div>
          </div>
          <div class="modal-scroll-body">
            <div class="form-grid">
              <div class="field"><label>Nombre del paquete *</label><input type="text" id="pk-name" class="input" value="${esc(nameVal)}" placeholder="Ej.: Evaluación ánimo + sueño"></div>
              <div class="field"><label>Destinatario</label><select id="pk-rol" class="select"><option value="Paciente" ${rol === 'Paciente' ? 'selected' : ''}>Paciente</option><option value="Allegado" ${rol === 'Allegado' ? 'selected' : ''}>Allegados</option></select></div>
            </div>
            <div class="field" style="margin-bottom:10px;"><input type="search" id="pk-search" class="input" placeholder="Buscar escala..." autocomplete="off"></div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${groups.map(g => {
                const items = filtered.filter(c => (c.grupo || 'Otras') === g);
                const selCnt = items.filter(c => !!checkedMap[c.scale_id]).length;
                const dispTitle = GROUP_DISPLAY_TITLE[g] || g;
                return `<details class="assign-group-acc" ${selCnt > 0 ? 'open' : ''}>
                  <summary>
                    <span>${esc(dispTitle)} <span class="small muted">(${items.length})</span></span>
                    <span class="assign-group-badge ${selCnt > 0 ? '' : 'hidden'}" data-pk-gcnt="${esc(g)}">${selCnt} seleccionadas</span>
                  </summary>
                  <div class="assign-group-body">
                    ${items.map(c => {
                      const sTxt = (c.titulo_corto + ' ' + c.titulo + ' ' + dispTitle).toLowerCase();
                      return `<label class="scale-check-item" data-pk-search="${esc(sTxt)}"><input type="checkbox" name="pk-scale" value="${esc(c.scale_id)}" ${checkedMap[c.scale_id] ? 'checked' : ''}><div><strong>${esc(c.titulo_corto)}</strong><div class="small muted">${esc(c.titulo)}</div></div></label>`;
                    }).join('')}
                  </div>
                </details>`;
              }).join('')}
            </div>
            <p id="pk-err" class="small" style="color:var(--alert-text);margin-top:8px;"></p>
          </div>
          <div class="modal-sticky-foot">
            <span class="small muted" id="pk-total" style="margin-right:auto;align-self:center;">0 seleccionada(s)</span>
            <button type="button" class="btn" id="pk-cancel">Cancelar</button>
            <button type="button" class="btn btn-primary" id="pk-save">Guardar paquete</button>
          </div>
        </div>`;

      const updCount = () => {
        const tot = Object.keys(checkedMap).filter(k => checkedMap[k]).length;
        const el = modal.querySelector('#pk-total'); if (el) el.textContent = `${tot} seleccionada(s)`;
        groups.forEach(g => {
          const items = filtered.filter(c => (c.grupo || 'Otras') === g);
          const cnt = items.filter(c => !!checkedMap[c.scale_id]).length;
          const b = modal.querySelector(`[data-pk-gcnt="${CSS.escape ? CSS.escape(g) : g.replace(/"/g, '\"')}"]`);
          if (b) { b.textContent = `${cnt} seleccionadas`; b.classList.toggle('hidden', cnt === 0); }
        });
      };
      updCount();

      modal.querySelector('#pk-x').addEventListener('click', () => _mWrap.close());
      modal.querySelector('#pk-cancel').addEventListener('click', () => _mWrap.close());
      modal.querySelector('#pk-name').addEventListener('input', e => { nameVal = e.target.value; });
      modal.querySelector('#pk-rol').addEventListener('change', e => {
        rol = e.target.value;
        Object.keys(checkedMap).forEach(k => delete checkedMap[k]);
        renderModal();
      });
      modal.querySelectorAll('input[name="pk-scale"]').forEach(cb => cb.addEventListener('change', () => {
        checkedMap[cb.value] = cb.checked;
        updCount();
      }));
      const sInp = modal.querySelector('#pk-search');
      if (sInp) sInp.addEventListener('input', () => {
        const q = sInp.value.trim().toLowerCase();
        modal.querySelectorAll('.assign-group-acc').forEach(det => {
          const labels = Array.from(det.querySelectorAll('.scale-check-item'));
          let any = false;
          labels.forEach(l => { const ok = !q || l.getAttribute('data-pk-search').indexOf(q) !== -1; l.style.display = ok ? '' : 'none'; if (ok) any = true; });
          det.style.display = any ? '' : 'none';
          if (q && any) det.open = true;
        });
      });

      modal.querySelector('#pk-save').addEventListener('click', async ev => {
        const cleanName = nameVal.trim();
        const scales = Object.keys(checkedMap).filter(k => checkedMap[k]);
        const errEl = modal.querySelector('#pk-err');
        if (!cleanName) { errEl.textContent = 'Ingresá un nombre para el paquete.'; return; }
        if (!scales.length) { errEl.textContent = 'Seleccioná al menos una escala.'; return; }
        ev.target.disabled = true; ev.target.textContent = 'Guardando...';
        const curPkgs = API.getScalePackages().slice();
        if (existingPkg) {
          const idx = curPkgs.findIndex(x => x.id === existingPkg.id);
          if (idx >= 0) curPkgs[idx] = { ...curPkgs[idx], name: cleanName, rol, scales };
          else curPkgs.push({ id: existingPkg.id, name: cleanName, rol, scales });
        } else {
          curPkgs.push({ id: 'pkg_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6), name: cleanName, rol, scales });
        }
        const nextCfg = API.saveReportConfigLocal({ scalePackages: curPkgs });
        try {
          await API.clinicianSaveReportConfig(nextCfg);
          if (state && state.data) state.data.report_config = nextCfg;
          if (callbacks && callbacks.showToast) callbacks.showToast('Paquete guardado y sincronizado.');
        } catch (e) {
          if (callbacks && callbacks.showToast) callbacks.showToast('Paquete guardado localmente.');
        }
        _mWrap.close();
        if (callbacks && callbacks.rerender) callbacks.rerender();
      });
    }

    renderModal();
  }

  function renderLanguageVariantTab() {
    const API = window.AppAPI, R = window.AppRegistry;
    const langVar = (API.getReportConfig().languageVariant === 'estandar') ? 'estandar' : 'rioplatense';
    const meta = (R && R.SCALES_META) || [];
    const byVal = {
      validacion_local: meta.filter(m => m.validation === 'validacion_local'),
      estandar_espanol: meta.filter(m => m.validation === 'estandar_espanol'),
      adaptacion_local: meta.filter(m => m.validation === 'adaptacion_local')
    };
    return `
      <div class="settings-grid">
        <section class="card" style="grid-column: 1 / -1;">
          <h3 class="card-title">Variante lingüística predeterminada (vista paciente)</h3>
          <p class="card-desc">Define la variante predeterminada al generar nuevos enlaces (también podés elegirla puntualmente al asignar cada enlace). En <strong>Español estándar</strong> se entregan redacciones estándar en español y tuteo neutro; en <strong>Español rioplatense</strong> se utiliza voseo argentino.</p>
          <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;">
            <button type="button" class="btn ${langVar === 'rioplatense' ? 'btn-primary' : ''}" id="esc-lang-rio" style="flex:1;min-width:200px;">Español rioplatense (voseo)</button>
            <button type="button" class="btn ${langVar === 'estandar' ? 'btn-primary' : ''}" id="esc-lang-est" style="flex:1;min-width:200px;">Español estándar (tuteo neutro)</button>
          </div>
        </section>

        <section class="card" style="grid-column: 1 / -1;">
          <h3 class="card-title">Estatus de validación y traducción de los ${meta.length} instrumentos</h3>
          <p class="card-desc">Esta clasificación se muestra en cada ficha del Manual técnico y genera automáticamente la aclaración metodológica correspondiente al pie de los informes.</p>
          <div class="val-summary-grid" style="margin-top:12px;">
            <div class="val-summary-box">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span class="val-badge val-badge-local">Validación local / hispanohablante</span>
                <strong>${byVal.validacion_local.length}</strong>
              </div>
              <p class="small muted" style="margin:0;line-height:1.45;">${byVal.validacion_local.map(m => esc(m.name.split(' (')[0])).join(' · ')}</p>
            </div>
            <div class="val-summary-box">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span class="val-badge val-badge-std">Estándar en español (sin baremo argentino)</span>
                <strong>${byVal.estandar_espanol.length}</strong>
              </div>
              <p class="small muted" style="margin:0;line-height:1.45;">${byVal.estandar_espanol.map(m => esc(m.name.split(' (')[0])).join(' · ')}</p>
            </div>
            <div class="val-summary-box">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span class="val-badge val-badge-adapt">Traducción / adaptación local no validada</span>
                <strong>${byVal.adaptacion_local.length}</strong>
              </div>
              <p class="small muted" style="margin:0;line-height:1.45;">${byVal.adaptacion_local.map(m => esc(m.name.split(' (')[0])).join(' · ')}</p>
            </div>
          </div>
        </section>
      </div>`;
  }

  function renderPage(state) {
    return `
      <main class="container-wide">
        <div class="card manual-top-card">
          <div class="manual-top-row">
            <div>
              <h2 class="card-title">Escalas</h2>
              <p class="card-desc">Manual técnico (${ENTRIES.length} instrumentos), paquetes guardados y variante lingüística.</p>
            </div>
            <div class="subtabs-bar" role="tablist">
              <button type="button" class="subtab-btn ${activeSubTab === 'manual' ? 'active' : ''}" data-scales-subtab="manual">Manual técnico</button>
              <button type="button" class="subtab-btn ${activeSubTab === 'paquetes' ? 'active' : ''}" data-scales-subtab="paquetes">Paquetes de escalas</button>
              <button type="button" class="subtab-btn ${activeSubTab === 'variante' ? 'active' : ''}" data-scales-subtab="variante">Variante lingüística</button>
            </div>
          </div>
          ${activeSubTab === 'manual' ? `
            <div class="manual-filter-row">
              <input type="search" id="manual-search" class="input" placeholder="Buscar escala, dominio, validación o corte..." style="max-width:300px;">
              <div class="subtabs-bar manual-area-pills" id="manual-area-tabs" role="tablist">
                ${AREA_TABS.map(t => `<button type="button" class="subtab-btn ${activeArea === t.id ? 'active' : ''}" data-manual-area="${esc(t.id)}">${esc(t.label)}</button>`).join('')}
              </div>
            </div>` : ''}
        </div>
        ${activeSubTab === 'paquetes' ? renderPackagesTab(state) : (activeSubTab === 'variante' ? renderLanguageVariantTab() : renderManualTab())}
      </main>`;
  }

  function applyManualFilter(userChangedArea) {
    const inp = document.getElementById('manual-search');
    const q = inp ? inp.value.trim().toLowerCase() : '';
    const cards = Array.from(document.querySelectorAll('#manual-groups-wrap .manual-card'));
    cards.forEach(c => {
      const grp = c.getAttribute('data-group');
      const isCons = c.getAttribute('data-consult') === '1';
      const areaOk = activeArea === 'todas' || (activeArea === 'consulta' ? isCons : grp === activeArea);
      const qOk = !q || c.getAttribute('data-search').indexOf(q) !== -1;
      const ok = areaOk && qOk;
      c.style.display = ok ? '' : 'none';
      if (!ok) c.open = false;
    });
    document.querySelectorAll('.manual-group-section').forEach(sec => {
      const visCount = Array.from(sec.querySelectorAll('.manual-card')).filter(c => c.style.display !== 'none').length;
      sec.style.display = visCount > 0 ? '' : 'none';
      const meta = sec.querySelector('[data-group-meta]');
      if (meta) meta.textContent = `${visCount} instrumento(s)`;
      if (visCount > 0) {
        if (q || activeArea !== 'todas') {
          sec.open = true;
        } else if (userChangedArea) {
          sec.open = false;
        }
      } else {
        sec.open = false;
      }
    });
  }

  function bindEvents(state, callbacks) {
    const API = window.AppAPI;
    document.querySelectorAll('[data-scales-subtab]').forEach(btn => btn.addEventListener('click', () => {
      activeSubTab = btn.getAttribute('data-scales-subtab');
      if (callbacks && callbacks.rerender) callbacks.rerender();
    }));

    if (activeSubTab === 'manual') {
      const cards = Array.from(document.querySelectorAll('#manual-groups-wrap .manual-card'));
      cards.forEach(card => {
        card.addEventListener('toggle', () => {
          if (!card.open) return;
          cards.forEach(other => { if (other !== card && other.open) other.open = false; });
        });
      });

      document.querySelectorAll('[data-manual-area]').forEach(btn => btn.addEventListener('click', () => {
        activeArea = btn.getAttribute('data-manual-area');
        document.querySelectorAll('[data-manual-area]').forEach(b => b.classList.toggle('active', b === btn));
        applyManualFilter(true);
      }));

      const inp = document.getElementById('manual-search');
      if (inp) inp.addEventListener('input', () => applyManualFilter(false));
      applyManualFilter(true);
      return;
    }

    if (activeSubTab === 'variante') {
      const saveLang = async val => {
        const nextCfg = API.saveReportConfigLocal({ languageVariant: val });
        if (state && state.data) state.data.report_config = nextCfg;
        try { await API.clinicianSaveReportConfig(nextCfg); if (callbacks && callbacks.showToast) callbacks.showToast(val === 'estandar' ? 'Variante predeterminada: Español estándar.' : 'Variante predeterminada: Español rioplatense.'); }
        catch (e) { if (callbacks && callbacks.showToast) callbacks.showToast('Variante guardada en este dispositivo.'); }
        if (callbacks && callbacks.rerender) callbacks.rerender();
      };
      const bRio = document.getElementById('esc-lang-rio'), bEst = document.getElementById('esc-lang-est');
      if (bRio) bRio.addEventListener('click', () => saveLang('rioplatense'));
      if (bEst) bEst.addEventListener('click', () => saveLang('estandar'));
      return;
    }

    // Paquetes de escalas
    const bNew = document.getElementById('pkg-new-btn');
    if (bNew) bNew.addEventListener('click', () => openPackageEditorModal(state, null, callbacks));

    const bRest = document.getElementById('pkg-restore-btn');
    if (bRest) bRest.addEventListener('click', async () => {
      if (!confirm('¿Restaurar los paquetes sugeridos? Se agregarán los que faltan sin borrar tus paquetes personalizados.')) return;
      const cur = API.getScalePackages().slice();
      const ids = new Set(cur.map(x => x.id));
      API.DEFAULT_SCALE_PACKAGES.forEach(dp => { if (!ids.has(dp.id)) cur.push({ ...dp, scales: dp.scales.slice() }); });
      const nextCfg = API.saveReportConfigLocal({ scalePackages: cur });
      try { await API.clinicianSaveReportConfig(nextCfg); if (state && state.data) state.data.report_config = nextCfg; } catch (e) {}
      if (callbacks && callbacks.showToast) callbacks.showToast('Paquetes sugeridos restaurados.');
      if (callbacks && callbacks.rerender) callbacks.rerender();
    });

    document.querySelectorAll('[data-pkg-edit]').forEach(btn => btn.addEventListener('click', () => {
      const pk = API.getScalePackages().find(x => x.id === btn.getAttribute('data-pkg-edit'));
      if (pk) openPackageEditorModal(state, pk, callbacks);
    }));

    document.querySelectorAll('[data-pkg-dup]').forEach(btn => btn.addEventListener('click', async () => {
      const cur = API.getScalePackages().slice();
      const orig = cur.find(x => x.id === btn.getAttribute('data-pkg-dup'));
      if (!orig) return;
      cur.push({ id: 'pkg_' + Date.now().toString(36), name: orig.name + ' (copia)', rol: orig.rol, scales: (orig.scales || []).slice() });
      const nextCfg = API.saveReportConfigLocal({ scalePackages: cur });
      try { await API.clinicianSaveReportConfig(nextCfg); if (state && state.data) state.data.report_config = nextCfg; } catch (e) {}
      if (callbacks && callbacks.showToast) callbacks.showToast('Paquete duplicado.');
      if (callbacks && callbacks.rerender) callbacks.rerender();
    }));

    document.querySelectorAll('[data-pkg-del]').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este paquete de escalas?')) return;
      const id = btn.getAttribute('data-pkg-del');
      const cur = API.getScalePackages().filter(x => x.id !== id);
      const nextCfg = API.saveReportConfigLocal({ scalePackages: cur });
      try { await API.clinicianSaveReportConfig(nextCfg); if (state && state.data) state.data.report_config = nextCfg; } catch (e) {}
      if (callbacks && callbacks.showToast) callbacks.showToast('Paquete eliminado.');
      if (callbacks && callbacks.rerender) callbacks.rerender();
    }));
  }

  return { ENTRIES, CARD_META, GROUPS_ORDER, GROUP_DISPLAY_TITLE, showHelpModal, renderPage, bindEvents };
})();
