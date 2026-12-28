import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { NovedadNoAdmitidaEnPrestacion } from './errores-de-prestacion.js';
import { Planilla } from './planilla.js';

const bono = () =>
  Planilla.crear(Identificador.nuevo(), {
    datos: {
      grupoDePagoId: Identificador.nuevo().valor,
      tipo: 'bono_14',
      complementaA: null,
      periodoDePrestacion: '2026-07-01',
      desde: '2027-07-09',
      hasta: '2027-07-09',
      fechaDePago: '2027-07-09',
      fechaDeDevengo: '2027-07-09',
      mesDeSeguridadSocial: '2027-07-01',
      localidadId: null,
    },
    numeracion: { numero: 1, anio: 2027 },
  });

describe('la planilla de una prestación anual', () => {
  it('no admite novedades ni en borrador', () => {
    expect(() => bono().exigirBorradorParaNovedades()).toThrow(NovedadNoAdmitidaEnPrestacion);
  });

  it('al reprogramarla, todas sus fechas pasan a la de pago', () => {
    const planilla = bono();
    planilla.reprogramarPrestacion('2027-08-02');

    expect(planilla.instantanea()).toMatchObject({
      desde: '2027-08-02',
      hasta: '2027-08-02',
      fechaDePago: '2027-08-02',
      fechaDeDevengo: '2027-08-02',
      mesDeSeguridadSocial: '2027-08-01',
    });
  });
});
