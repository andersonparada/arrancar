import { describe, expect, it } from 'vitest';
import { asuetoDe, diasEn, JORNAL_2027, marzo, permisoEn, semanaDeMarzo } from './dia-de-descanso.soporte.js';
import { asignadoDe, montoDe, reciboDe, SEMANA, tramoDe } from './entrada-de-ejemplo.soporte.js';
import type { CondicionDeOtraFecha, EntradaDeCalculo } from './entrada.js';
import { NADA_PAGADO, type YaPagado } from './ya-pagado.js';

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

/** La condición del otro grupo en esas fechas, ya cubierta por su planilla aprobada salvo que se diga otra cosa. */
const delOtroGrupo = (
  rango: { desde: string; hasta: string },
  cambios: Partial<CondicionDeOtraFecha> = {},
): CondicionDeOtraFecha => ({
  ...rango,
  tipoDePago: 'jornal',
  unidadDelSalario: 'dia',
  pagada: true,
  fechaAncla: SEMANA.desde,
  ...cambios,
});

/** Lunes y martes en el grupo A, jueves y viernes en el B; lo del miércoles varía y falta anotar un día. */
const complementaria = (rango: { desde: string; hasta: string }, cambios: Partial<EntradaDeCalculo>) => {
  const otro = rango.desde === SEMANA.desde ? GRUPO_B : GRUPO_A;
  const base = semanaDeMarzo({
    complementaria: true,
    condicionesDeOtrasFechas: [delOtroGrupo(otro)],
    tramos: [tramoDe(rango, JORNAL_2027, [asignadoDe('jornal')])],
    ...cambios,
  });
  return reciboDe(base);
};

const pagado = (cambios: Partial<YaPagado>): YaPagado => ({
  ...NADA_PAGADO,
  septimo: new Map([[SEMANA.desde, { monto: 10_530, laborados: '5.00' }]]),
  ...cambios,
});

const GRUPO_A = { desde: SEMANA.desde, hasta: '2026-03-04' };
const GRUPO_B = { desde: '2026-03-05', hasta: SEMANA.hasta };

describe('complementaria tras un cambio de grupo a media semana (§24)', () => {
  const conAsueto = (rango: typeof GRUPO_A, asueto: string, dias: { olvidado: number; yaTomados: number[] }) =>
    complementaria(rango, {
      novedades: marzo(dias.olvidado),
      yaPagado: pagado({ novedades: marzo(...dias.yaTomados) }),
      asuetos: [asuetoDe(asueto)],
    });

  it('del grupo nuevo, con el asueto del anterior: Q126.36 − Q105.30 y 1/6 de día de bonificación', () => {
    const recibo = conAsueto(GRUPO_B, '2026-03-04', { olvidado: 7, yaTomados: [2, 3, 5, 6] });

    expect(montoDe(recibo, 'SEPTIMO')).toBe(2_106);
    // Q250 × (1 + 1/6) ÷ 30
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(972);
    expect(montoDe(recibo, 'ASUETO')).toBe(0);
  });

  it('del grupo anterior, con el asueto del nuevo: Q126.36 − Q105.30', () => {
    expect(montoDe(conAsueto(GRUPO_A, '2026-03-05', { olvidado: 3, yaTomados: [2, 4, 6, 7] }), 'SEPTIMO')).toBe(2_106);
  });

  it('con el permiso con goce que acreditó la planilla del otro grupo: Q126.36 − Q105.30', () => {
    const recibo = complementaria(GRUPO_B, {
      novedades: marzo(7),
      yaPagado: pagado({ novedades: [...marzo(2, 3, 5, 6), permisoEn('2026-03-04')] }),
    });

    expect(montoDe(recibo, 'SEPTIMO')).toBe(2_106);
  });

  it('el asueto posterior al fin de la relación no cuenta', () => {
    const { trabajador } = semanaDeMarzo();
    const recibo = complementaria(GRUPO_B, {
      trabajador: { ...trabajador, finDeLaRelacion: '2026-03-06' },
      novedades: marzo(6),
      yaPagado: { ...NADA_PAGADO, novedades: marzo(2, 3, 4, 5) },
      asuetos: [asuetoDe('2026-03-07')],
    });

    // 5 días × Q126.36 ÷ 6
    expect(montoDe(recibo, 'SEPTIMO')).toBe(10_530);
  });
});

/** El sábado se olvidó; la del otro grupo trabajó dos días y tiene el asueto. */
describe('complementaria con el otro grupo sin aprobar o con sueldo (§24)', () => {
  const olvidado = (rango: typeof GRUPO_A, otra: CondicionDeOtraFecha, casos: { dia: number; asueto: string }) =>
    complementaria(rango, {
      novedades: marzo(casos.dia),
      condicionesDeOtrasFechas: [otra],
      yaPagado: {
        ...NADA_PAGADO,
        septimo: new Map([[SEMANA.desde, { monto: 4_212, laborados: '2.00' }]]),
        novedades: rango === GRUPO_B ? marzo(5, 6) : marzo(2, 3),
      },
      asuetos: [asuetoDe(casos.asueto)],
    });
  const delB = { dia: 7, asueto: '2026-03-04' };
  const delA = { dia: 3, asueto: '2026-03-05' };

  // A: lunes, martes y asueto del miércoles = Q63.18; B: Q42.12 + esta diferencia. En total Q126.36.
  it('del grupo B con A sin aprobar: el asueto de A lo paga A, Q63.18 − Q42.12', () => {
    const recibo = olvidado(GRUPO_B, delOtroGrupo(GRUPO_A, { pagada: false }), delB);

    expect(montoDe(recibo, 'SEPTIMO')).toBe(2_106);
    expect(6_318 + 4_212 + montoDe(recibo, 'SEPTIMO')).toBe(12_636);
  });

  it('del grupo A con B sin aprobar: el asueto de B lo paga B', () => {
    const recibo = complementaria(GRUPO_A, {
      novedades: marzo(3),
      condicionesDeOtrasFechas: [delOtroGrupo(GRUPO_B, { pagada: false })],
      yaPagado: {
        ...NADA_PAGADO,
        septimo: new Map([[SEMANA.desde, { monto: 2_106, laborados: '1.00' }]]),
        novedades: marzo(2),
      },
      asuetos: [asuetoDe(delA.asueto)],
    });

    expect(montoDe(recibo, 'SEPTIMO')).toBe(2_106);
  });

  it('con A aprobada a sueldo por mes, el asueto venía en el sueldo y no acredita', () => {
    const conSueldo = delOtroGrupo(GRUPO_A, { tipoDePago: 'sueldo', unidadDelSalario: 'mes' });
    const recibo = olvidado(GRUPO_B, conSueldo, delB);

    expect(montoDe(recibo, 'SEPTIMO')).toBe(2_106);
  });
});

describe('la semana entre dos planillas tras pasar de sueldo a jornal (§24)', () => {
  it('el asueto del período anterior, cubierto por el sueldo, no acredita en la ordinaria del jornal', () => {
    const base = entrada(['2026-02-26', '2026-02-27', '2026-02-28']);
    const sueldo = delOtroGrupo(
      { desde: '2026-02-01', hasta: '2026-02-28' },
      { tipoDePago: 'sueldo', unidadDelSalario: 'mes', pagada: false },
    );
    const trabajador = { ...base.trabajador, inicioDeLaRelacion: '2026-01-05' };

    // 3 días × Q126.36 ÷ 6 = Q63.18; con el asueto serían Q84.24.
    expect(montoDe(reciboDe({ ...base, trabajador, condicionesDeOtrasFechas: [sueldo] }), 'SEPTIMO')).toBe(6_318);
  });
});
