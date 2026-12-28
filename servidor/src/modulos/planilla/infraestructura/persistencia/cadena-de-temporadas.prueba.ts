/**
 * PL-20a: temporada con finiquito en marzo, recontratación en mayo y finiquito tardío de la primera. Lo pagado se resta
 * solo entre relaciones que enlazan su antigüedad, en los dos sentidos.
 */
import { describe, expect, it } from 'vitest';
import { historialDeLaCadena } from '../../aplicacion/historial-de-la-cadena.js';
import type { HistorialDeLaPersona } from '../../aplicacion/puertos/puertos-de-finiquito.js';
import type { RelacionDeLaCadena } from './cadena-de-relaciones.drizzle.js';
import { relacionesEnCadena } from './condiciones-de-la-cadena.drizzle.js';

const relacion = (id: string, fechas: { inicio: string; fin: string | null; antiguedad?: string }) => ({
  id,
  trabajadorId: 't',
  fechaDeInicio: fechas.inicio,
  fechaDeFin: fechas.fin,
  antiguedadDesde: fechas.antiguedad ?? fechas.inicio,
  conFiniquito: false,
  condiciones: [],
});

const PRIMERA = relacion('primera', { inicio: '2027-01-04', fin: '2027-03-31' });

const pago = (relacionId: string, monto: number) => ({
  prestacion: 'bono_14' as const,
  periodo: '2026-07-01',
  monto,
  hasta: '2027-07-09',
  relacionId,
});

const HISTORIAL: HistorialDeLaPersona = {
  recibos: [],
  pagos: [pago('primera', 91_611), pago('segunda', 62_127)],
  goces: [],
  provisiones: [],
};

/** Los montos que restan al liquidar una de las dos relaciones. */
function restanA(id: string, todas: RelacionDeLaCadena[]) {
  const propia = todas.find((otra) => otra.id === id)!;
  const cadena = relacionesEnCadena([propia], todas).get(id)!;
  const historial = historialDeLaCadena(HISTORIAL, {
    relacionId: id,
    antiguedadDesde: propia.antiguedadDesde,
    cadena,
  });
  return historial.pagos.map(({ monto }) => monto);
}

describe('lo pagado por la cadena de antigüedad', () => {
  it('sin heredar antigüedad, lo de la temporada nueva no resta al finiquito tardío de la primera, ni al revés', () => {
    const todas = [PRIMERA, relacion('segunda', { inicio: '2027-05-03', fin: null })];

    expect(restanA('primera', todas)).toEqual([91_611]);
    expect(restanA('segunda', todas)).toEqual([62_127]);
  });

  it('si la segunda hereda la antigüedad, lo de cada una resta a la otra', () => {
    const segunda = relacion('segunda', { inicio: '2027-05-03', fin: null, antiguedad: '2027-01-04' });

    expect(restanA('primera', [PRIMERA, segunda])).toEqual([91_611, 62_127]);
    expect(restanA('segunda', [PRIMERA, segunda])).toEqual([91_611, 62_127]);
  });
});

describe('lo pagado después de cerrar el período', () => {
  it('resta solo a la relación a la que cuenta, aunque no haya conservado la antigüedad', () => {
    const tercera = relacion('tercera', { inicio: '2027-07-05', fin: null });
    const todas = [PRIMERA, relacion('segunda', { inicio: '2027-05-03', fin: '2027-06-30' }), tercera];
    const historial: HistorialDeLaPersona = {
      ...HISTORIAL,
      pagos: [{ ...pago('tercera', 500), cuentaPara: 'segunda' }],
    };
    const restan = (id: string) =>
      historialDeLaCadena(historial, {
        relacionId: id,
        antiguedadDesde: todas.find((otra) => otra.id === id)!.antiguedadDesde,
        cadena: relacionesEnCadena([todas.find((otra) => otra.id === id)!], todas).get(id)!,
      }).pagos.map(({ monto }) => monto);

    expect(restan('segunda')).toEqual([500]);
    expect(restan('primera')).toEqual([]);
  });
});
