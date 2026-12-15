/**
 * Escalas Clínicas — Manual de Escalas (25 instrumentos) y Ventanas de Ayuda (?) (v1.3.0)
 * - Puntos de corte presentados con cada rango en una línea independiente.
 * - Licencia mostrada únicamente como texto simple al desplegar la ficha (sin etiquetas de color ni filtro).
 * - Apertura exclusiva tipo acordeón: abrir una escala cierra automáticamente las demás.
 * - Ventanas de ayuda (?) con botón "Cerrar".
 */
window.ManualUI = (function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function renderCutoffLines(cortes) {
    const arr = Array.isArray(cortes) ? cortes : String(cortes || '').split(/\s*·\s*/).filter(Boolean);
    return `<div class="cutoff-lines">${arr.map(line => `<div class="cutoff-line">${esc(line)}</div>`).join('')}</div>`;
  }

  const ENTRIES = [
    // TDAH y CDS
    {
      key: 'asrs_v11', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'ASRS v1.1 — Escala de Autorreporte de TDAH (OMS)',
      modalidad: 'Autorreporte (18 ítems: Parte A 6 + Parte B 12 · últimos 6 meses)', autor: 'Kessler et al. / OMS (2005)',
      licencia: 'Uso libre — acceso clínico y académico gratuito con atribución a la Organización Mundial de la Salud (OMS).',
      estructura: '18 ítems en escala 0–4. La Parte A (ítems 1–6) posee zonas sombreadas oficiales (ítems 1–3 ≥2; ítems 4–6 ≥3).',
      cortes: ['Parte A <3 en zona sombreada: Tamizaje negativo', 'Parte A = 3 (o total ≥36): Subsindrómico / valorar clínica', 'Parte A ≥4/6 en zona sombreada: Tamizaje positivo para TDAH en adultos'],
      fortalezas: 'Breve, libre, validada internacionalmente y excelente puerta de entrada para tamizaje inicial.',
      limitaciones: 'No evalúa edad de inicio infantil ni descarta comorbilidades.',
      omisiones: 'Calcula el conteo sobre los ítems respondidos e informa omisiones.',
      referencia: 'Kessler, R. C., et al. (2005). Psychological Medicine, 35(2), 245–256.'
    },
    {
      key: 'baars_infancia', grupo: 'TDAH y Desconexión Cognitiva', titulo: 'BAARS-IV Infancia — Retrospectivo (5 a 12 años)',
      modalidad: 'Autorreporte y Allegado (18 ítems + ámbitos)', autor: 'Russell A. Barkley (2011)',
      licencia: 'Con licencia editorial paga (The Guilford Press, copyright Barkley 2011). No redistribuir a terceros sin licencia.',
      estructura: '18 ítems DSM (1–9 Inatención; 10–18 Hiperactividad-Impulsividad) escala 1–4 + ámbitos afectados.',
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
      estructura: '1–9 Inatención, 10–14 Hiperactividad, 15–18 Impulsividad (10–18 H/I) y 19–27 SCT/CDS (1–4) + edad de inicio y ámbitos.',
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
      estructura: '89 ítems (1–4) en 5 dimensiones: Gestión del Tiempo, Organización y Resolución de Problemas, Autocontrol, Automotivación y Autorregulación Emocional.',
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
      estructura: '16 ítems 0–3 (total 48). Núcleo discriminante de 10 ítems CDS (ítems 3, 4, 5, 7, 8, 9, 10, 12, 13 y 15; rango 0–30).',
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
      estructura: 'Partes 1 (A1–A9), 2 (H/I 1–9), 3 (Inicio y disfunción en 5 áreas) + Formulario DSM-5.',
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
      estructura: '14 ítems en escala temporal 0–3 (ítem 6 invertido; rango 0–42) en 3 subescalas: Mentalización, Ansiedad social y Reactividad sensorial.',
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
      estructura: '50 afirmaciones (4 opciones) con puntuación dicotómica 0/1 en 5 subescalas de 10 ítems: Habilidades sociales, Cambio atencional, Atención al detalle, Comunicación e Imaginación.',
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
      estructura: '80 ítems (17 normativos invertidos; rango 0–240) en 4 dominios: Relación social (corte ≥31), Intereses circunscriptos (≥15), Lenguaje (≥4) y Sensorio-motor (≥16).',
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
      estructura: '25 ítems Likert 1–7 (5 invertidos; rango 25–175) en 3 subescalas: Compensación (9 ítems), Enmascaramiento (8 ítems) y Asimilación (8 ítems).',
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
      estructura: '13 síntomas vitales + concurrencia (P2) + impacto (P3) + antecedentes familiares (P4) + diagnóstico previo (P5).',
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
      estructura: '32 ítems Sí/No con Factor 1 (Activo/Eufórico, 18 ítems) y Factor 2 (Irritable/Toma de riesgos, 8 ítems).',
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
      estructura: '5 dominios (0–20 c/u): Episodio, Edad de inicio, Curso, Respuesta a tratamiento y Antecedentes familiares.',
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
      cortes: ['0–6: Normal / Remisión', '7–19: Depresión leve', '20–34: Depresión moderada', '≥35: Depresión grave', 'Ítem 10 ≥2: Alerta de riesgo suicida'],
      fortalezas: 'Alta sensibilidad al cambio farmacológico y menor sesgo somático.',
      limitaciones: 'No evalúa síntomas depresivos atípicos (hipersomnia, hiperfagia).',
      omisiones: 'Evaluar los 10 ítems durante la entrevista.',
      referencia: 'Montgomery, S. A., & Åsberg, M. (1979). British Journal of Psychiatry, 134(4), 382–389.'
    },
    {
      key: 'cssrs', grupo: 'Depresión', titulo: 'C-SSRS — Escala Columbia de Ideación Suicida (Screener)',
      modalidad: 'Heteroadministrada en consulta (6 preguntas)', autor: 'Posner et al. (2011)',
      licencia: 'Requiere registro / acuerdo para integración en software comercial (uso clínico gratuito vía Columbia Lighthouse Project).',
      estructura: '5 preguntas de ideación (último mes; si P2=No se saltean P3–P5) + pregunta 6 de conducta suicida (vida / últimos 3 meses).',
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
      key: 'isi', grupo: 'Sueño', titulo: 'ISI — Índice de Gravedad del Insomnio',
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
      key: 'pcl5', grupo: 'Tamizajes diferenciales', titulo: 'PCL-5 — Lista de Verificación de TEPT para el DSM-5',
      modalidad: 'Autorreporte (20 ítems · último mes)', autor: 'Weathers, Litz, Keane, Palmieri, Marx & Schnurr (2013)',
      licencia: 'Uso libre — dominio público (National Center for PTSD, Departamento de Asuntos de Veteranos de EE. UU.).',
      estructura: '20 ítems 0–4 (rango 0–80) agrupados en los 4 clusters DSM-5: B Intrusión (1–5), C Evitación (6–7), D Cogniciones/Ánimo (8–14) y E Hiperactivación (15–20).',
      cortes: ['0–19: Negativo', '20–32: Subsindrómico', '≥33/80: Tamizaje positivo / diagnóstico provisional de TEPT', 'Regla DSM-5 por clusters (ítem ≥2 = presente): B≥1, C≥1, D≥2 y E≥2'],
      fortalezas: 'Estándar de referencia para tamizaje y seguimiento longitudinal de síntomas postraumáticos (cambio ≥10 pts = variación clínicamente significativa).',
      limitaciones: 'Requiere verificar previamente la exposición a un evento traumático (Criterio A) en consulta.',
      omisiones: 'Informa ítems respondidos y aplica criterio de clusters sobre respuestas válidas.',
      referencia: 'Weathers, F. W., et al. (2013). The PTSD Checklist for DSM-5 (PCL-5). National Center for PTSD.'
    },
    {
      key: 'audit', grupo: 'Tamizajes diferenciales', titulo: 'AUDIT — Test de Identificación de Trastornos por Consumo de Alcohol (OMS)',
      modalidad: 'Autorreporte (10 ítems · último año)', autor: 'Saunders et al. (1993) / Babor et al. — OMS (2001)',
      licencia: 'Uso libre — instrumento de acceso público desarrollado por la Organización Mundial de la Salud (OMS).',
      estructura: '10 ítems (ítems 1–8 puntuados 0–4; ítems 9–10 puntuados 0, 2 o 4; rango 0–40). Incluye subíndice breve AUDIT-C (ítems 1–3; rango 0–12).',
      cortes: ['0–7 (Zona I): Consumo de bajo riesgo', '8–15 (Zona II): Consumo de riesgo (consejo breve / monitoreo)', '16–19 (Zona III): Consumo perjudicial', '≥20 (Zona IV): Probable dependencia al alcohol (evaluación diagnóstica completa)'],
      fortalezas: 'Estándar internacional de la OMS; fundamental en comorbilidad con TDAH, trastorno bipolar y depresión.',
      limitaciones: 'Susceptible a subreporte; complementar con anamnesis y marcadores clínicos si corresponde.',
      omisiones: 'Suma los ítems respondidos e informa el subíndice AUDIT-C.',
      referencia: 'Babor, T. F., Higgins-Biddle, J. C., Saunders, J. B., & Monteiro, M. G. (2001). AUDIT: The Alcohol Use Disorders Identification Test (2nd ed.). World Health Organization.'
    }
  ];

  const EXTRA_HELP = {
    contraste_allegado: {
      titulo: 'Comparativa Horizontal — Paciente vs. Allegados',
      cortes: ['Barras horizontales por dimensión mostrando al Paciente y a todos los allegados identificados por su vínculo real.', 'Permite detectar concordancias o discrepancias contextuales (hogar, pareja, familia de origen).'],
      fortalezas: 'No recorta nombres de dimensiones y escala limpiamente hasta 4 o más allegados.',
      limitaciones: 'Según la guía DIVA-5, el juicio clínico pondera siempre el contexto y la etapa de conocimiento de cada informante.'
    }
  };

  function showHelpModal(key) {
    const entry = ENTRIES.find(e => e.key === key) || EXTRA_HELP[key]; if (!entry) return;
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
          <div><div class="manual-section-title">Puntos de corte</div>${renderCutoffLines(entry.cortes)}</div>
          ${entry.estructura ? `<div><div class="manual-section-title">Estructura</div><div>${esc(entry.estructura)}</div></div>` : ''}
          ${entry.fortalezas ? `<div><div class="manual-section-title">Puntos fuertes</div><div>${esc(entry.fortalezas)}</div></div>` : ''}
          ${entry.limitaciones ? `<div><div class="manual-section-title">Limitaciones y sesgos</div><div>${esc(entry.limitaciones)}</div></div>` : ''}
          ${entry.licencia ? `<div><div class="manual-section-title">Licencia (informativo)</div><div>${esc(entry.licencia)}</div></div>` : ''}
          ${entry.referencia ? `<div class="small muted" style="border-top:1px dashed var(--border);padding-top:6px;"><strong>Referencia (APA 7.ª):</strong> ${esc(entry.referencia)}</div>` : ''}
        </div>
        <div class="modal-actions"><button type="button" class="btn btn-primary" id="help-close">Cerrar</button></div>
      </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    modal.querySelector('#help-x').addEventListener('click', () => modal.remove());
    modal.querySelector('#help-close').addEventListener('click', () => modal.remove());
  }

  function renderPage() {
    const groups = ['TDAH y Desconexión Cognitiva', 'Espectro autista (TEA / CEA)', 'Trastorno bipolar', 'Depresión', 'Ansiedad', 'Sueño', 'Tamizajes diferenciales'];
    return `
      <main class="container-wide">
        <div class="card">
          <div class="card-header" style="margin-bottom:0;">
            <div>
              <h2 class="card-title">Manual de Escalas (${ENTRIES.length} instrumentos)</h2>
              <p class="card-desc">Referencia técnica de puntos de corte, estructura y bibliografía. Tocá cualquier escala para desplegar su ficha.</p>
            </div>
            <input type="search" id="manual-search" class="input" placeholder="Buscar escala, síntoma o corte..." style="max-width:260px;">
          </div>
        </div>
        <div id="manual-groups-wrap">
          ${groups.map(g => {
            const list = ENTRIES.filter(e => e.grupo === g);
            return `<section class="card manual-group-section" data-group="${esc(g)}">
              <h3 class="card-title" style="margin-bottom:12px;color:var(--primary);">${esc(g)}</h3>
              <div class="manual-grid">${list.map(e => {
                const searchStr = (e.titulo + ' ' + (Array.isArray(e.cortes) ? e.cortes.join(' ') : e.cortes) + ' ' + e.fortalezas + ' ' + e.grupo).toLowerCase();
                return `<details class="manual-card" data-search="${esc(searchStr)}">
                  <summary>
                    <div style="min-width:0;">
                      <div>${esc(e.titulo)}</div>
                      <div class="small muted" style="font-weight:400;margin-top:2px;">${esc(e.modalidad)} · ${esc(e.autor)}</div>
                    </div>
                  </summary>
                  <div class="manual-body">
                    <div><div class="manual-section-title">Puntos de corte</div>${renderCutoffLines(e.cortes)}</div>
                    <div><div class="manual-section-title">Estructura</div><div>${esc(e.estructura)}</div></div>
                    <div><div class="manual-section-title">Puntos fuertes</div><div>${esc(e.fortalezas)}</div></div>
                    <div><div class="manual-section-title">Limitaciones y sesgos</div><div>${esc(e.limitaciones)}</div></div>
                    <div><div class="manual-section-title">Manejo de omisiones</div><div>${esc(e.omisiones)}</div></div>
                    <div><div class="manual-section-title">Licencia (informativo)</div><div>${esc(e.licencia)}</div></div>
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
    const cards = Array.from(document.querySelectorAll('#manual-groups-wrap .manual-card'));
    // Acordeón exclusivo: abrir una escala cierra automáticamente las abiertas anteriormente
    cards.forEach(card => {
      card.addEventListener('toggle', () => {
        if (!card.open) return;
        cards.forEach(other => { if (other !== card && other.open) other.open = false; });
      });
    });

    const inp = document.getElementById('manual-search');
    if (inp) inp.addEventListener('input', () => {
      const q = inp.value.trim().toLowerCase();
      cards.forEach(c => {
        const ok = !q || c.getAttribute('data-search').indexOf(q) !== -1;
        c.style.display = ok ? '' : 'none';
        if (!ok) c.open = false;
      });
      document.querySelectorAll('.manual-group-section').forEach(s => {
        s.style.display = Array.from(s.querySelectorAll('.manual-card')).some(c => c.style.display !== 'none') ? '' : 'none';
      });
    });
  }

  return { ENTRIES, showHelpModal, renderPage, bindEvents };
})();
