/**
 * Las tablas de la Quesería El Potrerito (§7 de `PRODUCCION-VARIOS.md`, caso F de §12): precios y rendimientos
 * inventados. Dinero en centavos; las cantidades, en litros y libras.
 */
import type { FiestaLocal } from '../calendario.js';

export const EMPRESA_DE_LA_QUESERIA = 'Quesería El Potrerito (ejemplo)';
export const DUENA_DE_LA_QUESERIA = 'queseriaduena';
/** Lo que debe ver todo el que la use: en la receta, la dirección (sale en el comprobante) y la hoja. */
export const AVISO_DE_EJEMPLO = 'precios y rendimientos de ejemplo';
export const RECETA = `Queso, crema y suero: ${AVISO_DE_EJEMPLO}`;

/** Chiquimula: la Virgen del Tránsito. */
export const FIESTAS_DE_LA_QUESERIA: readonly FiestaLocal[] = [{ mes: 8, dia: 15 }];

export type CodigoDeProducto = 'QUESO' | 'CREMA' | 'SUERO';
export type CodigoDeArticulo = 'LECHE' | CodigoDeProducto;

export interface ProductoDeLaQueseria {
  codigo: CodigoDeProducto;
  nombre: string;
  /** El de venta, en centavos por libra o por litro. */
  precio: number;
  clase: 'principal' | 'subproducto';
  /** `null`: no vence. */
  diasDeVida: number | null;
}

export const PRODUCTOS: readonly ProductoDeLaQueseria[] = [
  { codigo: 'QUESO', nombre: 'Queso fresco', precio: 2200, clase: 'principal', diasDeVida: 12 },
  { codigo: 'CREMA', nombre: 'Crema', precio: 2000, clase: 'principal', diasDeVida: 10 },
  { codigo: 'SUERO', nombre: 'Suero', precio: 20, clase: 'subproducto', diasDeVida: null },
];

export const precioDe = (codigo: CodigoDeProducto): number => PRODUCTOS.find((p) => p.codigo === codigo)!.precio;

/** Cada tina es de 100 litros que cuestan Q380.00, comprados ese día. */
export const LITROS_POR_LOTE = 100;
export const LECHE_POR_LOTE = 38_000;

export type Rendimiento = Record<CodigoDeProducto, number>;

/** El caso F del diseño: es el que se anota en vivo. */
export const CASO_F: Rendimiento = { QUESO: 28.5, CREMA: 6.5, SUERO: 83 };
/** La leche no rinde siempre igual: la historia alterna estos tres. */
export const RENDIMIENTOS: readonly Rendimiento[] = [
  CASO_F,
  { QUESO: 28, CREMA: 6.5, SUERO: 84 },
  { QUESO: 29, CREMA: 6, SUERO: 83 },
];

/** Lo que se vende el mismo día de cada tina; lo demás, al día siguiente. El suero se va entero el primero. */
export const VENTA_DEL_DIA = { QUESO: 14, CREMA: 3 } as const;

export const INSUMOS_DE_LA_SEMANA = 6_000;
export const SALDO_INICIAL_DEL_BANCO = 200_000;
/** El 5 % del pequeño contribuyente, en milésimas para no usar decimales. */
export const IMPUESTO_POR_MIL = 50;
export const TOPE_DEL_COBRO_DIRECTO = 100_000;

/** Lo que se hace en vivo: el queso dañado, la venta por monto y el flete que llega después. */
export const QUESO_DANADO = 1;
export const VENTA_POR_MONTO = 2_500;
export const FLETE = 3_000;
