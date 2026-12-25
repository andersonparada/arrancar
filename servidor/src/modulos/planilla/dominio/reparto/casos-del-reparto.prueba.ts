import { describe, expect, it } from 'vitest';
import { conceptoDe } from '../calculo/entrada-de-ejemplo.soporte.js';
import { lineaDe, type DatosDeLinea } from '../calculo/lineas.js';
import type { LineaCalculada } from '../calculo/salida.js';
import { repartirPorPesos } from './por-pesos.js';
import { repartirElRecibo } from './repartir-el-recibo.js';
import { SIN_TRABAJO, type RenglonParaRepartir, type TrabajoDeLaPersona } from './tipos.js';

const SEMANA = { desde: '2026-03-02', hasta: '2026-03-08' };
const PERSONA = { destino: 'administracion', localidadId: 'finca', departamentoId: null } as const;

const linea = (clave: string, datos: Partial<DatosDeLinea> & { monto: number }): LineaCalculada =>
  lineaDe(conceptoDe(clave), { origen: 'sistema', ...datos });

const renglon = (
  tarjetaId: string,
  orden: number,
  cambios: Partial<RenglonParaRepartir> = {},
): RenglonParaRepartir => ({
  renglonId: `renglon-${tarjetaId}`,
  asistenciaId: 'asistencia',
  novedadId: null,
  forma: 'dia',
  parte: 5000,
  cuentaDelDia: 10_000,
  conSueldo: false,
  ...cambios,
  tarjeta: {
    tarjetaId,
    fecha: '2026-03-02',
    orden,
    localidadId: 'finca',
    destinoDeLaLabor: null,
    enSiembra: false,
  },
});

/** Las partes de cada línea como `[tarjeta, centavos]`. */
function partes(lineas: LineaCalculada[], trabajo: Partial<TrabajoDeLaPersona>, diasPagados = '7.00') {
  const recibo = { lineas, diasPagados, periodo: SEMANA, persona: PERSONA };
  const { partesPorLinea } = repartirElRecibo(recibo, {
    trabajo: { ...SIN_TRABAJO, ...trabajo },
    conCultivos: true,
  });
  return partesPorLinea.map((deLaLinea) => deLaLinea.map(({ tarjetaId, monto }) => [tarjetaId, monto]));
}

/** La novedad de horas extra que nació de ese documento: la asistencia o un renglón por hora. */
const extraDe = (documentoDeOrigenId: string) => ({
  id: 'extra',
  fecha: '2026-03-02',
  clase: 'horas' as const,
  asistenciaId: 'asistencia',
  documentoDeOrigenId,
});

const lineaDeExtra = linea('horas_extra', { monto: 7200, origen: 'novedad', novedadId: 'extra', cantidad: '3.00' });
const lineaDeSueldo = linea('sueldo_ordinario', { monto: 70_000, origen: 'condicion' });

