import { describe, expect, it } from 'vitest';
import { calcularDiasDelGoce, type DatosDeLosDias } from './dias-del-goce.js';

/** El 4 de enero de 2027 es lunes: semana de lunes a domingo con seis días hábiles. */
const goce = (primerDia: string, diasHabiles: number, datos: Partial<DatosDeLosDias> = {}) =>
  calcularDiasDelGoce({ primerDia, diasHabiles, fechaAncla: '2027-01-04', diasDeLaSemana: 6, asuetos: [], ...datos });

const SEMANA_SANTA = [
  { fecha: '2027-03-25', medioDia: false },
  { fecha: '2027-03-26', medioDia: false },
  { fecha: '2027-03-27', medioDia: false },
];

describe('los días de un goce', () => {
  it('15 hábiles desde el lunes 1 de marzo terminan el 17: 17 días y regresa el 18', () => {
    expect(goce('2027-03-01', 15)).toMatchObject({ hasta: '2027-03-17', diasCalendario: 17, regreso: '2027-03-18' });
  });

  it('desde un jueves, el domingo que cierra la semana gozada es del goce', () => {
    expect(goce('2027-03-04', 15)).toMatchObject({ hasta: '2027-03-21', diasCalendario: 18, regreso: '2027-03-22' });
  });

  it('los asuetos de Semana Santa van dentro del goce y no gastan día', () => {
    const calculado = goce('2027-03-22', 6, { asuetos: SEMANA_SANTA });
    expect(calculado).toMatchObject({ hasta: '2027-03-31', diasCalendario: 10 });
  });

  it('de jueves a sábado son tres días: el domingo de una semana trabajada a medias no es del goce', () => {
    expect(goce('2027-03-11', 3)).toMatchObject({ hasta: '2027-03-13', diasCalendario: 3, regreso: '2027-03-15' });
  });

  it('el 24 de diciembre gasta medio día; si lo pedido se pasa por medio, se guarda lo pedido', () => {
    const calculado = goce('2027-12-23', 2, { asuetos: [{ fecha: '2027-12-24', medioDia: true }] });
    expect(calculado.dias.map(({ gasta }) => gasta)).toEqual([1, 0.5, 1]);
    expect(calculado).toMatchObject({ hasta: '2027-12-25', diasHabiles: 2 });
  });

  it('con semana de cinco días el sábado no gasta: 15 hábiles desde un lunes son 21 días', () => {
    expect(goce('2027-03-01', 15, { diasDeLaSemana: 5 })).toMatchObject({ diasCalendario: 21, hasta: '2027-03-21' });
    expect(goce('2027-03-01', 6, { sabadoLibre: true })).toMatchObject({ hasta: '2027-03-08' });
  });

  it('no empieza en descanso ni admite cantidades que no sean medios días', () => {
    expect(() => goce('2027-03-07', 1)).toThrow('empieza en un día hábil');
    expect(() => goce('2027-03-01', 1.2)).toThrow('medios días');
    expect(() => goce('2027-03-01', 59)).toThrow('60 días');
  });
});
