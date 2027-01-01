/**
 * Las cifras escritas del punto 8 del diseño, en centavos, contra las que se compara lo cargado. No salen de
 * `datos.ts`: si la carga y la tabla se separan, la comprobación falla.
 */
import { aguinaldoDe } from './aguinaldo.js';
import { DIAS_DEL_ANIO, SUELDOS_DE_A } from './datos.js';
import { pagosDeEnero, type MesDeLaOficina, type PlanDeLaOficina } from './plan.js';

/** El saldo de Bancos al final de cada mes, sin contar el aguinaldo. */
const BANCOS_DE_A = [6_979_266, 7_760_032, 8_540_798, 9_321_564];
const BANCOS_DE_B = [2_500_000, 3_300_000];
export const BANCO_FINAL_DE_C = 3_310_000;
/** El 5 % de las ventas de un mes. */
export const IMPUESTO_DE_C = 90_000;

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
  /** Al último cierre: 24,000.00 de ventas menos 8,000.00 de gastos y 4,000.00 de ISR. */
  resultado: 1_200_000,
  patrimonio: 3_700_000,
};

/**
 * Las cuentas de gasto de A al último cierre, una por una, con sus cuatro meses; la de aguinaldo va aparte. Las
 * provisiones de Bono 14 y vacaciones son lo que calcula Planilla; la de indemnización no se lleva.
 */
export const GASTOS_DE_A = [
  ['Sueldos', 4_080_000],
  ['Bonificación incentivo', 200_000],
  ['Cuotas patronales', 516_936],
  ['Bono 14', 340_000],
  ['Vacaciones', 170_000],
  ['Indemnización', 0],
  ['Alquiler', 1_200_000],
  ['Suministros', 4_000_000],
  ['Servicios', 2_000_000],
  ['Honorarios', 0],
  ['Gastos bancarios', 0],
  ['Pérdidas no deducibles', 0],
  ['Gasto de ISR', 880_000],
] as const;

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

/** Al cierre de diciembre: los 2,543.01 pagados y los 856.99 que ya van del período nuevo. */
const AGUINALDO_CON_DICIEMBRE = 340_000;

/** El gasto de aguinaldo de A: lo provisionado desde que entraron, que depende de si llega a diciembre. */
export function gastoDeAguinaldo({ meses, fechaDeInicio }: PlanDeLaOficina): number {
  const { mes, hasta } = meses[meses.length - 1]!;
  if (mes.endsWith('-12')) return AGUINALDO_CON_DICIEMBRE;
  const dias = (Date.parse(hasta) - Date.parse(fechaDeInicio)) / 86_400_000 + 1;
  return Math.round((SUELDOS_DE_A.reduce((suma, sueldo) => suma + sueldo, 0) * dias) / DIAS_DEL_ANIO);
}
