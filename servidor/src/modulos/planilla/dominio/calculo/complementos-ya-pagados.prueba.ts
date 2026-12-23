import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  SEMANA,
  asignadoDe,
  codigosDeAviso,
  montoDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import { DIAS, LUNES, dia, entradaDelCaso, jornalDe, tarea, type Caso } from './complementos.soporte.js';
import type { CondicionDeCalculo, ConceptoAsignado, NovedadDeCalculo } from './entrada.js';
import { NADA_PAGADO, SIN_COMPLEMENTOS, type ComplementoPagado } from './ya-pagado.js';

/** La complementaria del lunes: una tarea de Q5 olvidada sobre un día que otra planilla ya pagó. */
function complementaria(datos: { antes: NovedadDeCalculo; pagado: Partial<ComplementoPagado> }) {
  const olvidada = tarea('5.0000', { fecha: LUNES, parteDelDia: '0.2500', id: 'olvidada' });
  const yaPagado = {
    ...NADA_PAGADO,
    novedades: [datos.antes],
    complementos: new Map([[LUNES, { ...SIN_COMPLEMENTOS, ...datos.pagado }]]),
  };
  return {
    condicion: jornalDe(13_000),
    novedades: [olvidada],
    cambios: { complementaria: true, yaPagado },
  } satisfies Caso;
}

const porDia = dia({ fecha: LUNES, precio: '100.0000' });

const complementos = (caso: Caso) => {
  const recibo = reciboDe(entradaDelCaso(caso));
  return [montoDe(recibo, 'COMPL_MINIMO'), montoDe(recibo, 'COMPL_JORNAL')];
};

describe('complementaria: lo ya pagado en un complemento cubre al otro', () => {
  it.each(['destajo_y_horas' as const, 'todos' as const])(
    'con %s y Q30.00 ya pagados al jornal, el día no se completa otra vez',
    (complementoAlMinimo) => {
      const caso = {
        ...complementaria({ antes: porDia, pagado: { jornal: 3_000 } }),
        reglas: { complementoAlMinimo },
      };

      expect(complementos(caso)).toEqual([0, 0]);
      expect(codigosDeAviso(reciboDe(entradaDelCaso(caso)))).toContain('complemento_ya_pagado');
    },
  );

  it('paga solo la diferencia cuando lo ya pagado no alcanza', () => {
    const caso = complementaria({ antes: porDia, pagado: { jornal: 1_000 } });

    expect(complementos(caso).reduce((suma, monto) => suma + monto, 0)).toBe(13_000 - 10_500 - 1_000);
  });

  it('lo pagado al mínimo cubre el jornal', () => {
    const antes = tarea('100.0000', { fecha: LUNES });
    const caso = complementaria({ antes, pagado: { minimo: 3_000 } });

    expect(complementos(caso)).toEqual([0, 0]);
  });
});

/** Seis días con una tarea de Q20.00, con lo que la condición ya paga por cada uno. */
function semanaConCondicion(condicion: CondicionDeCalculo, asignado: ConceptoAsignado, precio = '20.0000') {
  return {
    novedades: DIAS.map((fecha) => tarea(precio, { fecha })),
    cambios: { tramos: [tramoDe(SEMANA, condicion, [asignado, asignadoDe('destajo', { valor: '99.00' })])] },
  } satisfies Caso;
}

