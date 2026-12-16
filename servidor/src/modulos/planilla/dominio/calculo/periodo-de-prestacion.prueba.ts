import { describe, expect, it } from 'vitest';
import { NATURALEZAS } from '../naturalezas.js';
import {
  asignadoDe,
  codigosDeAviso,
  entradaDeEjemplo,
  reciboDe,
  tramoDe,
  CONDICION_DE_SUELDO,
} from './entrada-de-ejemplo.soporte.js';
import type { Naturaleza } from '../naturalezas.js';

/** Un monto fijo de la condición con la naturaleza de una prestación de ley (como lo pagaba una condición ya existente). */
const prestacionFija = (naturaleza: Naturaleza) =>
  asignadoDe('comision', { valor: '100.00' }, { naturaleza, afectaciones: NATURALEZAS[naturaleza].afectaciones });

const entradaCon = (naturaleza: Naturaleza, periodo = { desde: '2026-03-01', hasta: '2026-03-31' }) =>
  entradaDeEjemplo({
    periodo,
    tramos: [tramoDe(periodo, CONDICION_DE_SUELDO, [asignadoDe('sueldo_ordinario'), prestacionFija(naturaleza)])],
  });

const lineaDe = (naturaleza: Naturaleza, periodo?: { desde: string; hasta: string }) =>
  reciboDe(entradaCon(naturaleza, periodo)).lineas.find((linea) => linea.naturaleza === naturaleza)!;

describe('toda línea de aguinaldo o Bono 14 guarda su período de prestación (§26.6)', () => {
  it('el aguinaldo pagado por condición lleva el 1 de diciembre del período que corría', () => {
    expect(lineaDe('aguinaldo').periodoDePrestacion).toBe('2025-12-01');
  });

  it('el Bono 14 lleva el 1 de julio del período que corría', () => {
    expect(lineaDe('bono_14').periodoDePrestacion).toBe('2025-07-01');
    expect(lineaDe('bono_14', { desde: '2026-07-01', hasta: '2026-07-31' }).periodoDePrestacion).toBe('2026-07-01');
  });

  it('una línea de otra naturaleza no lleva período', () => {
    const recibo = reciboDe(entradaDeEjemplo());
    expect(recibo.lineas.every((linea) => (linea.periodoDePrestacion ?? null) === null)).toBe(true);
  });
});

describe('la planilla ordinaria avisa de la prestación mensualizada', () => {
  it('con aguinaldo o Bono 14 fijo en la condición sale prestacion_mensualizada_riesgo_salarial', () => {
    expect(codigosDeAviso(reciboDe(entradaCon('aguinaldo')))).toContain('prestacion_mensualizada_riesgo_salarial');
    expect(codigosDeAviso(reciboDe(entradaCon('bono_14')))).toContain('prestacion_mensualizada_riesgo_salarial');
  });

  it('sin esas prestaciones no sale', () => {
    expect(codigosDeAviso(reciboDe(entradaDeEjemplo()))).not.toContain('prestacion_mensualizada_riesgo_salarial');
  });
});
