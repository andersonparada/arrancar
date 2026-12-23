import { describe, expect, it } from 'vitest';
import { asuetoDe, diasEn, JORNAL_2027, marzo, semanaDeMarzo } from './dia-de-descanso.soporte.js';
import { asignadoDe, montoDe, reciboDe, SEMANA, tramoDe } from './entrada-de-ejemplo.soporte.js';

const QUINCENA = { desde: '2026-03-01', hasta: '2026-03-15' };
const ANTES_DEL_ASUETO = ['2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19', '2026-02-20', '2026-02-21'];

/** La semana del 23 de febrero termina el 1 de marzo: su asueto del 25 quedó en la planilla anterior. */
const entrada = (trabajados: string[]) =>
  semanaDeMarzo({
    periodo: QUINCENA,
    periodicidad: 'quincenal',
    tramos: [tramoDe(QUINCENA, JORNAL_2027, [asignadoDe('jornal')])],
    novedadesPrevias: diasEn(...ANTES_DEL_ASUETO, ...trabajados),
    asuetos: [asuetoDe('2026-02-25')],
  });

describe('la semana entre dos planillas con asueto en la anterior (§24)', () => {
  it('el asueto de la planilla anterior acredita y suma a la base, sin volver a pagarse', () => {
    const recibo = reciboDe(entrada(['2026-02-23', '2026-02-24', '2026-02-26', '2026-02-27', '2026-02-28']));

    expect(montoDe(recibo, 'SEPTIMO')).toBe(12_636);
    expect(montoDe(recibo, 'ASUETO')).toBe(0);
  });

  it('un asueto anterior a la relación no cuenta', () => {
    const base = entrada(['2026-02-26', '2026-02-27', '2026-02-28']);
    const trabajador = { ...base.trabajador, inicioDeLaRelacion: '2026-02-26' };

    // 3 × 126.36 ÷ 6 = Q63.18
    expect(montoDe(reciboDe({ ...base, trabajador }), 'SEPTIMO')).toBe(6_318);
  });
});

/** La persona pasa de un grupo semanal a otro el jueves: cada planilla suma solo lo de sus tramos. */
const delGrupo = (rango: { desde: string; hasta: string }, dias: number[]) =>
  reciboDe(
    semanaDeMarzo({
      tramos: [tramoDe(rango, JORNAL_2027, [asignadoDe('jornal')])],
      novedades: marzo(...dias),
      asuetos: [asuetoDe('2026-03-04')],
    }),
  );

describe('cambio de grupo de pago a media semana con asueto (§24)', () => {
  it('el asueto del primer grupo no vuelve a contar en el segundo: Q63.18 + Q63.18', () => {
    const primera = delGrupo({ desde: SEMANA.desde, hasta: '2026-03-04' }, [2, 3]);
    const segunda = delGrupo({ desde: '2026-03-05', hasta: SEMANA.hasta }, [5, 6, 7]);

    expect(montoDe(primera, 'SEPTIMO')).toBe(6_318);
    expect(montoDe(segunda, 'SEPTIMO')).toBe(6_318);
    expect(montoDe(segunda, 'ASUETO')).toBe(0);
  });
});
