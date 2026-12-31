/** PRO-4d: las bolas que se eligen y lo que se quita (`PRODUCCION.md` §14.1, caso C). */
import { describe, expect, it } from 'vitest';
import type { EleccionDeRenglon } from '../../core/contratos/produccion.contratos.js';
import { EleccionIncompleta, EleccionNoPermitida } from '../dominio/errores-de-eleccion.js';
import { ingredientesPara, tieneOpciones } from '../dominio/preparacion.js';
import type { Version } from '../dominio/receta.js';

const articulo = (articuloId: string, principal: boolean) => ({
  ...{ articuloId, principal, cantidad: '3', unidadId: 'oz', mermaPorcentaje: '10' },
});

const version = {
  renglones: [
    {
      ...{ id: 'bolas', nombre: 'Bola de helado', veces: 3, seEligeAlVender: true, sePuedeQuitar: false },
      articulos: [articulo('fresa', true), articulo('vainilla', false)],
    },
    {
      ...{ id: 'cereza', nombre: 'Cereza', veces: 1, seEligeAlVender: false, sePuedeQuitar: true },
      articulos: [{ articuloId: 'cereza', principal: true, cantidad: '1', unidadId: 'u', mermaPorcentaje: '0' }],
    },
  ],
} as unknown as Version;

const bolas = (fresa: string, vainilla: string): EleccionDeRenglon => ({
  renglonId: 'bolas',
  articulos: [
    { articuloId: 'fresa', veces: fresa },
    { articuloId: 'vainilla', veces: vainilla },
  ],
  sin: '0',
});
const sinCereza = (sin: string): EleccionDeRenglon => ({ renglonId: 'cereza', articulos: [], sin });

const salen = (elecciones: EleccionDeRenglon[] | undefined, vendida = '1') =>
  ingredientesPara(version, { producto: 'Split', vendida, rendimiento: '1', elecciones }).map(
    ({ articuloId, cantidad, quitado }) => [articuloId, cantidad, quitado],
  );

describe('lo que se elige y se quita al vender', () => {
  it('dos de fresa, una de vainilla y sin cereza: la cereza se anota pero no sale', () => {
    expect(salen([bolas('2', '1'), sinCereza('1')])).toEqual([
      ['fresa', '6.6667', false],
      ['vainilla', '3.3333', false],
      ['cereza', '1.0000', true],
    ]);
  });

  it('en dos unidades se suman las porciones y solo una va sin cereza', () => {
    expect(salen([bolas('3', '3'), sinCereza('1')], '2')).toEqual([
      ['fresa', '10.0000', false],
      ['vainilla', '10.0000', false],
      ['cereza', '1.0000', false],
      ['cereza', '1.0000', true],
    ]);
  });

  it('el mismo sabor escrito dos veces sale en un solo renglón', () => {
    const repetida: EleccionDeRenglon = {
      renglonId: 'bolas',
      articulos: [
        { articuloId: 'fresa', veces: '1' },
        { articuloId: 'fresa', veces: '2' },
      ],
      sin: '0',
    };

    expect(salen([repetida])).toEqual([
      ['fresa', '10.0000', false],
      ['cereza', '1.0000', false],
    ]);
  });

  it('sin poder preguntar (un pedido que se entrega) sale lo principal', () => {
    expect(salen(undefined)).toEqual([
      ['fresa', '10.0000', false],
      ['cereza', '1.0000', false],
    ]);
  });

  it('rechaza la elección incompleta, la que sobra y la que no está', () => {
    expect(() => salen([])).toThrow(EleccionIncompleta);
    expect(() => salen([bolas('2', '0')])).toThrow(EleccionIncompleta);
    expect(() => salen([bolas('3', '1')])).toThrow(EleccionIncompleta);
  });

  it('rechaza un artículo, un ingrediente o un «sin» que la receta no permite', () => {
    const otro = { renglonId: 'bolas', articulos: [{ articuloId: 'mango', veces: '3' }], sin: '0' };
    expect(() => salen([otro])).toThrow(EleccionNoPermitida);
    expect(() => salen([{ renglonId: 'banano', articulos: [], sin: '1' }])).toThrow(EleccionNoPermitida);
    expect(() => salen([{ ...bolas('2', '1'), sin: '1' }])).toThrow(EleccionNoPermitida);
    expect(() => salen([bolas('2', '1'), sinCereza('2')])).toThrow(EleccionNoPermitida);
  });

  it('una receta solo tiene opciones si deja elegir entre varios o quitar', () => {
    expect(tieneOpciones(version)).toBe(true);
    const fija = version.renglones.map((r) => ({ ...r, seEligeAlVender: false, sePuedeQuitar: false }));
    expect(tieneOpciones({ ...version, renglones: fija })).toBe(false);
  });
});
