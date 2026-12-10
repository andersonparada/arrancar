import { describe, expect, it } from 'vitest';
import type { Activo } from '../../servicios/activos.api';
import { admiteFirmada, avisoDeFirmada, mensajeDeErrorDeFirmada, problemaDeLaFirmada } from './firmada-de-boleta';
import {
  activosPorTrasladar,
  alternarSeleccion,
  casillaBloqueada,
  alternarTodos,
  estanTodosElegidos,
  MAXIMO_POR_BOLETA,
  motivoDeNoSeleccion,
  podarSeleccion,
  sePuedeSeleccionar,
  textoDeSeleccion,
} from './seleccion-de-activos';

const registros = [
  { id: 'a', estado: 'en_uso', activoPadreId: null },
  { id: 'b', estado: 'dado_de_baja', activoPadreId: null },
  { id: 'c', estado: 'en_construccion', activoPadreId: null },
] as Activo[];

describe('selección de activos', () => {
  it('un dado de baja no se selecciona', () => {
    expect(registros.map(sePuedeSeleccionar)).toEqual([true, false, true]);
  });

  it('un componente no se selecciona y dice por qué', () => {
    const componente = { id: 'd', estado: 'en_uso', activoPadreId: 'a' } as Activo;
    expect(sePuedeSeleccionar(componente)).toBe(false);
    expect(motivoDeNoSeleccion(componente)).toBe('Se traslada con su activo principal');
    expect(motivoDeNoSeleccion(registros[1]!)).toBe('Un activo dado de baja no se traslada');
    expect(motivoDeNoSeleccion(registros[0]!)).toBeUndefined();
    expect(alternarTodos([], [...registros, componente])).toEqual(['a', 'c']);
  });

  it('no pasa del máximo por boleta', () => {
    const muchos = Array.from(
      { length: 250 },
      (_, i) => ({ id: `x${i}`, estado: 'en_uso', activoPadreId: null }) as Activo,
    );
    const todos = alternarTodos([], muchos);
    expect(todos).toHaveLength(MAXIMO_POR_BOLETA);
    expect(estanTodosElegidos(todos, muchos)).toBe(true);
    expect(alternarSeleccion(todos, 'x240')).toEqual(todos);
    expect(alternarSeleccion(todos, 'x0')).toHaveLength(MAXIMO_POR_BOLETA - 1);
    expect(alternarTodos(todos, muchos)).toEqual([]);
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

describe('casillaBloqueada', () => {
  const activo = { id: 'x240', estado: 'activo', activoPadreId: null } as never;
  const lleno = Array.from({ length: MAXIMO_POR_BOLETA }, (_, i) => `x${i}`);

  it('bloquea la casilla sin marcar cuando ya hay el máximo', () => {
    expect(casillaBloqueada(lleno, activo)).toBe(true);
  });

  it('deja libre la ya marcada y la que cabe', () => {
    expect(casillaBloqueada([...lleno.slice(1), 'x240'], activo)).toBe(false);
    expect(casillaBloqueada(lleno.slice(1), activo)).toBe(false);
  });

  it('bloquea al que no se puede seleccionar', () => {
    expect(casillaBloqueada([], { id: 'b', estado: 'dado_de_baja', activoPadreId: null } as never)).toBe(true);
  });
});
