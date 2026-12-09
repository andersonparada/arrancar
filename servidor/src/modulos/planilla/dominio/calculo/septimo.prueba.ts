import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  SEMANA,
  asignadoDe,
  codigosDeAviso,
  diasDeJornal,
  entradaDeEjemplo,
  entradaDeJornalero,
  montoDe,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import { calcularRecibo } from './motor.js';

const unidades = (fecha: string, cantidad: string) =>
  novedadDe({ fecha, clase: 'unidades', conceptoId: 'destajo', cantidad });

/** Los casos de referencia de `docs/modulos/diseno-planilla.md` §22.3: semana de 6 días y jornal de Q110. */
describe('séptimo día y bonificación del jornalero (§22.3)', () => {
  it('6 días laborados: séptimo Q110 y bonificación de 7 días × Q8.33 = Q58.33', () => {
    const recibo = reciboDe(entradaDeJornalero({ novedades: diasDeJornal(6) }));

    expect(montoDe(recibo, 'JORNAL')).toBe(66_000);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(11_000);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(5_833);
    expect(recibo.diasLaborados).toBe('6.00');
    expect(recibo.diasPagados).toBe('7.00');
    expect(recibo.devengado).toBe(66_000 + 11_000 + 5_833);
  });

  it('4 días laborados: séptimo Q440 ÷ 6 = Q73.33 y bonificación (4 + 4/6) × Q8.33 = Q38.89', () => {
    const recibo = reciboDe(entradaDeJornalero({ novedades: diasDeJornal(4) }));

    expect(montoDe(recibo, 'SEPTIMO')).toBe(7_333);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(3_889);
    expect(recibo.diasPagados).toBe('4.67');
  });

  it('destajista con Q780 en la semana: séptimo Q130', () => {
    const condicion = {
      ...CONDICION_DE_JORNAL,
      tipoDePago: 'destajo' as const,
      salarioBase: null,
      unidadDelSalario: null,
    };
    const tramo = tramoDe(SEMANA, condicion, [asignadoDe('destajo', { valor: '30.00' })]);
    const novedades = [
      unidades('2026-03-02', '6'),
      unidades('2026-03-03', '5'),
      unidades('2026-03-04', '5'),
      unidades('2026-03-05', '5'),
      unidades('2026-03-06', '5'),
    ];
    const recibo = reciboDe(entradaDeJornalero({ tramos: [tramo], novedades }));

    expect(montoDe(recibo, 'DESTAJO')).toBe(78_000);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(13_000);
    expect(recibo.diasLaborados).toBe('5.00');
  });

  it('mixto con Q330 de jornal + Q300 de destajo + Q55 de horas extra: séptimo Q685 ÷ 6 = Q114.17', () => {
    const condicion = { ...CONDICION_DE_JORNAL, tipoDePago: 'mixto' as const };
    const novedades = [
      ...diasDeJornal(3),
      unidades('2026-03-05', '4'),
      unidades('2026-03-06', '3'),
      unidades('2026-03-07', '3'),
      novedadDe({ fecha: '2026-03-02', clase: 'horas', conceptoId: 'horas_extra', cantidad: '2.00' }),
    ];
    const tramo = tramoDe(SEMANA, condicion, [
      asignadoDe('jornal'),
      asignadoDe('destajo', { valor: '30.00' }),
      asignadoDe('horas_extra', { valor: '18.3333' }),
    ]);
    const recibo = reciboDe(entradaDeJornalero({ tramos: [tramo], novedades }));

    expect(montoDe(recibo, 'JORNAL')).toBe(33_000);
    expect(montoDe(recibo, 'DESTAJO')).toBe(30_000);
    expect(montoDe(recibo, 'HORAS_EXTRA')).toBe(5_500);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(11_417);
  });

  it('la línea de séptimo guarda la semana, la base, el divisor y los días laborados', () => {
    const recibo = reciboDe(entradaDeJornalero({ novedades: diasDeJornal(4) }));
    const septimo = recibo.lineas.find((linea) => linea.codigo === 'SEPTIMO');

    expect(septimo).toMatchObject({ semanaDesde: '2026-03-02', base: 44_000, valor: '6', cantidad: '4.00' });
  });
});

describe('séptimo: divisor de la empresa, tope y semanas que cruzan períodos', () => {
  it('con semana de 5 días el divisor es 5, con el tope del promedio diario', () => {
    const base = entradaDeJornalero({ novedades: diasDeJornal(4) });
    const recibo = reciboDe({ ...base, configuracion: { ...base.configuracion, septimoDiasDeLaSemana: 5 } });

    expect(montoDe(recibo, 'SEPTIMO')).toBe(8_800);
  });

  it('con 7 días laborados el séptimo no pasa del promedio diario', () => {
    const recibo = reciboDe(entradaDeJornalero({ novedades: diasDeJornal(7) }));

    expect(montoDe(recibo, 'SEPTIMO')).toBe(11_000);
  });

  it('la semana va en la planilla que contiene su último día y toma las novedades de la anterior (D22-7)', () => {
    const quincena = { desde: '2026-03-01', hasta: '2026-03-15' };
    const entrada = entradaDeJornalero({
      periodo: quincena,
      periodicidad: 'quincenal',
      tramos: [tramoDe(quincena, CONDICION_DE_JORNAL, [asignadoDe('jornal')])],
      novedadesPrevias: diasDeJornal(6, '2026-02-23'),
    });
    const recibo = reciboDe(entrada);

    expect(montoDe(recibo, 'SEPTIMO')).toBe(11_000);
    expect(recibo.lineas.find((l) => l.codigo === 'SEPTIMO')?.semanaDesde).toBe('2026-02-23');
    expect(codigosDeAviso(recibo)).toContain('septimo_entre_periodos');
  });

  it('si la relación termina en el período, se paga también la semana que acaba después (CT art. 126)', () => {
    const quincena = { desde: '2026-03-16', hasta: '2026-03-31' };
    const tramo = tramoDe({ desde: '2026-03-16', hasta: '2026-03-30' }, CONDICION_DE_JORNAL, [asignadoDe('jornal')]);
    const recibo = reciboDe(
      entradaDeJornalero({
        periodo: quincena,
        periodicidad: 'quincenal',
        tramos: [tramo],
        novedades: diasDeJornal(1, '2026-03-30'),
      }),
    );

    const septimo = recibo.lineas.find((l) => l.codigo === 'SEPTIMO');
    expect(septimo?.semanaDesde).toBe('2026-03-30');
    expect(montoDe(recibo, 'SEPTIMO')).toBe(1_833);
  });

  it('un jornalero sin nada devengado no recibe recibo', () => {
    const resultado = calcularRecibo(entradaDeJornalero());

    expect(resultado).toEqual({ hayRecibo: false, aviso: { codigo: 'jornalero_sin_dias', detalle: null } });
  });

  it('el sueldo por mes no cobra séptimo ni asuetos: ya los incluye (CT art. 129)', () => {
    const recibo = reciboDe(
      entradaDeEjemplo({
        asuetos: [{ fecha: '2026-03-04', nombre: 'Prueba', medioDia: false, aplicaA: 'todos', origen: 'ley' }],
      }),
    );

    expect(montoDe(recibo, 'SEPTIMO')).toBe(0);
    expect(montoDe(recibo, 'ASUETO')).toBe(0);
  });
});
