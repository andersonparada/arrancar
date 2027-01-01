import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ProductoDeLote } from '../../servicios/lotes.api';
import {
  cambiosDe,
  datosDeCorreccion,
  edicionNueva,
  faltaParaPedir,
  filasDe,
  resumenDeFila,
} from './edicion-de-correccion';

const producto = (articuloId: string, cantidadBuena: string) =>
  ({ articuloId, articuloNombre: articuloId, unidadNombre: 'Libra', cantidadBuena }) as ProductoDeLote;

const edicion = (correctos: string[], extra = { motivo: 'Báscula', comprobacion: 'Se pesó' }) => ({
  ...edicionNueva(),
  ...extra,
  filas: filasDe([producto('lomos', '45.0000'), producto('hueso', '85.0000')]).map((fila, i) => ({
    ...fila,
    correcto: correctos[i] ?? '',
  })),
});

describe('pedir la corrección de un peso', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('parte de lo anotado, sin ceros de sobra y sin nada escrito', () => {
    expect(filasDe([producto('lomos', '45.0000')])[0]).toMatchObject({ anotado: '45', correcto: '' });
  });

  it('solo envía lo que cambió: lo vacío y lo igual no van', () => {
    expect(cambiosDe(edicion(['40', '85']).filas).map((f) => f.articuloId)).toEqual(['lomos']);
    expect(datosDeCorreccion(edicion(['40', '']), 'clave').productos).toEqual([
      { articuloId: 'lomos', cantidadCorrecta: '40' },
    ]);
  });

  it('resume cada cambio con su unidad', () => {
    const [lomos, hueso] = edicion(['40', '90']).filas;
    expect(resumenDeFila(lomos!)).toBe('lomos: 5.00 libras menos');
    expect(resumenDeFila(hueso!)).toBe('hueso: 5.00 libras más');
    expect(resumenDeFila(edicion([]).filas[0]!)).toBeNull();
  });

  it('dice qué falta', () => {
    expect(Object.keys(faltaParaPedir(edicion([], { motivo: ' ', comprobacion: '' })))).toEqual([
      'productos',
      'motivo',
      'comprobacion',
    ]);
    expect(Object.keys(faltaParaPedir(edicion(['0', '80'])))).toEqual(['correcto.lomos']);
    expect(faltaParaPedir(edicion(['40']))).toEqual({});
  });
});
