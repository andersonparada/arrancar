/**
 * Las cifras escritas del punto 8 del diseño, en centavos, contra las que se compara lo cargado. No salen de
 * `datos.ts`: si la carga y la tabla se separan, la comprobación falla.
 */
import { aguinaldoDe } from './aguinaldo.js';
import { pagosDeEnero, type MesDeLaOficina, type PlanDeLaOficina } from './plan.js';

/** El saldo de Bancos al final de cada mes, sin contar el aguinaldo. */
const BANCOS_DE_A = [6_979_266, 7_760_032, 8_540_798, 9_321_564];
const BANCOS_DE_B = [2_500_000, 3_300_000];
export const BANCO_FINAL_DE_C = 3_310_000;

export const SALDOS_DE_A = {
  clientes: 4_480_000,
  proveedores: 2_001_000,
  retenciones: 15_000,
  ivaPorPagar: 264_000,
  isrPorPagar: 220_000,
  cuotas: 178_500,
  ventasDelMes: 4_000_000,
  debito: 480_000,
  credito: 216_000,
  liquido: 1_020_734,
  /** Activo menos deudas reales, antes de las provisiones laborales, en el último mes. */
  patrimonioAntesDeProvisiones: 11_123_064,
};

export const SALDOS_DE_B = {
  clientes: 1_344_000,
  proveedores: 448_000,
  ivaPorPagar: 96_000,
  isrDelAnio: 400_000,
  ventasDelMes: 1_200_000,
};

/** Lo que se paga de diciembre ya en enero: ISR y retención, y cuotas del IGSS. */
const IMPUESTOS_DE_ENERO = 235_000;
const CUOTAS_DE_ENERO = 178_500;

const totalDelAguinaldo = (plan: PlanDeLaOficina): number =>
  aguinaldoDe(plan)?.montos.reduce((suma, monto) => suma + monto, 0) ?? 0;

export function bancoDeAAlCierre(plan: PlanDeLaOficina, { mes, posicion }: MesDeLaOficina): number {
  const aguinaldo = aguinaldoDe(plan);
  const yaPagado = aguinaldo && mes > aguinaldo.mes ? totalDelAguinaldo(plan) : 0;
  return BANCOS_DE_A[posicion]! - yaPagado;
}

/** El de hoy: lo del último cierre menos lo que se pagó después. */
export function bancoDeAHoy(plan: PlanDeLaOficina): number {
  const ultimo = plan.meses[plan.meses.length - 1]!;
  const { impuestos, cuotas } = pagosDeEnero(plan);
  const despues = aguinaldoDe(plan)?.mes === ultimo.mes ? totalDelAguinaldo(plan) : 0;
  return (
    bancoDeAAlCierre(plan, ultimo) - despues - (impuestos ? IMPUESTOS_DE_ENERO : 0) - (cuotas ? CUOTAS_DE_ENERO : 0)
  );
}

export const bancoDeBAlCierre = ({ posicion }: MesDeLaOficina): number => BANCOS_DE_B[posicion]!;
