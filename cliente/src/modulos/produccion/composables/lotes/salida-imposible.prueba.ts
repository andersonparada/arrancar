import { describe, expect, it } from 'vitest';
import type { PropuestaDeLote } from '../../servicios/lotes.api';
import { loteNuevo, type EdicionDeLote } from './edicion-de-lote';
import { conMateria, conPropuestaDeVarios } from './lote-de-varios';
import { salidaImposible } from './salida-imposible';

const litro = { unidadId: 'l', unidadNombre: 'Litro', librasPorUnidad: null, litrosPorUnidad: '1.0000' };
const libra = { unidadId: 'lb', unidadNombre: 'Libra', librasPorUnidad: '1', litrosPorUnidad: null };
const producto = (articuloId: string, unidad: typeof litro | typeof libra) => ({
  ...{ articuloId, articuloNombre: articuloId, clase: 'principal' as const, ...unidad },
  ...{ llevaVencimiento: false, venceEl: null },
});

const propuesta = (materia: object = litro): PropuestaDeLote => ({
  ...{ recetaId: 'r', rinde: 'varios', fecha: '2026-12-31', preparada: '100', rendimiento: '100' },
  ...{ unidadNombre: 'Litro', preparacion: null, gastos: null, pideCodigoDeLote: false, llevaVencimiento: false },
  venceEl: null,
  ingredientes: [
    {
      ...{ renglonId: 'base', nombre: 'Leche', esBase: true },
      opciones: [
        { ...litro, ...materia, articuloId: 'leche', articuloNombre: 'Leche', cantidad: '100', principal: true },
      ],
    },
  ],
  productos: [producto('Queso', libra), producto('Suero', litro)],
  enBodega: [],
  otrosArticulos: [],
});

function lote(queso: string, suero = '83', de = propuesta()): EdicionDeLote {
  const base = { ...loteNuevo('clave', '2026-12-31'), recetaId: 'r', bodegaDeInsumosId: 'b', bodegaDeProductoId: 'b' };
  const edicion = conMateria(conPropuestaDeVarios(base, de, null), 'base', '100');
  const cantidades: Record<string, string> = { Queso: queso, Suero: suero };
  return { ...edicion, productos: edicion.productos.map((p) => ({ ...p, buena: cantidades[p.articuloId]! })) };
}

describe('una salida que no cabe en lo usado', () => {
  it('no dice nada de un día normal de quesería', () => {
    expect(salidaImposible(lote('28.5'), propuesta())).toBeNull();
  });

  it('avisa de 285 libras de queso con 100 litros de leche, con lo usado y lo anotado', () => {
    expect(salidaImposible(lote('285'), propuesta())).toBe(
      'Parece demasiado: usó 100 litros de leche y anotó 285 libras de queso y 83 litros de suero. Revise las cantidades.',
    );
  });

  it('avisa también si solo el queso ya pesa más que la leche', () => {
    expect(salidaImposible(lote('285', '0'), propuesta())).toContain('285 libras de queso');
  });

  it('sin con qué comparar (materia que no se mide en peso ni volumen) no adivina', () => {
    const cabeza = { unidadNombre: 'Unidad', librasPorUnidad: null, litrosPorUnidad: null };
    const res = propuesta(cabeza);

    expect(salidaImposible(lote('400', '0', res), res)).toBeNull();
  });

  it('con todo perdido no pregunta', () => {
    expect(salidaImposible({ ...lote('285'), sePerdioTodo: true }, propuesta())).toBeNull();
  });
});
