import { describe, expect, it } from 'vitest';
import { exigirExistencia, type CantidadApartada } from './apartado-por-perdida.js';
import type { MovimientoDeCantidad } from './costeo/cantidades-por-clave.js';

let secuencia = 0;
const movimiento = (fecha: string, tipo: 'entrada' | 'salida', cantidad: bigint): MovimientoDeCantidad => ({
  id: `m${++secuencia}`,
  secuencia,
  fecha,
  tipo,
  cantidad,
  clave: 'b|',
});

const apartada = (ajusteId: string, cantidad: bigint): CantidadApartada => ({
  ajusteId,
  bodegaId: 'b',
  articuloId: 'a',
  loteId: null,
  fecha: '2026-12-28',
  cantidad,
});

const revisar = (movimientos: MovimientoDeCantidad[], apartadas: CantidadApartada[], porAnotar?: string) => () =>
  exigirExistencia({ articuloId: 'a', movimientos, apartadas, porAnotar });

const cinco = () => movimiento('2026-12-27', 'entrada', 5n);

describe('la cantidad apartada', () => {
  it('no se puede consumir en su fecha aunque después entre más', () => {
    const movimientos = [cinco(), movimiento('2026-12-29', 'entrada', 10n), movimiento('2026-12-28', 'salida', 5n)];

    expect(revisar(movimientos, [apartada('p', 5n)])).toThrow('apartada');
  });

  it('deja consumir lo que sobra', () => {
    expect(revisar([cinco(), movimiento('2026-12-29', 'salida', 2n)], [apartada('p', 3n)])).not.toThrow();
  });

  it('al anotar otra, distingue lo que no existe de lo ya apartado', () => {
    expect(revisar([cinco()], [apartada('nueva', 6n)], 'nueva')).toThrow('negativa');
    expect(revisar([cinco()], [apartada('antes', 3n), apartada('nueva', 3n)], 'nueva')).toThrow('apartada');
  });
});
