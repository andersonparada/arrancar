import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  asignadoDe,
  entradaDeEjemplo,
  entradaDeJornalero,
  diasDeJornal,
  montoDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import { fraccion, type Fraccion } from './fraccion.js';
import { calcularReciboDeVacaciones, type GoceAPagar } from './recibo-de-vacaciones.js';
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
