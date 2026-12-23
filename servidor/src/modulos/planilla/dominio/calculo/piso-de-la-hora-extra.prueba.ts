import { describe, expect, it } from 'vitest';
import { DIAS, LUNES, dia, entradaDelCaso, horas, jornalDe, type Caso } from './complementos.soporte.js';
import {
  CONDICION_DE_SUELDO,
  asignadoDe,
  entradaDeJornalero,
  montoDe,
  novedadDe,
  reciboDe,
  tramoDe,
  SEMANA,
} from './entrada-de-ejemplo.soporte.js';
import type { CondicionDeCalculo } from './entrada.js';
import { ValorDeConceptoFaltante } from './errores-de-calculo.js';

/** La hora extra nunca baja de su piso (PL-DIA §4.5; casos 5, 6, 19 y 27 de §17). */
const extra = (cantidad: string, cambios: { precio?: string; minimoDiario?: number | null } = {}) =>
  novedadDe({ fecha: LUNES, clase: 'horas', conceptoId: 'horas_extra', cantidad, minimoDiario: 12_636, ...cambios });

/** Sin precio de horas extra escrito en el concepto ni en la condición. */
const sinPrecio = (condicion: CondicionDeCalculo) => ({
  tramos: [
    tramoDe(SEMANA, condicion, [
      asignadoDe('jornal'),
      asignadoDe('destajo', { valor: '99.00' }),
      asignadoDe('horas_extra'),
    ]),
  ],
});

const destajo = (jornada: CondicionDeCalculo['jornada'] = 'diurna'): CondicionDeCalculo => ({
  ...jornalDe(0),
  tipoDePago: 'destajo',
  jornada,
  horasSemanales: jornada === 'parcial' ? '22.0' : null,
  salarioBase: null,
  unidadDelSalario: null,
});

const lineaExtra = (caso: Caso) => {
  const entrada = entradaDelCaso(caso);
  return reciboDe(entrada).lineas.find(({ codigo }) => codigo === 'HORAS_EXTRA');
};

describe('motor: piso de la hora extra', () => {
  it.each([
    { caso: 'caso 19: 8 h y 2 extra a Q12.00', precio: '12.0000', monto: 4_739, valor: '15.7950', total: 17_375 },
    { caso: 'caso 5: 8 h y 2 extra a Q16.00', precio: '16.0000', monto: 4_800, valor: '16.0000', total: 17_600 },
  ])('$caso', ({ precio, monto, valor, total }) => {
    const novedades = [horas('8.00', { fecha: LUNES, precio }), extra('2.00', { precio })];
    const caso = { novedades, cambios: sinPrecio(destajo()) };
    const recibo = reciboDe(entradaDelCaso(caso));

    expect(lineaExtra(caso)).toMatchObject({ monto, valor });
    expect(['HORA_ORD', 'COMPL_MINIMO', 'HORAS_EXTRA'].reduce((s, c) => s + montoDe(recibo, c), 0)).toBe(total);
  });

  it('caso 6: jornal de Q130 y 2 h de más son Q130.00 + Q48.75', () => {
    const caso = { novedades: [dia({ fecha: LUNES }), extra('2.00')], cambios: sinPrecio(jornalDe(13_000)) };

    expect(lineaExtra(caso)).toMatchObject({ monto: 4_875, valor: null });
    expect(montoDe(reciboDe(entradaDelCaso(caso)), 'JORNAL')).toBe(13_000);
  });

  it('caso 27: sueldo de Q4,500.00 y 2 h de más son Q56.25, sin contar un día', () => {
    const sueldo = { ...CONDICION_DE_SUELDO, salarioBase: 450_000 };
    const recibo = reciboDe(
      entradaDeJornalero({
        periodicidad: 'mensual',
        periodo: { desde: '2026-03-01', hasta: '2026-03-31' },
        tramos: [
          tramoDe({ desde: '2026-03-01', hasta: '2026-03-31' }, sueldo, [
            asignadoDe('sueldo_ordinario'),
            asignadoDe('horas_extra'),
          ]),
        ],
        novedades: [extra('2.00', { minimoDiario: 12_464 })],
        minimoDiario: 12_464,
      }),
    );

    expect(montoDe(recibo, 'HORAS_EXTRA')).toBe(5_625);
    expect(recibo.diasPagados).toBe('30.00');
  });

  it.each([
    // Q126.36 entre 7 y entre 6 horas; en jornada parcial, entre 8.
    { jornada: 'mixta' as const, valor: '18.0514', monto: 2_708 },
    { jornada: 'nocturna' as const, valor: '21.0600', monto: 3_159 },
    { jornada: 'parcial' as const, valor: '15.7950', monto: 2_369 },
  ])('jornada $jornada: la hora mínima es $valor', ({ jornada, valor, monto }) => {
    const caso = { novedades: [extra('1.00', { precio: '10.0000' })], cambios: sinPrecio(destajo(jornada)) };

    expect(lineaExtra(caso)).toMatchObject({ valor, monto });
  });

  it('vale también para la hora extra de «Novedades», con el precio escrito en la condición (Q18.3333)', () => {
    const caro = extra('2.00', { minimoDiario: 20_000 });

    expect(lineaExtra({ novedades: [dia({ fecha: LUNES }), caro], condicion: jornalDe(11_000) })).toBeDefined();
    const recibo = reciboDe(entradaDeJornalero({ novedades: [dia({ fecha: LUNES }), caro] }));
    // Q200.00 entre 8 horas son Q25.00; 2 × 25 × 1.5.
    expect(montoDe(recibo, 'HORAS_EXTRA')).toBe(7_500);
  });

  it('las horas extra fijas de la condición tienen el mismo piso', () => {
    const tramos = [
      tramoDe(SEMANA, jornalDe(13_000), [
        asignadoDe('jornal'),
        asignadoDe('horas_extra', { valor: '10.0000', cantidad: '2.00' }),
      ]),
    ];
    const recibo = reciboDe(entradaDeJornalero({ tramos, novedades: [dia({ fecha: DIAS[0]! })] }));

    expect(montoDe(recibo, 'HORAS_EXTRA')).toBe(4_875);
  });

  it('sin precio, sin salario y sin mínimo conocido no se inventa una cifra', () => {
    const caso = { novedades: [extra('1.00', { minimoDiario: null })], cambios: sinPrecio(destajo()) };

    expect(() => reciboDe(entradaDelCaso(caso))).toThrow(ValorDeConceptoFaltante);
  });
});
