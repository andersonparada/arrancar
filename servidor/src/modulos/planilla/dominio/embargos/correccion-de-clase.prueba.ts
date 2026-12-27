import { describe, expect, it } from 'vitest';
import { comoAlimentos, type AlimentosSegunElOficio, type OrdenComun } from './correccion-de-clase.js';

const oficio: AlimentosSegunElOficio = {
  inicioSegunElOficio: 'no_lo_dice',
  rigeDesde: null,
  alcanzaLoRetenido: 'no_lo_dice',
  traeAtrasos: 'no_los_ordena',
  montoDeAtrasos: null,
  alimentosAtrasadosDesde: null,
  alcanzaIndemnizacion: false,
};

const orden: OrdenComun = {
  fechaDeNotificacion: '2026-02-20',
  forma: 'cuota',
  montoTotal: null,
  enLaLiquidacion: 'no_alcanza',
  montoEnLaLiquidacion: null,
  primerPeriodoRetenido: '2026-03-08',
};

describe('un embargo común que era una pensión de alimentos', () => {
  it('queda con lo que dice el oficio, con los nombres de la base', () => {
    expect(comoAlimentos(oficio, orden)).toMatchObject({
      clase: 'embargo_alimentos',
      alcanza_indemnizacion: false,
      inicio_segun_el_oficio: 'no_lo_dice',
      trae_atrasos: 'no_los_ordena',
      alcanza_lo_retenido: 'no_lo_dice',
    });
  });

  it('acepta atrasos de más de seis meses, como el registro', () => {
    const atrasado = { ...oficio, traeAtrasos: 'si' as const, alimentosAtrasadosDesde: '2025-01-01' };

    expect(comoAlimentos(atrasado, orden)).toMatchObject({ alimentos_atrasados_desde: '2025-01-01' });
  });

  it.each([
    { caso: 'sin decir desde cuándo rige', escrito: { ...oficio, inicioSegunElOficio: null } },
    { caso: 'sin decir si alcanza lo retenido', escrito: { ...oficio, alcanzaLoRetenido: null } },
    { caso: 'atrasos sin fecha', escrito: { ...oficio, traeAtrasos: 'si' as const } },
    {
      caso: 'rige después de lo ya retenido',
      escrito: { ...oficio, inicioSegunElOficio: 'fecha' as const, rigeDesde: '2026-04-01' },
    },
    {
      caso: 'indemnización sin que la orden alcance la liquidación',
      escrito: { ...oficio, alcanzaIndemnizacion: true },
    },
  ])('rechaza $caso', ({ escrito }) => {
    expect(() => comoAlimentos(escrito, orden)).toThrow();
  });
});
