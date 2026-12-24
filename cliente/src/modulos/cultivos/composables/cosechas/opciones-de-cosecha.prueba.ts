import { describe, expect, it } from 'vitest';
import type { ProductoParaCosechar } from '../../servicios/catalogos-de-cultivos.api';
import {
  AVISO_SIN_BODEGAS,
  bodegaPropuesta,
  mermaPropuesta,
  opcionesDeBodegasParaCosechar,
  opcionesDeCiclosParaCosecha,
  opcionesDeProductos,
  principalUnico,
  proponerMermas,
} from './opciones-de-cosecha';

const producto = (cambios: Partial<ProductoParaCosechar>): ProductoParaCosechar => ({
  articuloId: 'a',
  articuloNombre: 'Maíz',
  papel: 'principal',
  mermaNormalPct: null,
  ...cambios,
});

describe('opciones de la cosecha', () => {
  it('ordena los productos por nombre y dice su papel', () => {
    const opciones = opcionesDeProductos([
      producto({ articuloId: 'b', articuloNombre: 'Rastrojo', papel: 'subproducto' }),
      producto({ articuloId: 'a', articuloNombre: 'Frijol', papel: 'coproducto' }),
    ]);
    expect(opciones.map(({ texto }) => texto)).toEqual([
      'Elija el producto',
      'Frijol (coproducto)',
      'Rastrojo (subproducto)',
    ]);
  });

  it('propone el principal solo si hay uno', () => {
    expect(principalUnico([producto({ articuloId: 'a1' })])?.articuloId).toBe('a1');
    expect(principalUnico([producto({ articuloId: 'a1' }), producto({ articuloId: 'a2' })])).toBeNull();
  });

  it('propone la merma del producto elegido', () => {
    expect(mermaPropuesta([producto({ articuloId: 'a1', mermaNormalPct: '2.00' })], 'a1')).toBe('2.00');
    expect(mermaPropuesta([], 'a1')).toBe('');
  });

  it('al cambiar de producto propone la merma del nuevo, aunque el anterior tuviera una', () => {
    const productos = [
      producto({ articuloId: 'a1', mermaNormalPct: '2.00' }),
      producto({ articuloId: 'a2', mermaNormalPct: null }),
      producto({ articuloId: 'a3', mermaNormalPct: '4.50' }),
    ];

    expect(mermaPropuesta(productos, 'a3')).toBe('4.50');
    expect(mermaPropuesta(productos, 'a2')).toBe('');
  });

  it('la merma corregida sigue a su renglón al agregar otra calidad y quitar uno de arriba', () => {
    const productos = [producto({ articuloId: 'a1', mermaNormalPct: '2.00' })];
    const renglon = (clave: number, articuloId: string | null, mermaNormalPct: string) => ({
      clave,
      articuloId,
      mermaNormalPct,
    });
    const foto = (lista: Array<{ clave: number; articuloId: string | null }>) =>
      new Map(lista.map(({ clave, articuloId }) => [clave, articuloId] as const));
    const antes = [renglon(1, 'a1', '10'), renglon(2, 'a1', '7')];
    const anteriores = foto(antes);

    const conOtraCalidad = [antes[0]!, renglon(3, 'a1', '10'), antes[1]!];
    proponerMermas(conOtraCalidad, anteriores, productos);
    expect(conOtraCalidad.map((r) => r.mermaNormalPct)).toEqual(['10', '10', '7']);

    const sinElPrimero = conOtraCalidad.slice(1);
    proponerMermas(sinElPrimero, foto(conOtraCalidad), productos);
    expect(sinElPrimero.map((r) => r.mermaNormalPct)).toEqual(['10', '7']);
  });

  it('propone la merma solo al renglón que cambia de producto', () => {
    const productos = [producto({ articuloId: 'a2', mermaNormalPct: '3.00' })];
    const lista = [
      { clave: 1, articuloId: 'a2', mermaNormalPct: '9' },
      { clave: 2, articuloId: 'a1', mermaNormalPct: '5' },
    ];
    proponerMermas(
      lista,
      new Map([
        [1, 'a1'],
        [2, 'a1'],
      ]),
      productos,
    );
    expect(lista.map((r) => r.mermaNormalPct)).toEqual(['3.00', '5']);
  });

  it('solo ofrece los ciclos en curso, por nombre', () => {
    const base = { localidadId: 'l', parcelas: [], baseDeLaCosecha: null };
    const opciones = opcionesDeCiclosParaCosecha([
      { ...base, id: '1', codigo: 'B', nombre: 'Frijol', estado: 'en_curso' },
      { ...base, id: '2', codigo: 'A', nombre: 'Maíz', estado: 'planificado' },
      { ...base, id: '3', codigo: 'A', nombre: 'Maíz', estado: 'en_curso' },
    ]);
    expect(opciones.map(({ valor }) => valor)).toEqual([null, '3', '1']);
  });
});

describe('bodegas para cosechar', () => {
  const bodegas = [
    { id: 'b2', nombre: 'Silo' },
    { id: 'b1', nombre: 'Galera' },
  ];
  const ultimas = [{ cicloId: 'c1', articuloId: 'a1', bodegaId: 'b2' }];

  it('las ofrece por nombre', () => {
    expect(opcionesDeBodegasParaCosechar(bodegas).map(({ texto }) => texto)).toEqual([
      'Elija la bodega',
      'Galera',
      'Silo',
    ]);
  });

  it('propone la única que ve', () => {
    expect(bodegaPropuesta([bodegas[0]!], [], { cicloId: 'c1', articuloId: 'a1' })).toBe('b2');
  });

  it('con varias propone la de su última cosecha de ese ciclo y producto', () => {
    expect(bodegaPropuesta(bodegas, ultimas, { cicloId: 'c1', articuloId: 'a1' })).toBe('b2');
  });

  it('con varias y sin cosecha anterior de ese ciclo y producto no propone nada', () => {
    expect(bodegaPropuesta(bodegas, ultimas, { cicloId: 'c1', articuloId: 'a2' })).toBeNull();
    expect(bodegaPropuesta(bodegas, ultimas, { cicloId: null, articuloId: null })).toBeNull();
  });

  it('no propone una bodega que ya no ve', () => {
    expect(
      bodegaPropuesta([bodegas[1]!, { id: 'b3', nombre: 'Otra' }], ultimas, { cicloId: 'c1', articuloId: 'a1' }),
    ).toBeNull();
  });

  it('sin bodegas dice qué hacer', () => {
    expect(AVISO_SIN_BODEGAS).toBe(
      'No tiene bodegas asignadas para recibir la cosecha; pida al administrador que le asigne una.',
    );
  });
});
