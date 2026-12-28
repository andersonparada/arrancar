import { describe, expect, it } from 'vitest';
import type { Lote } from '../../servicios/lotes.api';
import { crearClaveDeCaptura } from './clave-de-captura';
import { datosDeLineasDeLote, errorDeLineas, excesoDeLinea, lineaNueva, totalDeLineas } from './lineas-de-lote';
import {
  admiteCabezas,
  cabezasEscritas,
  categoriaUnica,
  destinosDePaso,
  opcionesDeSaldos,
  textoDeCabezas,
} from './lotes-por-cabezas';

const lote = (id: string, extra: Partial<Lote> = {}) =>
  ({
    id,
    nombre: id,
    estado: 'abierto',
    manejo: 'por_cabezas',
    localidadId: 'f1',
    especie: 'ovino',
    propiedad: 'propio',
    propietarioId: null,
    propietario: null,
    porcentajePropio: null,
    ...extra,
  }) as Lote;

describe('clave de captura', () => {
  it('repite la clave al reintentar lo mismo y la cambia si cambia o ya se guardó', () => {
    let numero = 0;
    const clave = crearClaveDeCaptura(() => `k${++numero}`);
    expect(clave.para({ a: 1 })).toBe('k1');
    expect(clave.para({ a: 1 })).toBe('k1');
    expect(clave.para({ a: 2 })).toBe('k2');
    clave.usada();
    expect(clave.para({ a: 2 })).toBe('k3');
  });
});

describe('lotes por cabezas', () => {
  it('quien solo maneja bovinos y búfalos no admite cabezas', () => {
    expect(admiteCabezas(['bovino', 'bubalino'])).toBe(false);
    expect(admiteCabezas(['bovino', 'caprino'])).toBe(true);
  });
  it('lee lo escrito como entero', () => {
    expect([cabezasEscritas(''), cabezasEscritas(' 12 '), cabezasEscritas('1.5'), cabezasEscritas('-1')]).toEqual([
      0,
      12,
      null,
      null,
    ]);
    expect(textoDeCabezas(1)).toBe('1 cabeza');
  });
  it('solo ofrece las categorías con saldo y propone la única', () => {
    const saldos = [
      { categoria: 'oveja', cabezas: 3 },
      { categoria: 'carnero', cabezas: 0 },
    ];
    expect(opcionesDeSaldos(saldos).map((o) => o.valor)).toEqual(['oveja']);
    expect(categoriaUnica(saldos)).toBe('oveja');
  });
  it('pasa cabezas solo a lotes de la misma finca, especie y dueño, con el propio primero', () => {
    const origen = lote('b');
    const destinos = destinosDePaso(origen, [
      lote('a'),
      origen,
      lote('c', { localidadId: 'f2' }),
      lote('d', { especie: 'caprino' }),
      lote('e', { propiedad: 'de_tercero' }),
      lote('f', { manejo: 'por_animal' }),
    ]);
    expect(destinos.map((l) => l.id)).toEqual(['b', 'a']);
  });
});

describe('renglones de compra y venta de cabezas', () => {
  const linea = (cabezas: string) => ({ ...lineaNueva('l1', 'oveja'), cabezas });
  it('dice qué falta y no deja repetir lote y categoría', () => {
    expect(errorDeLineas([])).toMatch(/al menos/);
    expect(errorDeLineas([lineaNueva()])).toMatch(/lote/);
    expect(errorDeLineas([linea('0')])).toMatch(/cuántas/);
    expect(errorDeLineas([linea('1'), linea('2')])).toMatch(/súmelos/);
    expect(errorDeLineas([linea('2')])).toBeNull();
  });
  it('suma y manda los números', () => {
    expect(totalDeLineas([linea('2'), linea('3'), linea('x')])).toBe(5);
    expect(datosDeLineasDeLote([linea('2')])).toEqual([{ loteId: 'l1', categoria: 'oveja', cabezas: 2 }]);
  });
});

describe('no vender más de lo que queda', () => {
  const linea = (cabezas: string) => ({ ...lineaNueva('l1', 'cerdo'), cabezas });
  const saldos = [{ categoria: 'cerdo', cabezas: 5 }];

  it('lo dice con las dos cifras', () => {
    expect(excesoDeLinea(linea('8'), saldos)).toBe('Hoy quedan 5 de esa categoría en el lote: no pueden salir 8.');
  });

  it('calla si alcanza o si todavía no se sabe cuántas quedan', () => {
    expect(excesoDeLinea(linea('5'), saldos)).toBe('');
    expect(excesoDeLinea(linea('8'), [])).toBe('');
  });
});
