import { describe, expect, it } from 'vitest';
import { causaDeHoyAlCorregir, fechaDeLaReversa, fechaDelDineroDeLaCompra } from './fechas-del-dinero-de-compras.js';

const dia = (fecha: string, ultimoConteo: string | null = null, mesAbierto = true) => ({
  fecha,
  hoy: '2027-01-15',
  ultimoConteo,
  mesAbierto,
});

describe('la fecha de la salida o la entrada de una compra', () => {
  it.each([
    { caso: 'sin conteo, la real', entrada: dia('2027-01-11'), fecha: '2027-01-11', causa: null },
    { caso: 'el día del conteo, la real', entrada: dia('2027-01-12', '2027-01-12'), fecha: '2027-01-12', causa: null },
    {
      caso: 'antes del último conteo, hoy',
      entrada: dia('2027-01-11', '2027-01-12'),
      ...{ fecha: '2027-01-15', causa: 'dia_contado' },
    },
    {
      caso: 'con el mes cerrado, hoy',
      entrada: dia('2026-12-30', null, false),
      ...{ fecha: '2027-01-15', causa: 'mes_cerrado' },
    },
  ])('$caso', ({ entrada, fecha, causa }) => {
    expect(fechaDelDineroDeLaCompra(entrada)).toEqual({ fecha, causa });
  });

  it('la reversa va con la original si nadie contó desde ese día; contado ese mismo día, con la de hoy', () => {
    expect(fechaDeLaReversa(dia('2027-01-11', '2027-01-10'))).toBe('2027-01-11');
    expect(fechaDeLaReversa(dia('2027-01-11', '2027-01-11'))).toBe('2027-01-15');
    expect(fechaDeLaReversa(dia('2027-01-11', null, false))).toBe('2027-01-15');
  });

  it('al corregir, las dos fechas van juntas: cada una la suya solo sin conteo desde la menor y con meses abiertos', () => {
    const conteo = '2027-01-12';
    const par = (anterior: string, nueva: string) => causaDeHoyAlCorregir([dia(anterior, conteo), dia(nueva, conteo)]);

    expect(par('2027-01-14', '2027-01-13')).toBeNull();
    expect(par('2027-01-12', '2027-01-13')).toBe('dia_contado');
    expect(par('2027-01-14', '2027-01-12')).toBe('dia_contado');
    expect(causaDeHoyAlCorregir([dia('2027-01-14'), dia('2026-12-30', null, false)])).toBe('mes_cerrado');
  });
});
