import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Novedad } from '../../servicios/novedades.api';
import type { Planilla, Recibo } from '../../servicios/planillas.api';
import { filtroDeGoces, vacacionesDelPeriodo } from './ausentes-por-vacaciones';

const planilla = { estado: 'calculada', desde: '2027-01-11', hasta: '2027-01-17', grupoDePagoId: 'g' } as Planilla;

const goce = (trabajadorId: string, [fecha, dias]: [string, string], cambios: Partial<Novedad> = {}) =>
  ({
    trabajadorId,
    fecha,
    cantidad: dias,
    motivoDeAusencia: 'vacaciones',
    estado: 'vigente',
    pagoDeVacaciones: 'planilla',
    ...cambios,
  }) as Novedad;

const recibos = [{ trabajadorId: 'rosa' }] as Recibo[];

beforeEach(() => setActivePinia(createPinia()));

describe('quién falta en la planilla por vacaciones', () => {
  const novedades = [
    goce('hugo', ['2027-01-04', '17']),
    goce('rosa', ['2027-01-15', '3']),
    goce('antes', ['2027-01-04', '7']),
    goce('sueldo', ['2027-01-12', '2'], { pagoDeVacaciones: 'con_su_sueldo' }),
    goce('falta', ['2027-01-12', '2'], { motivoDeAusencia: 'injustificada' }),
  ];

  it('separa a quien no aparece de quien aparece con menos días, con sus fechas', () => {
    const { noAparecen, conMenosDias, estaran } = vacacionesDelPeriodo(planilla, novedades, recibos);

    expect(noAparecen.map((p) => p.trabajadorId)).toEqual(['hugo']);
    expect(noAparecen[0]!.fechas).toMatch(/^del .*04.* al .*20/);
    expect(conMenosDias.map((p) => p.trabajadorId)).toEqual(['rosa']);
    expect(estaran).toEqual([]);
  });

  it('sin calcular dice quiénes estarán de vacaciones', () => {
    const { estaran } = vacacionesDelPeriodo({ ...planilla, estado: 'borrador' }, novedades, []);

    expect(estaran.map((p) => p.trabajadorId)).toEqual(['hugo', 'rosa']);
  });

  it('pide solo los goces que tocan el período, aunque hayan empezado antes', () => {
    expect(filtroDeGoces(planilla)).toEqual({
      grupoDePagoId: 'g',
      motivo: 'vacaciones',
      terminaDesde: '2027-01-11',
      hasta: '2027-01-17',
    });
  });

  it('aprobada, pide solo los goces que ya estaban registrados al calcularla', () => {
    const calculadaEn = '2027-01-18T10:00:00.000Z';

    for (const estado of ['aprobada', 'pagada'] as const) {
      expect(filtroDeGoces({ ...planilla, estado, calculadaEn })).toMatchObject({ registradasHasta: calculadaEn });
    }
    expect(filtroDeGoces({ ...planilla, calculadaEn })).not.toHaveProperty('registradasHasta');
  });
});
