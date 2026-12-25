/**
 * Escalas Clínicas — Motor Normativo Desacoplado (v1.9.1)
 * Preparado para integrar tablas de percentiles oficiales (BAARS-IV, BDEFS-LF, BFIS-LF)
 * por rango etario y baremo (Combinado / Femenino / Masculino) sin alterar scoring.js.
 */
window.AppNorms = (function () {
  'use strict';

  const NORMS_SCHEMA_VERSION = 1;
  const TABLES = {};

  function getAgeBand(age) {
    const a = Number(age);
    if (!Number.isFinite(a) || a < 18) return null;
    if (a <= 39) return '18-39';
    if (a <= 59) return '40-59';
    return '60+';
  }
  function hasNormsFor(scaleId) {
    const base = String(scaleId || '').replace('_allegado', '');
    return !!(TABLES[base] && Object.keys(TABLES[base]).length > 0);
  }
  function lookupNorm(scaleId, subscale, rawScore, age, baremo) {
    const base = String(scaleId || '').replace('_allegado', '');
    const tbl = TABLES[base];
    if (!tbl) return { available: false, percentile: null, band: '', version: NORMS_SCHEMA_VERSION };
    const barKey = tbl[baremo] ? baremo : (tbl.Combinado ? 'Combinado' : null);
    const ageBand = getAgeBand(age);
    if (!barKey || !ageBand || !tbl[barKey][ageBand] || !tbl[barKey][ageBand][subscale]) {
      return { available: false, percentile: null, band: '', version: NORMS_SCHEMA_VERSION };
    }
    const hit = tbl[barKey][ageBand][subscale].find(e => rawScore >= e.min && rawScore <= e.max);
    if (!hit) return { available: false, percentile: null, band: '', version: NORMS_SCHEMA_VERSION };
    return {
      available: true, percentile: hit.pct,
      band: hit.band || (hit.pct >= 98 ? 'Muy elevado (≥P98)' : (hit.pct >= 93 ? 'Clínicamente elevado (≥P93)' : 'Rango normativo')),
      baremoUsed: barKey, ageBand, version: NORMS_SCHEMA_VERSION
    };
  }
  return { NORMS_SCHEMA_VERSION, getAgeBand, hasNormsFor, lookupNorm };
})();
