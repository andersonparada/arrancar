import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  asignadoDe,
  entradaDeEjemplo,
  entradaDeJornalero,
  diasDeJornal,
  montoDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import { fraccion, type Fraccion } from './fraccion.js';
import { descuento } from './embargos.soporte.js';
import { recalcularDependientes } from './recalculo.js';
import { calcularReciboDeVacaciones, entradaDelReciboDeVacaciones, type GoceAPagar } from './recibo-de-vacaciones.js';
import { sumarDias } from '../periodos-de-planilla.js';
import type { ReciboCalculado } from './salida.js';

const montos = (recibo: ReciboCalculado, naturaleza: string): number[] =>
  recibo.lineas.filter((linea) => linea.naturaleza === naturaleza).map(({ monto }) => monto);

/** Un goce del jornalero; `centavos` es el salario de un día, sin redondear. */
const goceDe = (
  desde: string,
  { dias = 17, centavos = fraccion(12_800) }: { dias?: number; centavos?: Fraccion } = {},
  cambios: Partial<GoceAPagar> = {},
): GoceAPagar => ({
  novedadId: 'goce',
  tramos: [{ desde, dias, diario: centavos }],
  bonificacionDelMes: new Map(),
  fechaDePago: sumarDias(desde, -1),
  avisos: [],
  ...cambios,
});

const entradaDelGoce = (desde: string, dias: number) => {
  const periodo = { desde, hasta: sumarDias(desde, dias - 1) };
  return entradaDeEjemplo({ periodo, tramos: [tramoDe(periodo, CONDICION_DE_JORNAL, [])] });
};

describe('el recibo de un goce de vacaciones', () => {
  it('17 días a Q128.00: Q2,176.00, bonificación Q141.67 y neto Q2,212.57', () => {
    const recibo = calcularReciboDeVacaciones(entradaDelGoce('2027-03-01', 17), goceDe('2027-03-01'));

    expect(montos(recibo, 'vacaciones_gozadas')).toEqual([217_600]);
    expect(montos(recibo, 'bonificacion_incentivo')).toEqual([14_167]);
    expect(recibo.neto).toBe(221_257);
    expect(recibo.diasPagados).toBe('17.00');
    expect(recibo.diasLaborados).toBe('0.00');
    expect(recibo.avisos).toEqual([]);
  });

  it('el diario no se redondea: 17 × Q129.4222 = Q2,200.18, y la provisión va sobre lo gozado', () => {
    const recibo = calcularReciboDeVacaciones(
      entradaDelGoce('2027-03-01', 17),
      goceDe('2027-03-01', { centavos: fraccion(1_294_222_222, 100_000) }),
    );

    expect(montos(recibo, 'vacaciones_gozadas')).toEqual([220_018]);
    expect(recibo.neto).toBe(223_558);
    expect(montos(recibo, 'provision_aguinaldo')).toEqual([18_335]);
    expect(montos(recibo, 'provision_vacaciones')).toEqual([9_167]);
  });

  it('el que cruza de mes reparte la bonificación y lo avisa', () => {
    const recibo = calcularReciboDeVacaciones(entradaDelGoce('2027-03-23', 17), goceDe('2027-03-23'));
    const bonos = recibo.lineas.filter(({ naturaleza }) => naturaleza === 'bonificacion_incentivo');

    expect(bonos.map(({ fecha, monto }) => [fecha, monto])).toEqual([
      ['2027-03-23', 7_500],
      ['2027-04-01', 6_667],
    ]);
    expect(recibo.avisos.map(({ codigo }) => codigo)).toEqual(['goce_cruza_de_mes']);
  });

  it('la bonificación respeta el tope del mes y el pago que no es anticipado se avisa', () => {
    const goce = goceDe(
      '2027-03-01',
      {},
      {
        bonificacionDelMes: new Map([['2027-03', 20_000]]),
        fechaDePago: '2027-03-01',
      },
    );
    const recibo = calcularReciboDeVacaciones(entradaDelGoce('2027-03-01', 17), goce);

    expect(montos(recibo, 'bonificacion_incentivo')).toEqual([5_000]);
    expect(recibo.avisos.map(({ codigo }) => codigo)).toEqual(['vacaciones_sin_pago_anticipado']);
  });
});

/** Un goce de 17 días de quien gana `salario` al mes, con el mínimo mensual de Q4,000.00 y un embargo judicial. */
function embargado(salario: number) {
  const desde = '2027-03-01';
  const periodo = { desde, hasta: sumarDias(desde, 16) };
  const condicion = { ...CONDICION_DE_SUELDO, salarioBase: salario };
  const entrada = entradaDeEjemplo({
    periodo,
    tramos: [tramoDe(periodo, condicion, [])],
    minimoMensual: 400_000,
    descuentos: [descuento({ id: 'judicial', cuota: 1_000_000 })],
  });
  return { entrada, goce: goceDe(desde, { centavos: fraccion(salario, 30) }) };
}

const retenido = (lineas: ReciboCalculado['lineas']) =>
  lineas.find((linea) => linea.descuentoProgramadoId === 'judicial')!.monto;

