import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { loteNuevo, type FilaDeLote } from './edicion-de-lote';
import { contestarIngrediente, contestarRendimiento, diferenciasDe, preguntasPendientes, sacoMas } from './que-paso';
import { diferenciaDe, usosDe } from './textos-de-lote';

const FILA: FilaDeLote = {
  ...{ renglonId: 'f', nombre: 'Fresa', articuloId: 'fresa', cantidad: '90', perdida: '' },
  ...{ causa: null, respuesta: null },
  opciones: [
    {
      articuloId: 'fresa',
      articuloNombre: 'Fresa',
      cantidad: '75',
      principal: true,
      unidadId: 'l',
      unidadNombre: 'lb',
    },
  ],
};
const POR = { ingredientes: [{ renglonId: 'f', nombre: 'Fresa' }], rendimiento: true };

describe('«¿Qué pasó?»', () => {
  it('lee lo que el servidor pide explicar', () => {
    expect(diferenciasDe(POR)).toEqual(POR);
    expect(diferenciasDe(undefined)).toBeNull();
  });

  it('solo ofrece «se echó a perder» si se sacó más de lo normal', () => {
    expect(sacoMas(FILA)).toBe(true);
    expect(sacoMas({ ...FILA, cantidad: '60' })).toBe(false);
  });

  it('«Anoté mal» vuelve a la cantidad normal', () => {
    expect(contestarIngrediente(FILA, 'anote_mal')).toMatchObject({ cantidad: '75', respuesta: null });
  });

  it('queda pendiente hasta contestar, y «se perdió» pide cuánto', () => {
    const edicion = { ...loteNuevo('c', '2026-01-01'), producida: '80', preparada: '100', filas: [FILA] };
    const contestada = contestarRendimiento({ ...edicion, filas: [contestarIngrediente(FILA, 'normal')] }, 'normal');
    const sinCuanto = { ...contestada, filas: [contestarIngrediente(FILA, 'perdio')] };

    expect(preguntasPendientes(edicion, POR)).toBe(true);
    expect(preguntasPendientes(contestada, POR)).toBe(false);
    expect(preguntasPendientes(sinCuanto, POR)).toBe(true);
    expect(preguntasPendientes({ ...sinCuanto, filas: [{ ...sinCuanto.filas[0]!, perdida: '5' }] }, POR)).toBe(false);
  });
});

describe('lo que la ficha dice del uso', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const consumo = {
    ...{ renglonId: 'f', articuloId: 'fresa', articuloNombre: 'Fresa', loteCodigo: null, unidadNombre: 'Libra' },
    ...{ cantidadEsperada: '75.0000', cantidadUsada: '75.0000', cantidadPerdida: '5.0000', nota: null },
  };

  it('suma los lotes del artículo y dice cuánto se apartó de lo normal', () => {
    const [uso] = usosDe([consumo]);
    expect(diferenciaDe(uso!)).toBe('Usó 5.00 Libra más de lo normal');
    expect(diferenciaDe(usosDe([{ ...consumo, cantidadPerdida: '0' }])[0]!)).toBeNull();
    expect(diferenciaDe(usosDe([{ ...consumo, renglonId: null }])[0]!)).toBe('No está en la receta');
  });
});
