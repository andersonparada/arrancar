import { describe, expect, it } from 'vitest';
import type { Cuadrilla } from '../../servicios/cuadrillas.api';
import { SIN_FILTROS_DE_CUADRILLAS, filtrarCuadrillas, textoDeAviso } from './detalles-de-cuadrilla';

const cuadrilla = (datos: Partial<Cuadrilla>) =>
  ({ clase: 'propia', estado: 'abierta', jornadasSinRepartir: 0, ...datos }) as Cuadrilla;

describe('lista de cuadrillas', () => {
  const todas = [
    cuadrilla({ nombre: 'Zafra' }),
    cuadrilla({ nombre: 'Árboles', clase: 'contratista', contratistaNombre: 'José López' }),
    cuadrilla({ nombre: 'Vieja', estado: 'cerrada' }),
    cuadrilla({ nombre: 'Pendiente', estado: 'cerrada', jornadasSinRepartir: 2 }),
  ];

  it('ordena por nombre y oculta las cerradas sin pendientes', () => {
    expect(filtrarCuadrillas(todas, SIN_FILTROS_DE_CUADRILLAS).map((c) => c.nombre)).toEqual([
      'Árboles',
      'Pendiente',
      'Zafra',
    ]);
  });

  it('busca sin tildes también por el contratista', () => {
    const filtros = { ...SIN_FILTROS_DE_CUADRILLAS, texto: 'jose' };
    expect(filtrarCuadrillas(todas, filtros).map((c) => c.nombre)).toEqual(['Árboles']);
  });

  it('dice qué falta del plazo', () => {
    const texto = textoDeAviso('cuadrilla_sin_plazo', [], ['descripcionDelHecho']);
    expect(texto).toContain('falta el hecho que da fin al trabajo');
    expect(texto).not.toContain('ley');
  });

  it('dice que falta quién dirige la cuadrilla', () => {
    expect(textoDeAviso('cuadrilla_sin_encargado', [])).toBe('Falta decir quién la dirige.');
  });

  it('dice los motivos del posible intermediario', () => {
    expect(textoDeAviso('posible_intermediario', ['sin número patronal'])).toContain('(sin número patronal)');
  });
});
