import { describe, expect, it } from 'vitest';
import { diasEn, JORNAL_2027, semanaDeMarzo } from './dia-de-descanso.soporte.js';
import { asignadoDe, montoDe, reciboDe, tramoDe } from './entrada-de-ejemplo.soporte.js';
import type { EntradaDeCalculo } from './entrada.js';
import { NADA_PAGADO } from './ya-pagado.js';

/**
 * PL-RANGO: la ordinaria y el séptimo de la semana del 23 de febrero al 1 de marzo, que la planilla semanal de otro grupo
 * ya pagó completa (Q126.36).
 */
const PAGADA = { ...NADA_PAGADO, septimo: new Map([['2026-02-23', { monto: 12_636, laborados: '6.00' }]]) };
const SEMANA_PREVIA = ['2026-02-23', '2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28'];

const quincena = (desde: string, cambios: Partial<EntradaDeCalculo> = {}) => {
  const periodo = { desde, hasta: '2026-03-15' };
  return semanaDeMarzo({
    periodo,
    periodicidad: 'quincenal',
    tramos: [tramoDe(periodo, JORNAL_2027, [asignadoDe('jornal')])],
    novedadesPrevias: diasEn(...SEMANA_PREVIA),
    yaPagado: PAGADA,
    ...cambios,
  });
};

const septimo = (entrada: EntradaDeCalculo) =>
  montoDe(reciboDe({ ...entrada, novedades: diasEn('2026-03-02') }), 'SEPTIMO');

/** El de la semana del 2 de marzo, con su único día: 126.36 ÷ 6. */
const DE_LA_SEMANA_SIGUIENTE = 2_106;

describe('el séptimo que otro grupo ya pagó, en una ordinaria (PL-RANGO)', () => {
  it('la quincena que empieza en el último día de la semana no lo vuelve a pagar', () => {
    expect(septimo(quincena('2026-03-01'))).toBe(DE_LA_SEMANA_SIGUIENTE);
  });

  it('si la otra planilla cubrió días hábiles del período, no se resta para no pagar de menos', () => {
    const tramo = tramoDe({ desde: '2026-02-28', hasta: '2026-03-15' }, JORNAL_2027, [asignadoDe('jornal')]);
    const otra = { desde: '2026-02-27', hasta: '2026-02-27', fechaAncla: '2026-01-05', pagada: true };
    const entrada = quincena('2026-02-27', {
      tramos: [tramo],
      novedadesPrevias: diasEn(...SEMANA_PREVIA.slice(0, 4)),
      condicionesDeOtrasFechas: [{ ...JORNAL_2027, ...otra }],
    });

    const recibo = reciboDe({ ...entrada, novedades: diasEn('2026-02-28') });

    // 5 × 126.36 ÷ 6 = Q105.30, sin restar.
    expect(montoDe(recibo, 'SEPTIMO')).toBe(10_530);
  });
});