describe('complementos: lo que ya paga la condición no se completa otra vez', () => {
  const mixto: CondicionDeCalculo = {
    ...CONDICION_DE_JORNAL,
    tipoDePago: 'mixto',
    salarioBase: 400_000,
    unidadDelSalario: 'mes',
  };

  it('mixto con salario mensual por SUELDO: ni mínimo ni jornal, y el séptimo de siempre', () => {
    const caso = semanaConCondicion(mixto, asignadoDe('sueldo_ordinario'));

    expect(complementos(caso)).toEqual([0, 0]);
    expect(montoDe(reciboDe(entradaDelCaso(caso)), 'SEPTIMO')).toBe(2_000);
  });

  it('jornal de Q100 más un monto fijo ordinario de Q200: ya supera el mínimo', () => {
    const bono = asignadoDe('sueldo_ordinario', { valor: '200.00' });
    const caso = {
      ...semanaConCondicion(jornalDe(10_000), bono),
      novedades: DIAS.map((fecha) => dia({ fecha })),
    };
    const conJornal = {
      ...caso,
      cambios: { tramos: [tramoDe(SEMANA, jornalDe(10_000), [bono, asignadoDe('jornal')])] },
    };

    expect(complementos(conJornal)).toEqual([0, 0]);
    expect(montoDe(reciboDe(entradaDelCaso(conJornal)), 'SEPTIMO')).toBe(10_000);
  });

  it('el monto fijo cuenta para el mínimo, pero no rebaja el jornal pactado', () => {
    const bono = asignadoDe('sueldo_ordinario', { valor: '210.00' });
    const caso = semanaConCondicion(jornalDe(13_000), bono, '90.0000');

    // Por día: Q90 de la tarea y Q30 del monto; Q6.36 al mínimo y Q33.64 al jornal, Q130.00 más los Q30.00.
    expect(complementos(caso)).toEqual([6 * 636, 6 * 3_364]);
  });

  it('en la complementaria, a un día nuevo la condición no le pagó nada', () => {
    const caso = semanaConCondicion(mixto, asignadoDe('sueldo_ordinario'));
    const enComplementaria = { ...caso, cambios: { ...caso.cambios, complementaria: true } };

    expect(complementos(enComplementaria)).not.toEqual([0, 0]);
  });
});

/** Alimentos en especie en la condición, con el consentimiento de la persona (Q200.00 son Q28.57 por día). */
const alimentos = (valor: string) => asignadoDe('especie_alimentos_campo', { valor, consentimientoEn: '2026-01-01' });

/** Un jornalero con jornal y alimentos en su condición, en la actividad que se diga. */
function conAlimentos(datos: { jornal: number; actividad?: CondicionDeCalculo['actividad']; valor?: string }) {
  const condicion = { ...jornalDe(datos.jornal), actividad: datos.actividad ?? ('agricola' as const) };
  return [tramoDe(SEMANA, condicion, [asignadoDe('jornal'), alimentos(datos.valor ?? '200.00')])];
}

describe('complementos: la especie de alimentos que paga la condición cuenta para el mínimo (C1)', () => {
  it('agrícola: Q100.00 de jornal y Q28.57 de alimentos superan el mínimo, sin complemento', () => {
    const caso = {
      novedades: DIAS.map((fecha) => dia({ fecha, minimoDiario: 12_464 })),
      cambios: { tramos: conAlimentos({ jornal: 10_000 }) },
    };
    const recibo = reciboDe(entradaDelCaso(caso));

    expect(complementos(caso)).toEqual([0, 0]);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(10_000);
    expect(montoDe(recibo, 'ESPECIE_ALIM')).toBe(17_143);
  });

  it('cuenta hasta el 30 % del dinero del día y no rebaja el jornal pactado', () => {
    const caso = {
      novedades: DIAS.map((fecha) => tarea('90.0000', { fecha })),
      cambios: { tramos: conAlimentos({ jornal: 13_000, valor: '700.00' }) },
    };

    // Por día: Q90.00 y Q27.00 de alimentos; Q9.36 al mínimo y Q30.64 al jornal, que se mide sin la especie.
    expect(complementos(caso)).toEqual([6 * 936, 6 * 3_064]);
  });

  it.each([
    ['agricola' as const, 0],
    // Q126.36 del mínimo menos Q105.00 en dinero: fuera de lo agrícola los alimentos no cuentan.
    ['no_agricola' as const, 2_136],
  ])('complementaria sobre un día ya pagado, actividad %s: al mínimo, %i', (actividad, alMinimo) => {
    const { novedades, cambios } = complementaria({ antes: porDia, pagado: {} });
    const tramos = conAlimentos({ jornal: 10_000, actividad });

    expect(complementos({ novedades, cambios: { ...cambios, tramos } })).toEqual([alMinimo, 0]);
  });
});
