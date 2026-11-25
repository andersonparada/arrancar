import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { costosDeDivision, documentadoDelGrupo } from './costos-de-division.js';

const nuevo = {
  costoQueAplicaCentavos: 150000,
  costoQueNoAplicaCentavos: 0,
  acumuladaContableCentavos: 0,
  acumuladaFiscalCentavos: 0,
  valorResidualCentavos: 0,
  baseFiscalCentavos: 150000,
  baseDelPorcentajeCentavos: null,
};

function dividir(documentadoQueSeVaCentavos: number, otro = nuevo, noAplica = 0) {
  return costosDeDivision({
    empresaId: Identificador.nuevo() as never,
    divisionId: 'd',
    activoOrigenId: 'o',
    activoNuevoId: 'n',
    fecha: '2026-11-20',
    nuevo: otro,
    descripcion: 'x',
    documentadoQueSeVa: { aplicaCentavos: documentadoQueSeVaCentavos, noAplicaCentavos: noAplica },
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

  it('lleva también el respaldo de lo que no aplica al libro fiscal', () => {
    const mixto = { ...nuevo, costoQueAplicaCentavos: 30000, costoQueNoAplicaCentavos: 20000 };
    const costos = dividir(30000, mixto, 20000).filter((c) => c.montoCentavos > 0);

    expect(costos.map((c) => [c.aplicaAlLibroFiscal, c.montoCentavos, c.documentoDeSoporte !== null])).toEqual([
      [true, 30000, true],
      [false, 20000, true],
    ]);
  });

  it('reparte lo documentado de cada grupo en proporción a su costo', () => {
    expect(documentadoDelGrupo(60000, { nuevo: 30000, total: 60000 })).toBe(30000);
    expect(documentadoDelGrupo(40000, { nuevo: 20000, total: 40000 })).toBe(20000);
    expect(documentadoDelGrupo(900000, { nuevo: 150000, total: 750000 + 150000 })).toBe(150000);
    expect(documentadoDelGrupo(5, { nuevo: 0, total: 0 })).toBe(0);
  });
});
