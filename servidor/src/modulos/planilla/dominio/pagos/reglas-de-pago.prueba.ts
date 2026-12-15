import { describe, expect, it } from 'vitest';
import type { ReciboPorPagar } from './datos-de-pago.js';
import { avisosDeArchivoDeBanca, avisosDeBancarizacion, avisosDeCuenta } from './avisos-de-pago.js';
import {
  exigirFechaDePago,
  exigirIdsDeRecibos,
  exigirMotivoDePago,
  exigirPagador,
  exigirReciboPagable,
  totalDeLosRecibos,
} from './reglas-de-pago.js';

const recibo = (cambios: Partial<ReciboPorPagar> = {}): ReciboPorPagar => ({
  reciboId: 'r1',
  planillaId: 'p1',
  estadoDeLaPlanilla: 'aprobada',
  trabajadorId: 't1',
  nombreDelTrabajador: 'Ana López',
  vigente: true,
  estadoDePago: 'pendiente',
  netoCentavos: 150000,
  ...cambios,
});

describe('reglas de pago', () => {
  it('suma los netos de los recibos en centavos', () => {
    expect(totalDeLosRecibos([recibo(), recibo({ netoCentavos: 25050 })])).toBe(175050);
  });

  it('rechaza una lista de recibos vacía o con repetidos', () => {
    expect(() => exigirIdsDeRecibos([])).toThrow();
    expect(() => exigirIdsDeRecibos(['a', 'a'])).toThrow();
    expect(() => exigirIdsDeRecibos(['a', 'b'])).not.toThrow();
  });

  it('solo se paga un recibo vigente, pendiente y de una planilla aprobada', () => {
    expect(() => exigirReciboPagable(recibo())).not.toThrow();
    expect(() => exigirReciboPagable(recibo({ estadoDePago: 'pagado' }))).toThrow(/ya está pagado/);
    expect(() => exigirReciboPagable(recibo({ vigente: false }))).toThrow();
    expect(() => exigirReciboPagable(recibo({ estadoDeLaPlanilla: 'calculada' }))).toThrow();
  });

  it('la fecha del pago no puede ser futura', () => {
    expect(() => exigirFechaDePago('2026-03-10', '2026-03-10')).not.toThrow();
    expect(() => exigirFechaDePago('2026-03-11', '2026-03-10')).toThrow();
    expect(() => exigirFechaDePago('10/03/2026', '2026-03-10')).toThrow();
  });

  it('el motivo y el pagador tienen su largo', () => {
    expect(exigirMotivoDePago('  Se pagó dos veces  ')).toBe('Se pagó dos veces');
    expect(() => exigirMotivoDePago('corto')).toThrow();
    expect(exigirPagador(' Encargada ')).toBe('Encargada');
    expect(() => exigirPagador('ab')).toThrow();
  });
});

describe('avisos de pago', () => {
  const hoy = '2026-06-01';
  const reciente = new Date('2026-05-20T00:00:00Z');
  const antigua = new Date('2025-01-01T00:00:00Z');

  it('avisa de la cuenta cambiada hace poco y de la cuenta repetida', () => {
    const avisos = avisosDeCuenta(
      [
        { nombre: 'Ana', cuentaCambiadaEn: reciente, cuentaRepetida: false },
        { nombre: 'Luis', cuentaCambiadaEn: antigua, cuentaRepetida: true },
        { nombre: 'Rosa', cuentaCambiadaEn: null, cuentaRepetida: false },
      ],
      { hoy, dias: 30 },
    );

    expect(avisos).toEqual([
      { codigo: 'cuenta_reciente', detalle: 'Ana' },
      { codigo: 'cuenta_repetida', detalle: 'Luis' },
    ]);
  });

  it('el archivo de la banca avisa de la cuenta cambiada desde el día del pago y de la repetida', () => {
    const avisos = avisosDeArchivoDeBanca(
      [
        { nombre: 'Ana', cuentaCambiadaEn: new Date('2026-06-02T10:00:00Z'), cuentaRepetida: false },
        { nombre: 'Luis', cuentaCambiadaEn: antigua, cuentaRepetida: true },
        { nombre: 'Rosa', cuentaCambiadaEn: antigua, cuentaRepetida: false },
      ],
      hoy,
    );

    expect(avisos).toEqual([
      { codigo: 'cuenta_cambiada_despues_del_pago', detalle: 'Ana' },
      { codigo: 'cuenta_repetida', detalle: 'Luis' },
    ]);
  });

  it('la bancarización solo avisa con umbral cargado y al llegar a él', () => {
    const recibos = [
      { nombre: 'Ana', montoCentavos: 500000 },
      { nombre: 'Luis', montoCentavos: 100000 },
    ];

    expect(avisosDeBancarizacion(recibos, null)).toEqual([]);
    expect(avisosDeBancarizacion(recibos, 500000)).toEqual([{ codigo: 'bancarizacion_por_recibo', detalle: 'Ana' }]);
  });
});
