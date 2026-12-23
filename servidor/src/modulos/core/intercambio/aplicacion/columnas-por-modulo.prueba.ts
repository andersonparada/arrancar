import { describe, expect, it } from 'vitest';
import type { Columna } from './columnas.js';
import { columnasActivas, columnasDeLaPlantilla, dependeDeModulos } from './columnas-por-modulo.js';

const COLUMNAS: Columna[] = [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'articuloId', titulo: 'Artículo', requerido: false, tipo: 'texto', requiereModulo: 'inventarios' },
  {
    clave: 'tipo',
    titulo: 'Tipo',
    requerido: true,
    tipo: 'lista',
    opciones: { articulo: 'Artículo', servicio: 'Servicio' },
    modulosDeOpciones: { articulo: 'inventarios' },
  },
];

const titulos = (columnas: Columna[]) => columnas.map((columna) => columna.titulo);

describe('columnas de Excel con un módulo apagado', () => {
  it('solo preguntan por los módulos los recursos que dependen de alguno', () => {
    expect(dependeDeModulos(COLUMNAS)).toBe(true);
    expect(dependeDeModulos(COLUMNAS.slice(0, 1))).toBe(false);
  });

  it('se ofrece la columna solo con su módulo', () => {
    expect(titulos(columnasActivas(COLUMNAS, new Set()))).toEqual(['Nombre', 'Tipo']);
    expect(titulos(columnasActivas(COLUMNAS, new Set(['inventarios'])))).toContain('Artículo');
  });

  it('al exportar se conserva si algún registro ya tiene el dato', () => {
    expect(titulos(columnasActivas(COLUMNAS, new Set(), [{ articuloId: null }, { articuloId: 'a1' }]))).toContain(
      'Artículo',
    );
    expect(titulos(columnasActivas(COLUMNAS, new Set(), [{ articuloId: null }]))).not.toContain('Artículo');
  });

  it('la plantilla no lista las opciones del módulo apagado', () => {
    const tipo = columnasDeLaPlantilla(COLUMNAS, new Set()).at(-1);
    expect(tipo?.tipo === 'lista' && tipo.opciones).toEqual({ servicio: 'Servicio' });
  });
});
