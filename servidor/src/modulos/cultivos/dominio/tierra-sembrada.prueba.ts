import { describe, expect, it } from 'vitest';
import { aCentesimasDeM2 } from './superficie.js';
import { areaQueNoCabe, TierraSembrada, type NodoDeRama, type OcupacionEnLaRama } from './tierra-sembrada.js';

const nodo = (parcelaId: string, madreId: string | null, utilCentesimas: number | null = 100): NodoDeRama => ({
  parcelaId,
  madreId,
  codigo: parcelaId,
  nombre: parcelaId.toUpperCase(),
  utilCentesimas,
});

const ocupa = (
  parcelaId: string,
  areaCentesimas: number,
  cambios: Partial<OcupacionEnLaRama> = {},
): OcupacionEnLaRama => ({
  parcelaId,
  areaCentesimas,
  cicloId: `ciclo-${parcelaId}`,
  desde: '2026-05-01',
  hasta: null,
  asociado: false,
  ...cambios,
});

const ARBOL = [nodo('terreno', null), nodo('seccion', 'terreno', 50), nodo('pante', 'seccion', 25)];

describe('árbol de un terreno sembrado', () => {
  it('sube de la división al terreno y suma lo de abajo en cada nivel', () => {
    const tierra = new TierraSembrada(ARBOL, [ocupa('terreno', 10), ocupa('pante', 20)]);

    expect(tierra.conAncestros('pante').map((n) => n.parcelaId)).toEqual(['pante', 'seccion', 'terreno']);
    expect(tierra.ocupacionDe('seccion').map((o) => o.parcelaId)).toEqual(['pante']);
    expect(tierra.ocupacionDe('terreno')).toHaveLength(2);
    expect([tierra.tieneDivisiones('terreno'), tierra.tieneDivisiones('pante')]).toEqual([true, false]);
  });

  it('avisa el terreno sembrado dos veces, y no el que cabe ni la parcela sin divisiones', () => {
    const doble = new TierraSembrada(ARBOL, [ocupa('terreno', 90), ocupa('seccion', 15)]);
    const justo = new TierraSembrada(ARBOL, [ocupa('terreno', 85), ocupa('seccion', 15)]);
    const sola = new TierraSembrada([nodo('sola', null)], [ocupa('sola', 200)]);

    expect(doble.sembradaDosVeces('ciclo-seccion', ['seccion'])).toEqual([
      { terreno: 'TERRENO', terrenoSembrado: true, divisiones: ['SECCION'] },
    ]);
    expect(justo.sembradaDosVeces('ciclo-seccion', ['seccion'])).toEqual([]);
    expect(sola.sembradaDosVeces('ciclo-sola', ['sola'])).toEqual([]);
  });

  it('dice cuando son las divisiones las que suman más que el terreno', () => {
    const tierra = new TierraSembrada(
      [nodo('terreno', null), nodo('a', 'terreno', 60), nodo('b', 'terreno', 60)],
      [ocupa('a', 60), ocupa('b', 60)],
    );

    expect(tierra.sembradaDosVeces('ciclo-a', ['a'])).toEqual([
      { terreno: 'TERRENO', terrenoSembrado: false, divisiones: ['A', 'B'] },
    ]);
  });
});

describe('área que no cabe en un terreno', () => {
  const pedir = (areaCentesimas: number) => [{ parcelaId: 'terreno', areaCentesimas }];
  const siembra = {
    terrenoId: 'terreno',
    cicloId: 'editado',
    rango: { desde: '2026-05-01', hasta: null },
    utilCentesimas: 100,
    conDivisiones: true,
  };
  const guardado = ocupa('terreno', 90, { cicloId: 'editado' });
  const otro = ocupa('seccion', 15);

  it('cabe o dice cuánto quedaría sembrado', () => {
    const nueva = { ...siembra, ocupaciones: [otro], cicloId: null };

    expect(areaQueNoCabe({ ...nueva, pedidas: pedir(85) })).toBeNull();
    expect(areaQueNoCabe({ ...nueva, pedidas: pedir(90) })?.ocupadaCentesimas).toBe(105);
  });

  it('lo que ya se pasaba se edita sin subir el área', () => {
    const ocupaciones = [guardado, otro];

    expect(areaQueNoCabe({ ...siembra, ocupaciones, pedidas: pedir(90) })).toBeNull();
    expect(areaQueNoCabe({ ...siembra, ocupaciones, pedidas: pedir(91) })?.ocupadaCentesimas).toBe(106);
    expect(
      areaQueNoCabe({ ...siembra, ocupaciones, pedidas: pedir(90), conDivisiones: false })?.ocupadaCentesimas,
    ).toBe(105);
  });

  it('no se admite mover las fechas sobre otra siembra con la que no se cruzaba', () => {
    const antes = ocupa('terreno', 90, { cicloId: 'editado', desde: '2026-01-01', hasta: '2026-02-01' });
    const ocupaciones = [antes, otro];

    expect(areaQueNoCabe({ ...siembra, ocupaciones, pedidas: pedir(90) })?.ocupadaCentesimas).toBe(105);
  });
});