describe('los casos del reparto', () => {
  it('los centavos van por mayores residuos y, si empatan, al primero', () => {
    const pesos = new Map([
      ['a', 1],
      ['b', 1],
      ['c', 1],
    ]);

    expect([...repartirPorPesos(100, pesos).values()]).toEqual([34, 33, 33]);
    expect([...repartirPorPesos(100, new Map()).entries()]).toEqual([['', 100]]);
  });

  it('las horas extra de quien va por jornal van a su tarjeta de mayor parte', () => {
    const extra = linea('horas_extra', { monto: 4875, origen: 'novedad', novedadId: 'extra', cantidad: '2.00' });
    const trabajo = {
      renglones: [renglon('a', 1, { parte: 2500 }), renglon('b', 2, { parte: 7500 })],
      novedades: [extraDe('asistencia')],
    };

    expect(partes([extra], trabajo)).toEqual([[['b', 4875]]]);
  });

  it('el sueldo da a cada labor su parte del día entre los días pagados y el resto a la persona', () => {
    const sueldo = linea('sueldo_ordinario', { monto: 70_000, origen: 'condicion' });

    expect(partes([sueldo], { renglones: [renglon('a', 1, { parte: 10_000, conSueldo: true })] })).toEqual([
      [
        ['a', 10_000],
        [null, 60_000],
      ],
    ]);
  });

  it('el asueto sigue lo ganado la semana anterior, aunque la haya pagado otra planilla', () => {
    const asueto = linea('asueto_pagado', { monto: 9000, cantidad: '1.00', semanaDesde: '2026-03-02' });
    const trabajo = {
      renglones: [renglon('a', 1), renglon('b', 2)],
      anteriores: [
        { fecha: '2026-02-24', tarjetaId: 'a', monto: 2000 },
        { fecha: '2026-02-25', tarjetaId: 'b', monto: 1000 },
      ],
    };

    expect(partes([asueto], trabajo)).toEqual([
      [
        ['a', 6000],
        ['b', 3000],
      ],
    ]);
  });

  it.each([
    ['dos labores por hora', { a: 7500, b: 2500 }],
    ['medio jornal y horas', { a: 5000, b: 5000 }],
  ])('la extra de una labor por hora va a la labor que la hizo, no a la de mayor parte (%s)', (_, partesDelDia) => {
    const renglones = [
      renglon('a', 1, { parte: partesDelDia.a }),
      renglon('b', 2, { forma: 'hora', parte: partesDelDia.b }),
    ];

    expect(partes([lineaDeExtra], { renglones, novedades: [extraDe('renglon-b')] })).toEqual([[['b', 7200]]]);
  });

  it.each([
    ['a destajo', { forma: 'destajo' as const }],
    ['por hora con extra', { forma: 'hora' as const, novedadId: 'extra' }],
  ])('el sueldo llega también a una tarjeta %s', (_, cambios) => {
    const renglones = [renglon('a', 1, { parte: 10_000, conSueldo: true, ...cambios })];

    expect(partes([lineaDeSueldo], { renglones })).toEqual([
      [
        ['a', 10_000],
        [null, 60_000],
      ],
    ]);
  });

  it('con sueldo y sin tarjetas que ocupen parte, la bonificación del mes no cae en la única tarjeta', () => {
    const bonificacion = linea('bonificacion_incentivo', { monto: 25_000 });
    const tareas = linea('destajo', { monto: 5000, origen: 'novedad', novedadId: 'tareas', cantidad: '2.00' });
    const trabajo = {
      renglones: [renglon('a', 1, { forma: 'destajo', parte: 0, conSueldo: true, novedadId: 'tareas' })],
      novedades: [{ ...extraDe('renglon-a'), id: 'tareas', clase: 'unidades' as const }],
    };

    expect(partes([lineaDeSueldo, tareas, bonificacion], trabajo)).toEqual([
      [[null, 70_000]],
      [['a', 5000]],
      [[null, 25_000]],
    ]);
  });

  it('un concepto propio de salario a quien va por jornal no le quita a las labores su bonificación', () => {
    const propio = {
      ...lineaDe(conceptoDe('sueldo_ordinario'), { monto: 5000, origen: 'condicion' }),
      claveDeSistema: null,
    };
    const destajo = (novedadId: string, monto: number) =>
      linea('destajo', { monto, origen: 'novedad', novedadId, cantidad: '1.00' });
    const trabajo = {
      renglones: [
        renglon('a', 1, { forma: 'destajo', novedadId: 'uno' }),
        renglon('b', 2, { forma: 'destajo', novedadId: 'dos' }),
      ],
      novedades: ['uno', 'dos'].map((id) => ({ ...extraDe('asistencia'), id, clase: 'unidades' as const })),
    };
    const bonificacion = linea('bonificacion_incentivo', { monto: 1000 });

    expect(partes([propio, destajo('uno', 6000), destajo('dos', 2000), bonificacion], trabajo)).toEqual([
      [[null, 5000]],
      [['a', 6000]],
      [['b', 2000]],
      [
        ['a', 750],
        ['b', 250],
      ],
    ]);
  });
});
