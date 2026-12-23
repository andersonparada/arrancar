import { describe, expect, it } from 'vitest';
import { asuetoDe, JORNAL_2027, marzo, permisoEn, semanaDeMarzo } from './dia-de-descanso.soporte.js';
import { asignadoDe, montoDe, reciboDe, SEMANA, tramoDe } from './entrada-de-ejemplo.soporte.js';
import type { CondicionDeOtraFecha, EntradaDeCalculo } from './entrada.js';
import { NADA_PAGADO } from './ya-pagado.js';

/** El grupo A es semanal (lunes); el B, quincenal anclado en jueves: sus semanas empiezan el 5 de marzo. */
const GRUPO_A = { desde: SEMANA.desde, hasta: '2026-03-04' };
const ANCLA_EN_JUEVES = '2026-01-01';

const delGrupoB = (
  rango = { desde: '2026-03-05', hasta: '2026-03-15' },
  fechaAncla: string = ANCLA_EN_JUEVES,
): CondicionDeOtraFecha => ({ ...rango, tipoDePago: 'jornal', unidadDelSalario: 'dia', pagada: true, fechaAncla });

/** La complementaria del grupo A: lunes y martes pagados (Q42.12), olvidado el miércoles; B trabajó jueves y viernes. */
const complementariaDeA = (cambios: Partial<EntradaDeCalculo> = {}) =>
  reciboDe(
    semanaDeMarzo({
      complementaria: true,
      tramos: [tramoDe(GRUPO_A, JORNAL_2027, [asignadoDe('jornal')])],
      condicionesDeOtrasFechas: [delGrupoB()],
      novedades: marzo(4),
      yaPagado: {
        ...NADA_PAGADO,
        septimo: new Map([[SEMANA.desde, { monto: 4_212, laborados: '2.00' }]]),
        novedades: marzo(2, 3, 5, 6),
      },
      ...cambios,
    }),
  );

const avisa = (recibo: ReturnType<typeof complementariaDeA>) =>
  recibo.avisos.some(({ codigo }) => codigo === 'septimo_de_grupo_con_otra_semana');

describe('complementaria con otro grupo cuyas semanas empiezan otro día (PL-DESC-a)', () => {
  it('compara solo sus días contra lo pagado con sus semanas y avisa: Q63.18 − Q42.12', () => {
    const recibo = complementariaDeA();

    expect(montoDe(recibo, 'SEPTIMO')).toBe(2_106);
    expect(avisa(recibo)).toBe(true);
  });

  it('tampoco cuentan el asueto ni el permiso con goce del otro grupo', () => {
    const recibo = complementariaDeA({
      asuetos: [asuetoDe('2026-03-05')],
      yaPagado: {
        ...NADA_PAGADO,
        septimo: new Map([[SEMANA.desde, { monto: 4_212, laborados: '2.00' }]]),
        novedades: [...marzo(2, 3), permisoEn('2026-03-06')],
      },
    });

    expect(montoDe(recibo, 'SEPTIMO')).toBe(2_106);
  });

  it('con el ancla en otra fecha del mismo día de la semana, cuentan todos sin aviso', () => {
    const recibo = complementariaDeA({ condicionesDeOtrasFechas: [delGrupoB(undefined, '2026-01-05')] });

    // 5 días × Q126.36 ÷ 6 = Q105.30, menos Q42.12
    expect(montoDe(recibo, 'SEPTIMO')).toBe(6_318);
    expect(avisa(recibo)).toBe(false);
  });

  it('los días anteriores al período siguen contando, como en su ordinaria', () => {
    const periodo = { desde: '2026-03-04', hasta: SEMANA.hasta };
    const recibo = complementariaDeA({
      periodo,
      tramos: [tramoDe({ desde: periodo.desde, hasta: '2026-03-04' }, JORNAL_2027, [asignadoDe('jornal')])],
      condicionesDeOtrasFechas: [delGrupoB({ desde: '2026-03-02', hasta: '2026-03-03' }), delGrupoB()],
      novedadesPrevias: marzo(2, 3),
      yaPagado: { ...NADA_PAGADO, septimo: new Map([[SEMANA.desde, { monto: 4_212, laborados: '2.00' }]]) },
    });

    expect(montoDe(recibo, 'SEPTIMO')).toBe(2_106);
  });
});