const FACTORES = { metrosPorVara: 0.835905, varasCuadradasPorManzana: 10_000, varasCuadradasPorCaballeria: 645_816 };
const manzanas = (cantidad: string) =>
  aCentesimasDeM2(cantidad, { unidad: 'manzana', varasPorLadoDeCuerda: null }, FACTORES);

/** Un terreno de `total` manzanas partido en `partes` iguales de `cada` una, todas sembradas. */
function dividido({ total, partes, cada }: { total: string; partes: number; cada: string }) {
  const pantes = Array.from({ length: partes }, (_, i) => `pante-${i}`);
  const nodos = [nodo('terreno', null, manzanas(total)), ...pantes.map((id) => nodo(id, 'terreno', manzanas(cada)))];
  return { pantes, nodos, ocupaciones: pantes.map((id) => ocupa(id, manzanas(cada))) };
}

describe('el redondeo de las medidas', () => {
  it.each([
    { total: '100', partes: 20, cada: '5' },
    { total: '20', partes: 4, cada: '5' },
    { total: '10', partes: 20, cada: '0.5' },
    { total: '1', partes: 2, cada: '0.5' },
  ])('un terreno de $total mz bien dividido en $partes se siembra completo', (caso) => {
    const { pantes, nodos, ocupaciones } = dividido(caso);
    const pedidas = ocupaciones.map(({ parcelaId, areaCentesimas }) => ({ parcelaId, areaCentesimas }));
    const siembra = { terrenoId: 'terreno', cicloId: null, rango: { desde: '2026-05-01', hasta: null } };
    const terreno = { utilCentesimas: manzanas(caso.total), ocupaciones: [], conDivisiones: true };

    expect(areaQueNoCabe({ ...siembra, ...terreno, pedidas })).toBeNull();
    expect(new TierraSembrada(nodos, ocupaciones).sembradaDosVeces('ciclo-pante-0', [pantes[0]!])).toEqual([]);
  });

  it('lo que pasa de una centésima por parte sumada sí se rechaza', () => {
    const pedidas = [
      { parcelaId: 'a', areaCentesimas: 50 },
      { parcelaId: 'b', areaCentesimas: 53 },
    ];
    const siembra = { terrenoId: 'terreno', cicloId: null, rango: { desde: '2026-05-01', hasta: null } };

    const suma = areaQueNoCabe({ ...siembra, pedidas, utilCentesimas: 100, ocupaciones: [], conDivisiones: true });

    expect(suma?.ocupadaCentesimas).toBe(103);
  });
});

describe('relevo en una división y siembra en otra', () => {
  const lotes = [nodo('terreno', null, 100), nodo('a', 'terreno', 70), nodo('b', 'terreno', 30)];
  const tabaco = ocupa('a', 70, { cicloId: 'tabaco', desde: '2026-10-01', hasta: '2027-03-31' });
  const milpa = ocupa('a', 70, { cicloId: 'milpa', desde: '2027-05-01', hasta: '2027-09-30' });
  const papaya = ocupa('b', 30, { cicloId: 'papaya', desde: '2027-01-01' });
  const siembra = { terrenoId: 'terreno', cicloId: null, utilCentesimas: 100, conDivisiones: true };

  it('cabe: lo que no coincide en el tiempo no se suma', () => {
    const pedidas = [{ parcelaId: 'b', areaCentesimas: 30 }];

    expect(areaQueNoCabe({ ...siembra, rango: papaya, pedidas, ocupaciones: [tabaco, milpa] })).toBeNull();
    expect(new TierraSembrada(lotes, [tabaco, milpa, papaya]).sembradaDosVeces('papaya', ['b'])).toEqual([]);
  });

  it('el aviso nombra solo lo que coincide en la fecha más llena', () => {
    const lotesB = [...lotes, nodo('c', 'terreno', 30)];
    const extra = ocupa('c', 20, { cicloId: 'extra', desde: '2027-06-01' });

    const [doble] = new TierraSembrada(lotesB, [tabaco, milpa, papaya, extra]).sembradaDosVeces('papaya', ['b']);

    expect(doble?.divisiones).toEqual(['A', 'B', 'C']);
  });
});
