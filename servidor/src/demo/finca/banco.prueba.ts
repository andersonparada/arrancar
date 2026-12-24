/** El banco de la finca (puntos 6 y 14 del diseño), sin base de datos y con jornal parejo en la planilla. */
import { describe, expect, it } from 'vitest';
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { calendarioDeLaDemo, FIESTAS_DE_LA_FINCA, habil } from '../calendario.js';
import { Diferencias } from '../comparar.js';
import { SEMANA_DEL_AGUINALDO } from './aguinaldo.js';
import {
  compararBanco,
  movimientosDeLasTablas,
  movimientosDePlanilla,
  PISO_DEL_BANCO,
  saldosEsperados,
  type MovimientoEsperado,
  type SemanaPagada,
} from './banco-esperado.js';
import { APERTURA_DE_BANCO } from './datos.js';
import { planDeLaFinca, type PlanDeLaFinca } from './plan.js';

/** Doce recibos de 911.05, la cuarta parte de las cuotas de noviembre y, una vez, doce aguinaldos de 309.33. */
const NETO_DE_UNA_SEMANA = 12 * 91_105;
const CUOTAS_DE_UNA_SEMANA = 666_624 / 4;
const AGUINALDOS = 12 * 30_933;

const semanasParejas = (plan: PlanDeLaFinca): SemanaPagada[] =>
  plan.calendario.semanasDePlanilla
    .filter(({ aprobada }) => aprobada)
    .map(({ desde }, i) => ({
      fechaDePago: habil(sumarDias(desde, 7), FIESTAS_DE_LA_FINCA),
      mes: sumarDias(desde, 6).slice(0, 7),
      neto: NETO_DE_UNA_SEMANA + (i === SEMANA_DEL_AGUINALDO ? AGUINALDOS : 0),
      cuotas: CUOTAS_DE_UNA_SEMANA,
    }));

function banco(dia: string): { esperados: MovimientoEsperado[]; final: number; minimo: number; cuando: string } {
  const plan = planDeLaFinca(calendarioDeLaDemo(dia, dia));
  const esperados = [...movimientosDeLasTablas(plan), ...movimientosDePlanilla(plan, semanasParejas(plan))];
  const saldos = saldosEsperados(esperados);
  const menor = saldos.slice(1).reduce((a, b) => (b.saldo < a.saldo ? b : a));
  return { esperados, final: saldos.at(-1)!.saldo, minimo: menor.saldo, cuando: menor.fecha };
}

/** Lo que se subió el saldo inicial sobre los 150,000.00 de las tablas del punto 6. */
const SUBIDA = APERTURA_DE_BANCO - 15_000_000;
/** Los cuatro cortadores fijos ganan más que el jornal: el banco real queda algo abajo del parejo. */
const HOLGURA_DE_LOS_CORTADORES = 200_000;

describe('el banco de la finca', () => {
  it('con --dia 2027-01-04 termina y tiene su mínimo donde dice el diseño', () => {
    const { final, minimo, cuando } = banco('2027-01-04');
    expect(final).toBe(2_782_363 + SUBIDA);
    expect(minimo).toBe(2_455_017 + SUBIDA);
    expect(cuando).toBe('2026-12-07');
  });

  it.each(['2027-01-11', '2027-01-18', '2027-01-19', '2027-01-25', '2027-01-29'])(
    'con --dia %s no baja del piso de 15,000.00',
    (dia) => {
      expect(banco(dia).minimo).toBeGreaterThanOrEqual(PISO_DEL_BANCO + HOLGURA_DE_LOS_CORTADORES);
    },
  );
});

describe('la comparación del banco', () => {
  const { esperados, final } = banco('2027-01-04');
  const filas = esperados.map(({ concepto, fecha, monto }, i) => ({
    ...{ id: String(i), conceptoNombre: concepto, fecha, tipo: monto < 0 ? 'debito' : ('credito' as const) },
    monto: (Math.abs(monto) / 100).toFixed(2),
  })) as Parameters<typeof compararBanco>[0]['filas'];
  const comparar = (hay: typeof filas, saldo: number) => {
    const d = new Diferencias('Finca');
    compararBanco({ filas: hay, saldos: [(saldo / 100).toFixed(2)] }, esperados, d);
    return d.lista.join('\n');
  };
  const jornales = filas.find(({ conceptoNombre }) => conceptoNombre === 'Jornales de campo')!;

  it('no dice nada si cada pago está una vez y con su monto', () => {
    expect(comparar(filas, final)).toBe('');
  });

  it('nombra el pago repetido, el omitido, el de otro monto y el ajeno', () => {
    const nombre = `en el banco, Jornales de campo del ${jornales.fecha}`;
    expect(comparar([...filas, jornales], final)).toContain(nombre);
    expect(
      comparar(
        filas.filter((fila) => fila !== jornales),
        final,
      ),
    ).toContain(nombre);
    const otro = { ...jornales, monto: '100.00' };
    expect(
      comparar(
        filas.map((fila) => (fila === jornales ? otro : fila)),
        final,
      ),
    ).toContain(nombre);
    const ajeno = { ...otro, conceptoNombre: 'Retiro de socios' };
    expect(comparar([...filas, ajeno], final - 10_000)).toContain('Retiro de socios');
    expect(comparar(filas, final - 10_000)).toContain('saldo del banco');
  });
});