describe('el embargo común en el recibo de vacaciones', () => {
  it('sobre el mínimo retiene el 35 % de lo líquido: Q1,510.03', () => {
    const { entrada, goce } = embargado(800_000);

    expect(retenido(calcularReciboDeVacaciones(entrada, goce).lineas)).toBe(151_003);
  });

  it('a quien gana justo el mínimo no le retiene nada', () => {
    const { entrada, goce } = embargado(400_000);

    expect(retenido(calcularReciboDeVacaciones(entrada, goce).lineas)).toBe(0);
  });

  it('al recalcular después de un ajuste sale lo mismo, aun a jornal', () => {
    const { entrada, goce } = embargado(800_000);
    const aJornal = entrada.tramos.map((tramo) => ({
      ...tramo,
      condicion: { ...CONDICION_DE_JORNAL, salarioBase: 26_667 },
    }));
    const suya = { ...entrada, tramos: aJornal, minimoDiario: 13_000 };
    const recibo = calcularReciboDeVacaciones(suya, goce);
    const recalculado = recalcularDependientes(entradaDelReciboDeVacaciones(suya, goce), recibo.lineas);

    expect(retenido(recibo.lineas)).toBe(151_003);
    expect(retenido(recalculado.lineas)).toBe(151_003);
  });
});

/** Los días de goce con su diario, como los recibe la ordinaria. */
const goces = (desde: string, dias: number, diario = fraccion(0)) =>
  new Map(Array.from({ length: dias }, (_, i) => [sumarDias(desde, i), diario]));

describe('la ordinaria que salta los días del goce', () => {
  it('a sueldo Q4,200 con goce de jueves a sábado, la semana paga Q560.00', () => {
    const semana = { desde: '2026-03-02', hasta: '2026-03-08' };
    const condicion = { ...CONDICION_DE_JORNAL, tipoDePago: 'sueldo' as const, salarioBase: 420_000 };
    const entrada = entradaDeJornalero({
      tramos: [tramoDe(semana, { ...condicion, unidadDelSalario: 'mes' }, [asignadoDe('sueldo_ordinario')])],
      goces: goces('2026-03-05', 3),
    });

    expect(montos(reciboDe(entrada), 'salario_ordinario')).toEqual([56_000]);
  });

  it.each([
    { periodicidad: 'mensual', desde: '2027-02-01', primerDia: '2027-02-11', dias: 18, sueldo: 168_000, bono: 10_000 },
    { periodicidad: 'quincenal', desde: '2027-02-16', primerDia: '2027-02-18', dias: 11, sueldo: 56_000, bono: 3_333 },
  ] as const)(
    '$periodicidad con goce hasta el 28 de febrero: entre las dos se paga el período entero',
    ({ periodicidad, desde, primerDia, dias, sueldo, bono }) => {
      const periodo = { desde, hasta: '2027-02-28' };
      const condicion = { ...CONDICION_DE_SUELDO, salarioBase: 420_000 };
      const entrada = entradaDeEjemplo({
        periodo,
        periodicidad,
        tramos: [tramoDe(periodo, condicion, [asignadoDe('sueldo_ordinario')])],
        goces: goces(primerDia, dias),
      });
      const recibo = reciboDe(entrada);

      expect(montos(recibo, 'salario_ordinario')).toEqual([sueldo]);
      expect(montos(recibo, 'bonificacion_incentivo')).toEqual([bono]);
    },
  );

  it('a sueldo semanal, el asueto de la semana que sigue a un goce se paga con su salario diario', () => {
    const semana = { desde: '2026-03-09', hasta: '2026-03-15' };
    const condicion = { ...CONDICION_DE_SUELDO, salarioBase: 70_000, unidadDelSalario: 'semana' as const };
    const entrada = entradaDeJornalero({
      periodo: semana,
      tramos: [tramoDe(semana, condicion, [asignadoDe('sueldo_ordinario')])],
      asuetos: [{ fecha: '2026-03-12', nombre: 'Fiesta', medioDia: false, aplicaA: 'todos', origen: 'ley' }],
      goces: goces('2026-03-04', 1),
    });
    const recibo = reciboDe(entrada);

    expect(montoDe(recibo, 'ASUETO')).toBe(10_000);
  });

  it('jornal con goce lunes a miércoles: el séptimo promedia lo gozado, Q128.71', () => {
    const entrada = entradaDeJornalero({
      tramos: [
        tramoDe({ desde: '2026-03-02', hasta: '2026-03-08' }, { ...CONDICION_DE_JORNAL, salarioBase: 12_800 }, [
          asignadoDe('jornal'),
        ]),
      ],
      novedades: diasDeJornal(3, '2026-03-05'),
      goces: goces('2026-03-02', 3, fraccion(1_294_222_222, 100_000)),
    });
    const recibo = reciboDe(entrada);

    expect(montoDe(recibo, 'SEPTIMO')).toBe(12_871);
    expect(montos(recibo, 'vacaciones_gozadas')).toEqual([]);
  });

  it('jornalero toda la semana de goce: no hay recibo y se dice por qué', () => {
    const entrada = entradaDeJornalero({ goces: goces('2026-03-02', 7, fraccion(12_800)) });

    expect(() => reciboDe(entrada)).toThrow('de_vacaciones');
  });
});
