/** El reparto de las unidades del mes en 24 ventas: la última de cada clase lleva el resto. */
import {
  ARTICULOS,
  FACTOR_DE_VENTA,
  VENTAS_AL_CREDITO_AL_MES,
  VENTAS_DE_CONTADO_AL_MES,
  type ArticuloDelComercio,
} from './datos.js';
import type { MesDelComercio } from './plan.js';

export interface LineaDeVenta {
  codigo: string;
  cantidad: number;
}

export interface VentaDelComercio {
  fecha: string;
  condicion: ArticuloDelComercio['condicion'];
  /** Al crédito, cuál de los dos clientes (0 o 1). */
  cliente: number;
  lineas: LineaDeVenta[];
  /** Con IVA, en centavos. */
  total: number;
}

const TOTAL_DE_VENTAS = VENTAS_DE_CONTADO_AL_MES + VENTAS_AL_CREDITO_AL_MES;

/** Una de cada tres es al crédito, empezando por la primera: así la última del mes es de contado. */
const condicionDe = (i: number): ArticuloDelComercio['condicion'] => (i % 3 === 0 ? 'credito' : 'contado');

/** La parte número `orden` de un total repartido en `partes`. */
const parte = (total: number, partes: number, orden: number): number => {
  const pareja = Math.floor(total / partes);
  return orden === partes - 1 ? total - pareja * (partes - 1) : pareja;
};

function lineasDe(factor: number, condicion: ArticuloDelComercio['condicion'], orden: number) {
  const partes = condicion === 'contado' ? VENTAS_DE_CONTADO_AL_MES : VENTAS_AL_CREDITO_AL_MES;
  const articulos = ARTICULOS.filter((a) => a.condicion === condicion);
  const lineas = articulos.map((a) => ({
    codigo: a.codigo,
    cantidad: parte(a.unidadesAlMes * factor, partes, orden),
  }));
  const total = articulos.reduce((suma, a, i) => suma + a.precio * lineas[i]!.cantidad, 0);
  return { lineas: lineas.filter(({ cantidad }) => cantidad > 0), total };
}

/** Las 24 ventas del mes, repartidas entre los días que se abre, en orden de fecha. */
export function ventasDelMes({ posicion, dias }: MesDelComercio): VentaDelComercio[] {
  const vistas = { contado: 0, credito: 0 };
  return Array.from({ length: TOTAL_DE_VENTAS }, (_, i) => {
    const condicion = condicionDe(i);
    const orden = vistas[condicion]++;
    const fecha = dias[Math.round((i * (dias.length - 1)) / (TOTAL_DE_VENTAS - 1))]!;
    return { fecha, condicion, cliente: orden % 2, ...lineasDe(FACTOR_DE_VENTA[posicion]!, condicion, orden) };
  });
}
