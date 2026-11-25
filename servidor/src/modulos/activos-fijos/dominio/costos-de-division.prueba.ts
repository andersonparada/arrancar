import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { costosDeDivision } from './costos-de-division.js';

const nuevo = {
  costoQueAplicaCentavos: 150000,
  costoQueNoAplicaCentavos: 0,
  acumuladaContableCentavos: 0,
  acumuladaFiscalCentavos: 0,
  valorResidualCentavos: 0,
  baseFiscalCentavos: 150000,
  baseDelPorcentajeCentavos: null,
};

function dividir(documentadoQueSeVaCentavos: number) {
  return costosDeDivision({
    empresaId: Identificador.nuevo() as never,
    divisionId: 'd',
    activoOrigenId: 'o',
    activoNuevoId: 'n',
    fecha: '2026-11-20',
    nuevo,
    descripcion: 'x',
    documentadoQueSeVaCentavos,
  }).map((costo) => costo.instantanea());
}

describe('costos de una división', () => {
  it('lleva el respaldo documentado a los dos lados, con su signo', () => {
    const costos = dividir(150000);

    expect(costos.map((c) => [c.claseDeCosto, c.montoCentavos, c.documentoDeSoporte !== null])).toEqual([
      ['division_cedida', -150000, true],
      ['division_recibida', 150000, true],
    ]);
  });

  it('separa lo documentado de lo que no tiene respaldo y no pasa del costo', () => {
    expect(dividir(50000).map((c) => [c.montoCentavos, c.documentoDeSoporte !== null])).toEqual([
      [-50000, true],
      [50000, true],
      [-100000, false],
      [100000, false],
    ]);
    expect(dividir(999999).filter((c) => c.montoCentavos > 0)).toHaveLength(1);
    expect(dividir(0).every((c) => c.documentoDeSoporte === null)).toBe(true);
  });
});
