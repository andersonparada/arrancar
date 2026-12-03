import { describe, expect, it } from 'vitest';
import type { Activo } from '../../servicios/activos.api';
import { admiteFirmada, avisoDeFirmada, mensajeDeErrorDeFirmada, problemaDeLaFirmada } from './firmada-de-boleta';
import {
  activosPorTrasladar,
  alternarSeleccion,
  alternarTodos,
  estanTodosElegidos,
  podarSeleccion,
  sePuedeSeleccionar,
  textoDeSeleccion,
} from './seleccion-de-activos';

const registros = [
  { id: 'a', estado: 'en_uso' },
  { id: 'b', estado: 'dado_de_baja' },
  { id: 'c', estado: 'en_construccion' },
] as Activo[];

describe('selección de activos', () => {
  it('un dado de baja no se selecciona', () => {
    expect(registros.map(sePuedeSeleccionar)).toEqual([true, false, true]);
  });

  it('marca y desmarca sin mover los demás', () => {
    expect(alternarSeleccion(['a'], 'c')).toEqual(['a', 'c']);
    expect(alternarSeleccion(['a', 'c'], 'a')).toEqual(['c']);
  });

  it('«todos» elige los seleccionables y, si ya estaban, los quita', () => {
    const todos = alternarTodos([], registros);
    expect(todos).toEqual(['a', 'c']);
    expect(estanTodosElegidos(todos, registros)).toBe(true);
    expect(alternarTodos(todos, registros)).toEqual([]);
    expect(estanTodosElegidos([], [])).toBe(false);
  });

  it('al recargar deja solo lo que sigue a la vista', () => {
    expect(podarSeleccion(['a', 'c', 'z', 'b'], registros)).toEqual(['a', 'c']);
  });

  it('arma los activos por trasladar en el orden de la lista', () => {
    const completos = [
      { id: 'a', codigo: 'AF-1', descripcion: 'Tractor', localidadId: 'l', enBodega: true, cantidad: 2 },
      { id: 'c', codigo: 'AF-3', descripcion: 'Mesa', localidadId: null, enBodega: false, cantidad: 1 },
    ] as Activo[];
    const resultado = activosPorTrasladar(['c', 'a'], completos);
    expect(resultado.map((activo) => activo.id)).toEqual(['a', 'c']);
    expect(resultado[0]).toMatchObject({ codigo: 'AF-1', localidadId: 'l', enBodega: true, cantidad: 2 });
  });

  it('dice el conteo en singular y plural', () => {
    expect(textoDeSeleccion(1)).toBe('1 activo seleccionado');
    expect(textoDeSeleccion(3)).toBe('3 activos seleccionados');
  });
});

describe('boleta firmada', () => {
  it('acepta PDF y foto, y dice cómo corregir lo demás', () => {
    expect(problemaDeLaFirmada({ type: 'application/pdf', size: 1000, name: 'a.pdf' })).toBeNull();
    expect(problemaDeLaFirmada({ type: 'image/jpeg', size: 1000, name: 'a.jpg' })).toBeNull();
    expect(problemaDeLaFirmada({ type: 'image/heic', size: 1000, name: 'a.heic' })).toMatch(/JPEG/);
    expect(problemaDeLaFirmada({ type: 'application/pdf', size: 0, name: 'a.pdf' })).toMatch(/vacío/);
    expect(problemaDeLaFirmada({ type: 'application/pdf', size: 11 * 1024 * 1024, name: 'a.pdf' })).toMatch(/máximo/);
  });

  it('solo una boleta vigente admite el escaneo', () => {
    expect(admiteFirmada({ estado: 'vigente' })).toBe(true);
    expect(admiteFirmada({ estado: 'anulado' })).toBe(false);
  });

  it('avisa si adjunta o reemplaza y usa el mensaje del servidor', () => {
    expect(avisoDeFirmada(false)).toBe('La boleta firmada se adjuntó.');
    expect(avisoDeFirmada(true)).toBe('La boleta firmada se reemplazó.');
    expect(mensajeDeErrorDeFirmada(new Error('PDF dañado'))).toBe('PDF dañado');
    expect(mensajeDeErrorDeFirmada(null)).toMatch(/Intente de nuevo/);
  });
});
