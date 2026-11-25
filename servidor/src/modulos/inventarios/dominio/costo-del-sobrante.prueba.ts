import { describe, expect, it } from 'vitest';
import { costoDelSobrante, estadoDelArticuloAntesDe, posicionDeUnSobrante } from './costo-del-sobrante.js';
import { CostoManualRequerido } from './costeo/errores.js';
import type { MovimientoDelKardex } from './costeo/movimientos-del-kardex.js';
import type { EntradaParaSobrante } from './costeo/ultima-entrada.js';

const movimiento = (cambios: Partial<MovimientoDelKardex>): MovimientoDelKardex => ({
  id: 'm',
  documentoId: 'd',
  articuloId: 'a1',
  bodegaId: 'b1',
  loteId: null,
  fecha: '2026-09-01',
  secuencia: 1,
  tipo: 'entrada',
  cantidad: 1_000_000n,
  costoTotal: 20_000n,
  costoUnitario: 2_000_000n,
  costoDelMetodo: false,
  saldoCantidad: 1_000_000n,
  saldoValor: 20_000n,
  montoAResultados: 0n,
  ...cambios,
});

const entrada = (cambios: Partial<EntradaParaSobrante> = {}): EntradaParaSobrante => ({
  fecha: '2026-09-01',
  secuencia: 1,
  origen: 'recepcion',
  cantidad: 1_000_000n,
  costoTotal: 20_000n,
  repartos: 0n,
  ...cambios,
});

const base = {
  fecha: '2026-09-10',
  cantidad: 100_000n,
  movimientos: [movimiento({})],
  entradas: [entrada()],
  costoManual: null,
};

describe('estadoDelArticuloAntesDe', () => {
  it('toma el saldo del último movimiento anterior a la posición del sobrante', () => {
    const movimientos = [
      movimiento({ id: 'm1', secuencia: 1, saldoCantidad: 1_000_000n, saldoValor: 20_000n }),
      movimiento({
        id: 'm2',
        secuencia: 2,
        fecha: '2026-09-05',
        tipo: 'salida',
        cantidad: -400_000n,
        saldoCantidad: 600_000n,
        saldoValor: 12_000n,
      }),
      movimiento({
        id: 'm3',
        secuencia: 3,
        fecha: '2026-09-10',
        tipo: 'salida',
        cantidad: -100_000n,
        saldoCantidad: 500_000n,
        saldoValor: 10_000n,
      }),
    ];

    expect(estadoDelArticuloAntesDe(movimientos, posicionDeUnSobrante('2026-09-10'))).toEqual({
      cantidad: 600_000n,
      valor: 12_000n,
    });
  });

  it('sin movimientos anteriores el artículo está en cero', () => {
    expect(estadoDelArticuloAntesDe([], posicionDeUnSobrante('2026-09-10'))).toEqual({ cantidad: 0n, valor: 0n });
  });
});

describe('costoDelSobrante (V-5)', () => {
  it('con promedio y existencia entra al promedio vigente', () => {
    expect(costoDelSobrante({ ...base, metodo: 'promedio_ponderado' })).toBe(2000n);
  });

  it('con PEPS entra al costo ajustado de la última entrada con costo real, con sus repartos', () => {
    const entradas = [entrada({ costoTotal: 20_000n, repartos: 5_000n })];

    expect(costoDelSobrante({ ...base, metodo: 'peps', entradas })).toBe(2500n);
  });

  it('con promedio y sin existencia usa también la última entrada con costo real', () => {
    const movimientos = [movimiento({ saldoCantidad: 0n, saldoValor: 0n })];

    expect(costoDelSobrante({ ...base, metodo: 'promedio_ponderado', movimientos })).toBe(2000n);
  });

  it('no cuentan los sobrantes, los errores de registro ni la donación a costo cero', () => {
    const entradas = [
      entrada({ secuencia: 1, costoTotal: 20_000n }),
      entrada({ secuencia: 2, origen: 'sobrante', costoTotal: 90_000n }),
      entrada({ secuencia: 3, origen: 'error_de_registro', costoTotal: 90_000n }),
      entrada({ secuencia: 4, origen: 'donacion', costoTotal: 0n }),
    ];

    expect(costoDelSobrante({ ...base, metodo: 'peps', entradas })).toBe(2000n);
  });

  it('sin ninguna entrada con costo real pide el costo a mano, y con él lo usa', () => {
    const sinReferencia = { ...base, metodo: 'peps' as const, entradas: [] };

    expect(() => costoDelSobrante(sinReferencia)).toThrow(CostoManualRequerido);
    expect(costoDelSobrante({ ...sinReferencia, costoManual: 777n })).toBe(777n);
  });

  it('prefiere la referencia del método al costo escrito', () => {
    expect(costoDelSobrante({ ...base, metodo: 'promedio_ponderado', costoManual: 777n })).toBe(2000n);
  });
});
