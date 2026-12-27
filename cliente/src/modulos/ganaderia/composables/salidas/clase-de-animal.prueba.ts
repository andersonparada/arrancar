import { describe, expect, it } from 'vitest';
import { claseElegida, opcionesDeClase, valorDeClase } from './clase-de-animal';

const textos = (especie: Parameters<typeof opcionesDeClase>[0]) => opcionesDeClase(especie).map(({ texto }) => texto);

describe('qué es cada animal comprado', () => {
  it('ofrece hembras y machos de la especie, y dice el sexo solo si se llaman igual', () => {
    expect(textos('bovino')).toEqual(expect.arrayContaining(['Vaca', 'Novilla', 'Toro', 'Novillo']));
    expect(textos('bovino')).not.toContain('Vaca (hembra)');
    expect(textos('asnal')).toEqual(
      expect.arrayContaining(['Cría de burro (hembra)', 'Cría de burro (macho)', 'Burra']),
    );
  });

  it('lo elegido lleva el sexo y la categoría, de ida y vuelta', () => {
    for (const { valor } of opcionesDeClase('asnal')) expect(valorDeClase(claseElegida(valor)!)).toBe(valor);
    expect(claseElegida(null)).toBeNull();
  });
});
