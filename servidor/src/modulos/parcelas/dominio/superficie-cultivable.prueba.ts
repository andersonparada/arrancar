/** Los casos con cifras del §4.1 y §16 (1 y 2) de `diseno-centros-de-costo.md`, en hectáreas. */
import { describe, expect, it } from 'vitest';
import { superficieCultivable, type NodoDeSuperficie } from './superficie-cultivable.js';

/** Una hectárea en centésimas de m². */
const HA = 1_000_000;

const nodo = (id: string, hectareas: number | null, cambios: Partial<NodoDeSuperficie> = {}): NodoDeSuperficie => ({
  id,
  madreId: null,
  nombre: id,
  utilCentesimas: hectareas === null ? null : hectareas * HA,
  uso: 'cultivo_permanente',
  ...cambios,
});

const terreno = (hectareas: number | null) => nodo('terreno', hectareas);

const divisiones = (cuantas: number, hectareas: number | null, cambios: Partial<NodoDeSuperficie> = {}) =>
  Array.from({ length: cuantas }, (_, i) => nodo(`p-${i}`, hectareas, { madreId: 'terreno', ...cambios }));

const hectareas = (nodos: NodoDeSuperficie[]) => superficieCultivable(nodos).centesimas / HA;

describe('la superficie cultivable de la finca', () => {
  it.each([
    ['terreno de 100 ha con 20 pantes de 5', [terreno(100), ...divisiones(20, 5)], 100],
    ['con solo dos pantes creados', [terreno(100), ...divisiones(2, 5)], 100],
    ['una división de 40 en pastoreo', [terreno(100), ...divisiones(1, 40, { uso: 'pastoreo' })], 60],
    ['divisiones sin período de uso: heredan', [terreno(100), ...divisiones(20, 5, { uso: null })], 100],
    ['terreno sin medir', [terreno(null), ...divisiones(20, 5)], 100],
    ['pantes que suman 88', [terreno(100), ...divisiones(4, 22)], 100],
  ])('%s', (_caso, nodos, esperado) => {
    expect(hectareas(nodos)).toBe(esperado);
    expect(superficieCultivable(nodos).divisionesDeMas).toEqual([]);
  });

  it('divisiones que suman 104: cuentan ellas y se avisa', () => {
    const resultado = superficieCultivable([terreno(100), ...divisiones(2, 52)]);

    expect(resultado.centesimas).toBe(104 * HA);
    expect(resultado.divisionesDeMas).toEqual([
      { madreId: 'terreno', nombre: 'terreno', madreCentesimas: 100 * HA, divisionesCentesimas: 104 * HA },
    ]);
  });

  it('una sección sin medir cubre lo que miden sus pantes, que heredan el uso del terreno', () => {
    const seccion = nodo('seccion', null, { madreId: 'terreno', uso: null });
    const pantes = divisiones(2, 10, { madreId: 'seccion', uso: null });

    expect(hectareas([terreno(100), seccion, ...pantes])).toBe(100);
    expect(hectareas([nodo('terreno', 100, { uso: 'pastoreo' }), seccion, ...pantes])).toBe(0);
  });

  it('una división de cultivo dentro de un terreno en pastoreo cuenta sola', () => {
    const nodos = [nodo('terreno', 100, { uso: 'pastoreo' }), ...divisiones(1, 30)];

    expect(hectareas(nodos)).toBe(30);
  });

  it('una división cuya madre no está (inactiva) cuenta como raíz', () => {
    expect(hectareas([nodo('suelta', 7, { madreId: 'otra' })])).toBe(7);
  });
});
