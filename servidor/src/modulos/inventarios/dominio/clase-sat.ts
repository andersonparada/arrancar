import type { TipoDeInventario } from './tipos-de-inventario.js';

/** Las clases del reporte semestral de inventarios de la SAT (Deloitte 2025; certeza B hasta ver la plantilla oficial). */
export const CLASES_DE_LA_SAT = [
  'Bienes disponibles para la venta',
  'Materia prima',
  'Producto en proceso',
  'Producto terminado',
] as const;

export type ClaseDeLaSat = (typeof CLASES_DE_LA_SAT)[number];

/** Donde salen, mientras no se sepa su clase, los tipos de consumo interno (INV-P14 = c: se decide al ver la plantilla). */
export const SIN_CLASE_DE_LA_SAT = 'Sin clase de la SAT';

type TipoConClase = Exclude<TipoDeInventario, 'suministros' | 'repuestos'>;

/**
 * La correspondencia fija tipo de inventario → clase de la SAT (V-4). Los siete tipos del artículo se quedan (sirven a
 * las cuentas contables); esto solo dice dónde cae cada uno en el reporte semestral. Suministros y repuestos (consumo
 * interno) no tienen clase hasta ver la plantilla (INV-P14).
 */
export const CLASE_SAT_POR_TIPO: Readonly<Record<TipoConClase, ClaseDeLaSat>> = {
  mercaderia: 'Bienes disponibles para la venta',
  materia_prima: 'Materia prima',
  empaques: 'Materia prima',
  producto_en_proceso: 'Producto en proceso',
  producto_terminado: 'Producto terminado',
};

/** La clase de la SAT de un tipo, o `null` si todavía no se decide (suministros y repuestos, INV-P14). */
export function claseDeLaSatDe(tipo: TipoDeInventario): ClaseDeLaSat | null {
  return tipo in CLASE_SAT_POR_TIPO ? CLASE_SAT_POR_TIPO[tipo as TipoConClase] : null;
}

/** El título del bloque del reporte donde cae un tipo: su clase de la SAT o «Sin clase de la SAT». */
export function bloqueDelReporteSemestral(tipo: TipoDeInventario): string {
  return claseDeLaSatDe(tipo) ?? SIN_CLASE_DE_LA_SAT;
}

/** El orden de los bloques del reporte semestral: las clases de la SAT y, al final, lo que aún no tiene clase. */
export const BLOQUES_DEL_REPORTE_SEMESTRAL: readonly string[] = [...CLASES_DE_LA_SAT, SIN_CLASE_DE_LA_SAT];
