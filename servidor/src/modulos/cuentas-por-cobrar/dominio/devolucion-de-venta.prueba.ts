import { describe, expect, it } from 'vitest';
import { montoDeLaParte, planearDevolucion, type LineaVendida } from './devolucion-de-venta.js';
import { destinoDelSobrante, pideSegundaPersona, repartirEntreDeudaYSobrante } from './dinero-de-una-devolucion.js';
import { CantidadMayorQueLoPorDevolver, FaltaElRepartoPorLote } from './errores-de-devolucion-de-venta.js';

const linea = (cambios: Partial<LineaVendida> = {}): LineaVendida => ({
  lineaId: 'l1',
  lineaDeComboId: null,
  descripcion: 'Maíz',
  tipo: 'bien',
  cantidad: 100_000,
  totalCentavos: 112_000,
  claseFiscal: 'gravada',
  conceptoDeIngresoId: 'c1',
  estadoDeDescarga: 'hecha',
  devueltaCantidad: 0,
  devueltaCentavos: 0,
  salidas: [{ movimientoId: 'm1', loteId: null, loteCodigo: null, cantidad: 100_000, devuelta: 0 }],
  ...cambios,
});

const dosLotes = () =>
  linea({
    salidas: [
      { movimientoId: 'a', loteId: 'A', loteCodigo: 'L-1', cantidad: 60_000, devuelta: 0 },
      { movimientoId: 'b', loteId: 'B', loteCodigo: 'L-2', cantidad: 40_000, devuelta: 0 },
    ],
  });

describe('devolución de parte de una venta', () => {
  it('el monto es la parte de lo cobrado y lo acumulado cierra sin centavos sueltos (33.33, 33.34, 33.33)', () => {
    const tres = linea({ cantidad: 30_000, totalCentavos: 10_000 });
    const primera = montoDeLaParte(tres, 10_000);
    const segunda = montoDeLaParte({ ...tres, devueltaCantidad: 10_000, devueltaCentavos: primera }, 10_000);
    const resto = { devueltaCantidad: 20_000, devueltaCentavos: primera + segunda };
    const tercera = montoDeLaParte({ ...tres, ...resto }, 10_000);

    expect([primera, segunda, tercera]).toEqual([3333, 3334, 3333]);
  });

  it('vuelven 3 de 10: Q336.00 y sale del kardex la misma cantidad', () => {
    const [fila] = planearDevolucion([linea()], [{ lineaId: 'l1', cantidad: '3' }]);

    expect(fila).toMatchObject({ montoCentavos: 33_600, cantidadBase: 30_000, movimientoDeSalidaId: 'm1' });
  });

  it('nunca más de lo que queda por devolver', () => {
    const vendida = linea({ devueltaCantidad: 50_000, devueltaCentavos: 56_000 });

    expect(() => planearDevolucion([vendida], [{ lineaId: 'l1', cantidad: '6' }])).toThrow(
      CantidadMayorQueLoPorDevolver,
    );
  });

  it('con varios lotes hay que decir cuánto de cada uno, y no más de lo que salió', () => {
    const pedir = (lotes?: { movimientoDeSalidaId: string; cantidad: string }[]) =>
      planearDevolucion([dosLotes()], [{ lineaId: 'l1', cantidad: '3', lotes }]);

    expect(() => pedir()).toThrow(FaltaElRepartoPorLote);
    const filas = pedir([
      { movimientoDeSalidaId: 'a', cantidad: '1' },
      { movimientoDeSalidaId: 'b', cantidad: '2' },
    ]);
    expect(filas.map((f) => [f.movimientoDeSalidaId, f.cantidadBase, f.montoCentavos])).toEqual([
      ['a', 10_000, 33_600],
      ['b', 20_000, 0],
    ]);
    const siete = [{ movimientoDeSalidaId: 'a', cantidad: '7' }];
    expect(() => planearDevolucion([dosLotes()], [{ lineaId: 'l1', cantidad: '7', lotes: siete }])).toThrow(
      CantidadMayorQueLoPorDevolver,
    );
  });

  it('un combo vuelve entero: el dinero en su fila y el kardex en sus componentes', () => {
    const combo = linea({
      lineaId: 'k',
      tipo: 'combo',
      cantidad: 20_000,
      totalCentavos: 5_000,
      estadoDeDescarga: 'no_aplica',
      salidas: [],
    });
    const parte = linea({ lineaId: 'p', lineaDeComboId: 'k', cantidad: 40_000 });

    const filas = planearDevolucion([combo, parte], [{ lineaId: 'k', cantidad: '1' }]);

    expect(filas.map((f) => [f.lineaId, f.cantidad, f.montoCentavos])).toEqual([
      ['k', 10_000, 2_500],
      ['p', 20_000, 0],
    ]);
    expect(() => planearDevolucion([combo, parte], [{ lineaId: 'k', cantidad: '0.5' }])).toThrow('solo entero');
  });

  it('un combo con un componente por descargar no se devuelve', () => {
    const combo = linea({
      ...{ lineaId: 'k', tipo: 'combo', cantidad: 20_000, totalCentavos: 5_000 },
      ...{ estadoDeDescarga: 'no_aplica', salidas: [] },
    });
    const parte = linea({
      ...{ lineaId: 'p', lineaDeComboId: 'k', descripcion: 'Saco', cantidad: 40_000 },
      ...{ estadoDeDescarga: 'pendiente', salidas: [] },
    });

    expect(() => planearDevolucion([combo, parte], [{ lineaId: 'k', cantidad: '1' }])).toThrow(
      '«Saco» está por descargar',
    );
  });

  it('primero baja lo que se debe de la venta', () => {
    expect(repartirEntreDeudaYSobrante(33_600, 12_000)).toEqual({ aLaDeuda: 12_000, sobrante: 21_600 });
    expect(repartirEntreDeudaYSobrante(33_600, 112_000)).toEqual({ aLaDeuda: 33_600, sobrante: 0 });
  });

  it('el destino del sobrante no se marca solo, salvo que haya una sola salida', () => {
    expect(destinoDelSobrante(100, null, { entregar: true, aFavor: true })).toBe('falta');
    expect(destinoDelSobrante(100, null, { entregar: true, aFavor: false })).toBe('entregar');
    expect(destinoDelSobrante(100, 'a_favor', { entregar: true, aFavor: false })).toBe('no_posible');
    expect(destinoDelSobrante(0, 'entregar', { entregar: true, aFavor: true })).toBeNull();
  });

  it('pide otra persona por lo acumulado, por el plazo vencido o por otro medio', () => {
    const base = {
      acumuladoCentavos: 500,
      umbralCentavos: 1_000,
      diasParaAceptar: null,
      fechaDeLaVenta: '2026-01-01',
      hoy: '2026-03-01',
      otroMedio: false,
    };

    expect(pideSegundaPersona(base)).toBe(false);
    expect(pideSegundaPersona({ ...base, acumuladoCentavos: 1_001 })).toBe(true);
    expect(pideSegundaPersona({ ...base, diasParaAceptar: 30 })).toBe(true);
    expect(pideSegundaPersona({ ...base, otroMedio: true })).toBe(true);
    expect(pideSegundaPersona({ ...base, umbralCentavos: 0 })).toBe(true);
  });
});
