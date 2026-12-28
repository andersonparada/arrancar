/**
 * Un salario ordinario que no baja con los días (monto fijo sin «se prorratea» o monto por mes) con un goce registrado antes
 * de calcular: la ordinaria no vuelve a pagar los días gozados.
 */
import { describe, expect, it } from 'vitest';
import { sumarDias } from '../periodos-de-planilla.js';
import type { ConceptoDeCalculo, EntradaDeCalculo } from './entrada.js';
import {
  asignadoDe,
  conceptoDe,
  CATALOGO,
  CONDICION_DE_JORNAL,
  diasDeJornal,
  entradaDeEjemplo,
  montoDe,
  reciboDe,
  SEMANA,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import { fraccion } from './fraccion.js';

const CONDICION_MIXTA = { ...CONDICION_DE_JORNAL, tipoDePago: 'mixto' as const, salarioBase: 12_800 };

const goces = (desde: string, dias: number) =>
  new Map(Array.from({ length: dias }, (_, i) => [sumarDias(desde, i), fraccion(12_800)]));

/** Un mixto semanal con un salario ordinario propio de la empresa. */
function mixto(
  concepto: Partial<ConceptoDeCalculo>,
  cambios: Partial<EntradaDeCalculo> = {},
  valor: string | null = '500.00',
): EntradaDeCalculo {
  const periodo = cambios.periodo ?? SEMANA;
  const propio = { codigo: 'FIJO', proporcional: false, ...concepto };
  return entradaDeEjemplo({
    periodo,
    periodicidad: 'semanal',
    conceptos: CATALOGO.map((otro) => (otro.id === 'sueldo_ordinario' ? conceptoDe(otro.id, propio) : otro)),
    tramos: [tramoDe(periodo, CONDICION_MIXTA, [asignadoDe('sueldo_ordinario', { valor }, propio)])],
    ...cambios,
  });
}

describe('el salario fijo que no se prorratea, con un goce registrado antes', () => {
  it('con goce de jueves a sábado paga 4 de los 7 días: Q285.71', () => {
    const recibo = reciboDe(mixto({}, { goces: goces('2026-03-05', 3) }));

    expect(montoDe(recibo, 'FIJO')).toBe(28_571);
  });

  it('el que toma el salario de la condición se rebaja igual', () => {
    const recibo = reciboDe(mixto({}, { goces: goces('2026-03-05', 3) }, null));

    expect(montoDe(recibo, 'FIJO')).toBe(7_314);
  });

  it('con goce toda la semana y sin nada trabajado no hay recibo', () => {
    expect(() => reciboDe(mixto({}, { goces: goces('2026-03-02', 7) }))).toThrow('de_vacaciones');
  });

  it('con goce toda la semana y algo trabajado no paga el sueldo fijo', () => {
    const entrada = mixto({}, { goces: goces('2026-03-02', 7) });
    const conJornal = tramoDe(SEMANA, CONDICION_MIXTA, [...entrada.tramos[0]!.asignados, asignadoDe('jornal')]);
    const recibo = reciboDe({ ...entrada, tramos: [conJornal], novedades: diasDeJornal(1) });

    expect(montoDe(recibo, 'FIJO')).toBe(0);
  });

  it('la bonificación voluntaria fija baja igual: ya va en el promedio del goce (Q285.71)', () => {
    const recibo = reciboDe(mixto({ naturaleza: 'bonificacion_voluntaria' }, { goces: goces('2026-03-05', 3) }));

    expect(montoDe(recibo, 'FIJO')).toBe(28_571);
  });

  it('la bonificación voluntaria por mes se reparte sin los días de goce, también al completar el mes', () => {
    const bonificacion = { naturaleza: 'bonificacion_voluntaria', formaDeCalculo: 'monto_mensual' } as const;
    const semana = mixto(bonificacion, { goces: goces('2026-03-05', 3) }, '3100.00');
    const ultima = mixto(
      bonificacion,
      {
        periodo: { desde: '2026-03-23', hasta: '2026-03-29' },
        goces: goces('2026-03-05', 3),
        aplicadoEnElMes: new Map([['sueldo_ordinario', 190_000]]),
      },
      '3100.00',
    );

    expect(montoDe(reciboDe(semana), 'FIJO')).toBe(40_000);
    expect(montoDe(reciboDe(ultima), 'FIJO')).toBe(90_000);
  });

  it('lo que no baja con el goce, como la ventaja económica, se paga completo', () => {
    const recibo = reciboDe(mixto({ naturaleza: 'ventaja_economica' }, { goces: goces('2026-03-05', 3) }));

    expect(montoDe(recibo, 'FIJO')).toBe(50_000);
  });

  it('por mes, Q3,100 en marzo, la semana con 3 días de goce paga 4 días: Q400.00', () => {
    const entrada = mixto({ formaDeCalculo: 'monto_mensual' }, { goces: goces('2026-03-05', 3) }, '3100.00');

    expect(montoDe(reciboDe(entrada), 'FIJO')).toBe(40_000);
  });

  it('la última planilla del mes completa sin los días gozados en una semana anterior', () => {
    const periodo = { desde: '2026-03-23', hasta: '2026-03-29' };
    const entrada = mixto(
      { formaDeCalculo: 'monto_mensual' },
      { periodo, goces: goces('2026-03-05', 3), aplicadoEnElMes: new Map([['sueldo_ordinario', 190_000]]) },
      '3100.00',
    );

    // Q3,100 × 28 / 31 días sin goce = Q2,800; menos Q1,900 ya pagados.
    expect(montoDe(reciboDe(entrada), 'FIJO')).toBe(90_000);
  });
});
