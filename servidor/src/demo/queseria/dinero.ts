/** Las ventas, cobros, pagos y depósitos de la historia, y las cifras con que debe quedar. Puro, en centavos. */
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import {
  INSUMOS_DE_LA_SEMANA,
  LECHE_POR_LOTE,
  precioDe,
  SALDO_INICIAL_DEL_BANCO,
  VENTA_DEL_DIA,
  type CodigoDeProducto,
} from './datos.js';
import { semanaDe, siguienteDia, type PlanDeLaQueseria, type Tina } from './plan.js';

export interface VentaDeLaQueseria {
  fecha: string;
  /** `null`: de contado, sin cliente. Al crédito, cuál de los dos (0 o 1). */
  cliente: number | null;
  lineas: { codigo: CodigoDeProducto; cantidad: number }[];
  total: number;
}

function venta(fecha: string, cliente: number | null, cantidades: Partial<Record<CodigoDeProducto, number>>) {
  const lineas = (Object.entries(cantidades) as [CodigoDeProducto, number][]).map(([codigo, cantidad]) => ({
    codigo,
    cantidad,
  }));
  const total = lineas.reduce((suma, { codigo, cantidad }) => suma + precioDe(codigo) * cantidad, 0);
  return { fecha, cliente, lineas, total };
}

/** El mismo día, de contado; al siguiente, el resto: una tina de cada dos, al crédito. Lo de la última, queda. */
function ventasDeLaTina({ fecha, rendimiento }: Tina, i: number, ultima: boolean): VentaDeLaQueseria[] {
  const delDia = venta(fecha, null, { ...VENTA_DEL_DIA, SUERO: rendimiento.SUERO });
  if (ultima) return [delDia];
  const resto = {
    QUESO: rendimiento.QUESO - VENTA_DEL_DIA.QUESO,
    CREMA: rendimiento.CREMA - VENTA_DEL_DIA.CREMA,
  };
  const cliente = i % 2 === 0 ? (i / 2) % 2 : null;
  return [delDia, venta(siguienteDia(fecha), cliente, resto)];
}

export const ventasDeLaQueseria = ({ tinas }: PlanDeLaQueseria): VentaDeLaQueseria[] =>
  tinas.flatMap((tina, i) => ventasDeLaTina(tina, i, i === tinas.length - 1));

/** El primer día de tina de cada semana: ahí se paga la leche de antes y se compran los insumos. */
export const iniciosDeSemana = ({ tinas }: PlanDeLaQueseria): string[] =>
  tinas.filter(({ fecha }, i) => i === 0 || semanaDe(fecha) !== semanaDe(tinas[i - 1]!.fecha)).map((t) => t.fecha);

/** Lo fiado una semana se cobra al empezar otra; `null` si todavía no llega. */
export const diaDeCobro = (plan: PlanDeLaQueseria, { fecha }: VentaDeLaQueseria): string | null =>
  iniciosDeSemana(plan).find((inicio) => semanaDe(inicio) > semanaDe(fecha)) ?? null;

/** El efectivo se deposita el último día de venta de cada semana; el de la última queda guardado. */
export function diasDeDeposito(plan: PlanDeLaQueseria): string[] {
  const contado = ventasDeLaQueseria(plan).filter(({ cliente }) => cliente === null);
  const dias = contado.map(({ fecha }) => fecha).sort();
  return dias.filter((fecha, i) => i < dias.length - 1 && semanaDe(fecha) !== semanaDe(dias[i + 1]!));
}

/** Hasta qué día quedó pagada la leche; `null` si ninguna. */
export function lechePagadaHasta(plan: PlanDeLaQueseria): string | null {
  const pagos = iniciosDeSemana(plan).slice(1);
  return pagos.length > 0 ? sumarDias(semanaDe(pagos.at(-1)!), -1) : null;
}

export interface CifrasDeLaQueseria {
  porCobrar: number;
  /** Incluye la leche del día en que se enseña. */
  porPagar: number;
  bancoMasGuardado: number;
  /** Lo que queda de la última tina. La leche es la del día. */
  existencias: { LECHE: number; QUESO: number; CREMA: number; SUERO: number };
}

const sumar = (montos: readonly number[]): number => montos.reduce((total, monto) => total + monto, 0);

export function cifrasDeLaQueseria(plan: PlanDeLaQueseria): CifrasDeLaQueseria {
  const ventas = ventasDeLaQueseria(plan);
  const cobradas = ventas.filter((v) => v.cliente === null || diaDeCobro(plan, v) !== null);
  const hasta = lechePagadaHasta(plan) ?? '';
  const pagadas = plan.tinas.filter(({ fecha }) => fecha <= hasta).length;
  const ultima = plan.tinas.at(-1)!.rendimiento;
  return {
    porCobrar: sumar(ventas.map((v) => v.total)) - sumar(cobradas.map((v) => v.total)),
    porPagar: (plan.tinas.length - pagadas + 1) * LECHE_POR_LOTE,
    bancoMasGuardado:
      SALDO_INICIAL_DEL_BANCO +
      sumar(cobradas.map((v) => v.total)) -
      pagadas * LECHE_POR_LOTE -
      iniciosDeSemana(plan).length * INSUMOS_DE_LA_SEMANA,
    existencias: {
      LECHE: 100,
      QUESO: ultima.QUESO - VENTA_DEL_DIA.QUESO,
      CREMA: ultima.CREMA - VENTA_DEL_DIA.CREMA,
      SUERO: 0,
    },
  };
}
