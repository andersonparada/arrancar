/** Las cifras que el comercio debe mostrar al final de cada mes, calculadas desde las tablas (punto 7). */
import {
  APERTURA,
  ARTICULOS,
  EGRESOS_DEL_MES,
  FACTOR_DE_COMPRA,
  FACTOR_DE_VENTA,
  SERVICIOS_AL_MES,
  type ArticuloDelComercio,
} from './datos.js';
import type { PlanDelComercio } from './plan.js';
import { ventasDelMes } from './ventas-del-mes.js';

const sumar = (montos: readonly number[]): number => montos.reduce((total, monto) => total + monto, 0);
const servicios = sumar(SERVICIOS_AL_MES);

const ventaDe = (factor: number, condicion: ArticuloDelComercio['condicion']): number =>
  sumar(ARTICULOS.filter((a) => a.condicion === condicion).map((a) => a.precio * a.unidadesAlMes * factor));

/** El costo sin IVA de las unidades de un mes de ese factor. */
export const costoDe = (factor: number): number => sumar(ARTICULOS.map((a) => a.costo * a.unidadesAlMes * factor));

/** Una compra con su IVA, renglón por renglón. */
export const compraConIva = (factor: number): number => (costoDe(factor) * 112) / 100;

export interface CifrasDelMes {
  contado: number;
  credito: number;
  compra: number;
  existencia: number;
  porCobrar: number;
  porPagar: number;
  bancoMasGuardado: number;
}

/** Lo que entra y sale del banco (o queda guardado) en el mes `i`. */
function movimientoDelMes(i: number, anterior: { porCobrar: number; porPagar: number }): number {
  const { sueldos, cuotas, alquiler, luz, aguinaldo } = EGRESOS_DEL_MES;
  const entra = anterior.porCobrar + ventaDe(FACTOR_DE_VENTA[i]!, 'contado');
  const sale = anterior.porPagar + sueldos + cuotas + alquiler + luz + (i === 3 ? aguinaldo : 0);
  return entra - sale;
}

/** Los cuatro meses del comercio, en orden. */
export function cifrasDelComercio(): CifrasDelMes[] {
  let anterior: { porCobrar: number; porPagar: number } = {
    porCobrar: sumar(APERTURA.porCobrar),
    porPagar: APERTURA.porPagar,
  };
  let banco: number = APERTURA.banco;
  let existencia = costoDe(1);
  return FACTOR_DE_VENTA.map((factor, i) => {
    banco += movimientoDelMes(i, anterior);
    existencia += costoDe(FACTOR_DE_COMPRA[i]!) - costoDe(factor);
    const credito = ventaDe(factor, 'credito');
    anterior = { porCobrar: credito + servicios, porPagar: compraConIva(FACTOR_DE_COMPRA[i]!) };
    const contado = ventaDe(factor, 'contado');
    return { contado, credito, compra: anterior.porPagar, existencia, bancoMasGuardado: banco, ...anterior };
  });
}

/**
 * El margen de cada producto en los cuatro meses, escrito como sale en «Ventas por producto» (punto 7). La
 * comprobación compara contra estas cifras: si las tablas cambian, hay que cambiarlas a sabiendas.
 */
export const MARGENES_ESCRITOS: Readonly<Record<string, number>> = {
  'Cemento (saco)': 846_218,
  'Varilla de hierro': 326_068,
  'Pintura (galón)': 300_136,
  'Cable eléctrico (rollo)': 286_000,
  Foco: 186_211,
  'Llave de chorro': 143_411,
};

/** Las ventas de un producto en los cuatro meses, como las suma «Ventas por producto». */
export interface MargenDeProducto {
  cobrado: number;
  sinIva: number;
  costo: number;
}

/** El IVA se quita línea por línea, redondeando cada una: así salen las cifras exactas de «Ventas por producto». */
export function margenesPorProducto(plan: PlanDelComercio): Map<string, MargenDeProducto> {
  const margenes = new Map(ARTICULOS.map((a) => [a.nombre, { cobrado: 0, sinIva: 0, costo: 0 }]));
  for (const { codigo, cantidad } of plan.meses.flatMap(ventasDelMes).flatMap((venta) => venta.lineas)) {
    const { nombre, precio, costo } = ARTICULOS.find((articulo) => articulo.codigo === codigo)!;
    const margen = margenes.get(nombre)!;
    margen.cobrado += precio * cantidad;
    margen.sinIva += Math.round((precio * cantidad * 100) / 112);
    margen.costo += costo * cantidad;
  }
  return margenes;
}
