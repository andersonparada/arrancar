import { describe, expect, it } from 'vitest';
import type { LineaDeConteo } from '../../servicios/conteos.api';
import {
  datosDeLineas,
  edicionDeLineas,
  erroresDeLineas,
  filaNueva,
  lineasVacias,
  SIN_POTRERO,
  resumenDeLasLineas,
  totalDeCabezas,
} from './edicion-de-lineas';

const linea = (parcelaId: string | null, categoria: string, cabezasContadas: number): LineaDeConteo => ({
  parcelaId,
  parcelaNombre: null,
  especie: 'bovino',
  categoria,
  propiedad: 'propio',
  cabezasContadas,
  cabezasEnSistema: null,
  diferencia: null,
  clase: null,
});

describe('edición de lo contado', () => {
  it('la fila nueva repite especie y potrero de la anterior y numera sin repetir', () => {
    const edicion = edicionDeLineas([linea('p1', 'vaca', 3)], 'potrero');
    const nueva = filaNueva(edicion, 'bubalino');
    expect(nueva).toMatchObject({ clave: 2, parcelaId: 'p1', especie: 'bovino', categoria: null, cabezas: '' });
    expect(filaNueva(lineasVacias(), 'bubalino')).toMatchObject({ clave: 1, especie: 'bubalino' });
  });

  it('toma el alcance del conteo, no lo deduce de las líneas', () => {
    expect(edicionDeLineas([], 'potrero').porPotrero).toBe(true);
    expect(edicionDeLineas([linea(null, 'vaca', 1)], 'potrero').porPotrero).toBe(true);
    expect(edicionDeLineas([linea(null, 'vaca', 1)]).porPotrero).toBe(false);
  });

  it('por potrero, «Sin potrero» es un corte más que viaja sin potrero', () => {
    const edicion = edicionDeLineas([linea('p1', 'vaca', 2), linea(null, 'vaca', 3)], 'potrero');
    expect(edicion.filas.map((f) => f.parcelaId)).toEqual(['p1', SIN_POTRERO]);
    expect(erroresDeLineas(edicion)).toEqual({});
    expect(datosDeLineas(edicion)?.map((l) => l.parcelaId)).toEqual(['p1', null]);
  });

  it('pide categoría, cabezas válidas y potrero cuando se cuenta por potrero', () => {
    const edicion = { porPotrero: true, filas: [{ ...filaNueva(lineasVacias(), 'bovino'), cabezas: '2.5' }] };
    expect(Object.keys(erroresDeLineas(edicion)).sort()).toEqual(['1.cabezas', '1.categoria', '1.parcelaId']);
    expect(datosDeLineas(edicion)).toBeNull();
  });

  it('rechaza el mismo corte en dos filas y acepta el cero', () => {
    const base = edicionDeLineas([linea(null, 'vaca', 0), linea(null, 'vaca', 4)]);
    expect(erroresDeLineas(base)['2.categoria']).toContain('ya está');
    const bien = edicionDeLineas([linea(null, 'vaca', 0), linea(null, 'novilla', 4)]);
    expect(erroresDeLineas(bien)).toEqual({});
  });

  it('en finca entera no manda el potrero', () => {
    const edicion = edicionDeLineas([linea('p1', 'vaca', 3)], 'potrero');
    edicion.porPotrero = false;
    expect(datosDeLineas(edicion)?.[0]).toMatchObject({ parcelaId: null, cabezasContadas: 3 });
  });

  it('suma y resume', () => {
    const edicion = edicionDeLineas([linea(null, 'vaca', 3), linea(null, 'novilla', 4)]);
    expect(totalDeCabezas(edicion)).toBe(7);
    expect(resumenDeLasLineas([{ cabezasContadas: 3 }, { cabezasContadas: 4 }])).toBe('7 cabezas en 2 cortes');
    expect(resumenDeLasLineas([{ cabezasContadas: 1 }])).toBe('1 cabeza en 1 corte');
  });
});
