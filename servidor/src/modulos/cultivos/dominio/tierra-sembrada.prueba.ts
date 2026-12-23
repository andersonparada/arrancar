import { describe, expect, it } from 'vitest';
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
  const siembra = {
    cicloId: 'editado',
    rango: { desde: '2026-05-01', hasta: null },
    utilCentesimas: 100,
    conDivisiones: true,
  };
  const guardado = ocupa('terreno', 90, { cicloId: 'editado' });
  const otro = ocupa('seccion', 15);

  it('cabe o dice cuánto quedaría sembrado', () => {
    const nueva = { ...siembra, ocupaciones: [otro], cicloId: null };

    expect(areaQueNoCabe({ ...nueva, pedidaCentesimas: 85 })).toBeNull();
    expect(areaQueNoCabe({ ...nueva, pedidaCentesimas: 90 })).toBe(105);
  });

  it('lo que ya se pasaba se edita sin subir el área', () => {
    const ocupaciones = [guardado, otro];

    expect(areaQueNoCabe({ ...siembra, ocupaciones, pedidaCentesimas: 90 })).toBeNull();
    expect(areaQueNoCabe({ ...siembra, ocupaciones, pedidaCentesimas: 91 })).toBe(106);
    expect(areaQueNoCabe({ ...siembra, ocupaciones, pedidaCentesimas: 90, conDivisiones: false })).toBe(105);
  });

  it('no se admite mover las fechas sobre otra siembra con la que no se cruzaba', () => {
    const antes = ocupa('terreno', 90, { cicloId: 'editado', desde: '2026-01-01', hasta: '2026-02-01' });
    const ocupaciones = [antes, otro];

    expect(areaQueNoCabe({ ...siembra, ocupaciones, pedidaCentesimas: 90 })).toBe(105);
  });
});
