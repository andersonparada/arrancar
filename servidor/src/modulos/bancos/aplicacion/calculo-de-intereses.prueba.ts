import { describe, expect, it } from 'vitest';
import { armarReporteDeIntereses, conEquivalentes } from './calculo-de-intereses.js';
import type { InteresDelReporteDto } from './dto/intereses.dto.js';

const nota = (cambios: Partial<InteresDelReporteDto>): InteresDelReporteDto => {
  const crudo = notaCruda(cambios);
  return conEquivalentes({ ...crudo, netoEnQuetzales: cambios.netoEnQuetzales ?? crudo.neto });
};

const notaCruda = (cambios: Partial<InteresDelReporteDto>): InteresDelReporteDto => ({
  movimientoId: crypto.randomUUID(),
  fecha: '2026-03-31',
  cuentaBancariaId: 'a',
  cuentaBancariaNombre: 'Monetaria',
  numero: 1,
  referencia: null,
  interesBruto: '100.00',
  isrRetenido: '10.00',
  neto: '90.00',
  moneda: 'GTQ',
  tipoDeCambio: '1',
  netoEnQuetzales: '90.00',
  isrConstanciaEnQuetzales: null,
  isrRetenidoEnQuetzales: '10.00',
  isrCalculadoEnQuetzales: '10.00',
  diferenciaDelIsrEnQuetzales: null,
  interesBrutoEnQuetzales: '100.00',
  ...cambios,
});

const filtro = { desde: '2026-01-01', hasta: '2026-12-31' };

describe('ISR de la constancia en quetzales (U-8)', () => {
  const enDolares = { moneda: 'USD', tipoDeCambio: '7.5', neto: '90.00', netoEnQuetzales: '675.00' };

  it('el bruto en quetzales es el neto convertido más el ISR de la constancia y se informa la diferencia', () => {
    const resultado = nota({ ...enDolares, isrConstanciaEnQuetzales: '76.00' });

    expect(resultado).toMatchObject({
      isrRetenidoEnQuetzales: '76.00',
      isrCalculadoEnQuetzales: '75.00',
      diferenciaDelIsrEnQuetzales: '1.00',
      interesBrutoEnQuetzales: '751.00',
    });
  });

  it('sin constancia se calcula al tipo de la nota y no hay diferencia', () => {
    const resultado = nota(enDolares);

    expect(resultado).toMatchObject({
      isrRetenidoEnQuetzales: '75.00',
      diferenciaDelIsrEnQuetzales: null,
      interesBrutoEnQuetzales: '750.00',
    });
  });
});

describe('reporte de intereses', () => {
  it('suma en centavos exactos: 0.10 + 0.20 es 0.30, y el neto es bruto - ISR', () => {
    const notas = [
      nota({ interesBruto: '0.10', isrRetenido: '0.01', neto: '0.09' }),
      nota({ interesBruto: '0.20', isrRetenido: '0.02', neto: '0.18' }),
    ];

    const reporte = armarReporteDeIntereses(notas, { filtro, notasSinDatos: 0 });

    expect(reporte).toMatchObject({ totalDeNotas: 2, interesBruto: '0.30', isrRetenido: '0.03', neto: '0.27' });
  });

  it('agrupa por cuenta, ordenadas por nombre, y arrastra las notas sin datos', () => {
    const notas = [
      nota({ cuentaBancariaId: 'b', cuentaBancariaNombre: 'Ahorro' }),
      nota({ cuentaBancariaId: 'a' }),
      nota({
        cuentaBancariaId: 'b',
        cuentaBancariaNombre: 'Ahorro',
        interesBruto: '50.00',
        isrRetenido: '5.00',
        neto: '45.00',
      }),
    ];

    const reporte = armarReporteDeIntereses(notas, { filtro, notasSinDatos: 2 });

    expect(reporte.notasSinDatos).toBe(2);
    expect(reporte.porCuenta.map((c) => [c.cuentaBancariaNombre, c.cantidad, c.interesBruto, c.isrRetenido])).toEqual([
      ['Ahorro', 2, '150.00', '15.00'],
      ['Monetaria', 1, '100.00', '10.00'],
    ]);
  });

  it('sin notas todo es cero', () => {
    const reporte = armarReporteDeIntereses([], { filtro, notasSinDatos: 0 });

    expect(reporte).toMatchObject({ totalDeNotas: 0, interesBruto: '0.00', isrRetenido: '0.00', neto: '0.00' });
    expect(reporte.cuentaBancariaId).toBeNull();
  });

  describe('con una cuenta en dólares (V-11)', () => {
    const endolares = nota({
      cuentaBancariaId: 'd',
      cuentaBancariaNombre: 'Dólares',
      moneda: 'USD',
      tipoDeCambio: '7.5',
      interesBruto: '100.00',
      isrRetenido: '10.00',
      neto: '90.00',
      netoEnQuetzales: '675.00',
    });

    it('convierte el ISR al tipo de la nota y el bruto es neto más ISR, para que cuadre al centavo', () => {
      expect(endolares).toMatchObject({ isrRetenidoEnQuetzales: '75.00', interesBrutoEnQuetzales: '750.00' });
    });

    it('el total general va en quetzales y cada moneda lleva el suyo en la suya', () => {
      const reporte = armarReporteDeIntereses([nota({}), endolares], { filtro, notasSinDatos: 0 });

      expect(reporte).toMatchObject({ interesBruto: '850.00', isrRetenido: '85.00', neto: '765.00' });
      expect(reporte.porMoneda).toEqual([
        { moneda: 'GTQ', cantidad: 1, interesBruto: '100.00', isrRetenido: '10.00', neto: '90.00' },
        { moneda: 'USD', cantidad: 1, interesBruto: '100.00', isrRetenido: '10.00', neto: '90.00' },
      ]);
      expect(reporte.porCuenta.find((c) => c.moneda === 'USD')).toMatchObject({
        interesBruto: '100.00',
        interesBrutoEnQuetzales: '750.00',
      });
    });
  });
});
