import { describe, expect, it } from 'vitest';
import { aEntero } from '../fraccion.js';
import { sumaEnLaVentana } from './promedios.js';
import type { ReciboHistorico, RelacionEnCadena } from './tipos.js';

/**
 * ENERO-1 (contador, 1c): el recibo de la semana guarda la semana entera de la planilla; lo ganado se reparte solo entre
 * los días de la relación, no entre siete. Lunes a miércoles: tres jornales de Q128 y su séptimo, Q448.
 */
const semana = (relacionId: string): ReciboHistorico => ({
  relacionId,
  desde: '2027-03-01',
  hasta: '2027-03-07',
  baseOrdinaria: 44_800,
  baseVacaciones: 44_800,
});

const suma = (recibo: ReciboHistorico, ventana: { desde: string; hasta: string }, cadena: RelacionEnCadena[]) =>
  aEntero(sumaEnLaVentana([recibo], { ventana, base: 'baseOrdinaria', cadena }));

const relacion = (relacionId: string, desde: string, hasta: string | null) => ({ relacionId, desde, hasta });

describe('el recibo de una semana que la relación no llena', () => {
  it('quien se va el miércoles conserva los Q448, no 3/7 (Q21.33 de aguinaldo y otro tanto de Bono 14)', () => {
    const cadena = [relacion('a', '2026-01-05', '2027-03-03')];

    const contado = suma(semana('a'), { desde: '2026-12-01', hasta: '2027-03-03' }, cadena);

    expect(contado).toBe(44_800);
    expect(Math.round((contado - 19_200) / 12)).toBe(2_133);
  });

  it('quien entra el miércoles y la semana cruza el borde reparte entre sus días', () => {
    const cadena = [relacion('a', '2027-03-03', null)];

    expect(suma(semana('a'), { desde: '2027-03-04', hasta: '2027-12-31' }, cadena)).toBe(35_840);
    expect(suma(semana('a'), { desde: '2027-03-01', hasta: '2027-12-31' }, cadena)).toBe(44_800);
  });

  it('con la relación vigente toda la semana se sigue repartiendo por días calendario', () => {
    const cadena = [relacion('a', '2026-01-05', null)];

    expect(suma(semana('a'), { desde: '2027-03-01', hasta: '2027-03-03' }, cadena)).toBe(19_200);
  });

  it('el recibo de una relación que no está en la cadena no entra (ENERO-2: antes se contaba otra vez)', () => {
    const cadena = [relacion('b', '2027-03-04', null)];

    expect(suma(semana('a'), { desde: '2027-03-04', hasta: '2027-12-31' }, cadena)).toBe(0);
  });
});
