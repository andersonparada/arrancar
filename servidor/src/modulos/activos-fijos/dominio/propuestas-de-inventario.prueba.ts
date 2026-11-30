import { describe, expect, it } from 'vitest';
import {
  faltanteDe,
  proponerAcciones,
  sobranteDe,
  trasladoPendienteDe,
  type LineaParaProponer,
} from './propuestas-de-inventario.js';

const linea = (cambios: Partial<LineaParaProponer> = {}): LineaParaProponer => ({
  activoId: crypto.randomUUID(),
  codigo: 'AF-0001',
  descripcion: 'Silla',
  resultado: 'encontrado',
  cantidadEsperada: 50,
  cantidadEncontrada: 50,
  localidadEncontradaId: null,
  estadoDelActivo: 'en_uso',
  cantidadActual: 50,
  localidadActualId: null,
  ...cambios,
});

describe('faltanteDe', () => {
  it('son las 2 sillas que faltan cuando se encuentran 48 de 50', () => {
    expect(faltanteDe(linea({ cantidadEncontrada: 48 }))).toBe(2);
  });

  it('no hay faltante si se encontró todo o más', () => {
    expect(faltanteDe(linea())).toBe(0);
    expect(faltanteDe(linea({ cantidadEncontrada: 52 }))).toBe(0);
  });

  it('un activo no encontrado falta entero', () => {
    expect(faltanteDe(linea({ resultado: 'no_encontrado', cantidadEncontrada: null }))).toBe(50);
  });

  it('después de dividir y dar de baja las 2 sillas ya no falta nada', () => {
    expect(faltanteDe(linea({ cantidadEncontrada: 48, cantidadActual: 48 }))).toBe(0);
  });

  it('un activo ya dado de baja o sin contar no propone nada', () => {
    expect(faltanteDe(linea({ resultado: 'no_encontrado', estadoDelActivo: 'dado_de_baja' }))).toBe(0);
    expect(faltanteDe(linea({ resultado: 'pendiente', cantidadEncontrada: null }))).toBe(0);
  });
});

describe('sobranteDe', () => {
  it('son las unidades de más que se hallaron', () => {
    expect(sobranteDe({ cantidadEsperada: 50, cantidadEncontrada: 52 })).toBe(2);
    expect(sobranteDe({ cantidadEsperada: 50, cantidadEncontrada: 48 })).toBe(0);
    expect(sobranteDe({ cantidadEsperada: 1, cantidadEncontrada: null })).toBe(0);
  });
});

describe('trasladoPendienteDe', () => {
  const destino = crypto.randomUUID();

  it('propone llevar el activo hallado en otra localidad a esa localidad', () => {
    expect(trasladoPendienteDe(linea({ resultado: 'en_otra_ubicacion', localidadEncontradaId: destino }))).toBe(
      destino,
    );
  });

  it('ya no propone nada cuando el activo ya está allá o se dio de baja', () => {
    const hecho = { resultado: 'en_otra_ubicacion', localidadEncontradaId: destino } as const;
    expect(trasladoPendienteDe(linea({ ...hecho, localidadActualId: destino }))).toBeNull();
    expect(trasladoPendienteDe(linea({ ...hecho, estadoDelActivo: 'dado_de_baja' }))).toBeNull();
  });
});

describe('proponerAcciones', () => {
  it('propone dividir 2 y darlas de baja, y trasladar lo hallado en otra localidad', () => {
    const destino = crypto.randomUUID();
    const sillas = linea({ cantidadEncontrada: 48 });
    const movido = linea({
      resultado: 'en_otra_ubicacion',
      localidadEncontradaId: destino,
      cantidadEsperada: 1,
      cantidadActual: 1,
    });

    const propuestas = proponerAcciones([sillas, linea(), movido]);

    expect(propuestas).toEqual([
      expect.objectContaining({ tipo: 'baja', activoId: sillas.activoId, cantidad: 2, divide: true }),
      expect.objectContaining({ tipo: 'traslado', activoId: movido.activoId, localidadDestinoId: destino }),
    ]);
  });

  it('un activo que no se encontró se da de baja entero, sin dividir', () => {
    const [propuesta] = proponerAcciones([linea({ resultado: 'no_encontrado', cantidadEncontrada: null })]);

    expect(propuesta).toMatchObject({ tipo: 'baja', cantidad: 50, divide: false, causa: 'faltante_de_inventario' });
  });
});
