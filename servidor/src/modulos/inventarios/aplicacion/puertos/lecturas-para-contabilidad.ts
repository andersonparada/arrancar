import type { CorteConAnuladas } from '../../../core/base-datos/compras-en-la-puente.sql.js';

/** Las compras cuya mercadería lleva demasiado sin recibirse: cuántas y desde cuándo (la más antigua). */
export interface ComprasSinRecibir {
  cantidad: number;
  desde: string;
}

/** A qué fecha se mide el puente y desde cuándo empezó a operar la empresa (`null`: sin fecha de inicio). */
export type CorteDelPuente = CorteConAnuladas;

/** A qué fecha se mide lo pendiente y hasta cuándo se emitió la compra. */
export interface CortesDeComprasSinRecibir extends CorteConAnuladas {
  emitidasHasta: string;
}

/** Una entrada por facturar vigente a una fecha: lo que todavía se le debe a su proveedor. */
export interface EntradaPorFacturarAlCorte {
  numero: number;
  terceroId: string;
  proveedorId: string;
  fecha: string;
  centavos: bigint;
  /** Queda alguna cantidad sin factura, devolución ni baja. */
  pendiente: boolean;
  /** Anotada sin precio: no ha entrado a la bodega. */
  sinPrecio: boolean;
}

/**
 * Lo que Inventarios le informa a Contabilidad, siempre de toda la empresa activa: nunca se une a los documentos de
 * inventario, que se ven por bodega, porque un usuario con una sola bodega daría un saldo recortado. Montos en centavos.
 */
export interface LecturasParaContabilidad {
  /** El valor del kardex al final de `fecha`, por tipo de inventario. */
  valorPorTipo(fecha: string): Promise<{ tipoDeInventario: string; centavos: bigint }[]>;
  /**
   * Lo que falta por recibir de las líneas en el puente con fecha de efecto hasta el corte (la mayor entre la emisión y
   * el inicio de la empresa, como su partida); las notas de crédito restan.
   */
  pendienteEnElPuente(corte: CorteDelPuente): Promise<bigint>;
  /** Deterioros menos reversiones vigentes hasta `fecha`. */
  estimacionDeDeterioro(fecha: string): Promise<bigint>;
  /** Las facturas emitidas hasta `emitidasHasta` que al corte tienen algo pendiente de recibir; `null` si no hay. */
  comprasSinRecibir(cortes: CortesDeComprasSinRecibir): Promise<ComprasSinRecibir | null>;
  /** Las entradas por facturar vigentes hasta `fecha`, de todas las bodegas; vacío si la empresa no usa «Me llegó». */
  porFacturarAl(fecha: string): Promise<EntradaPorFacturarAlCorte[]>;
  /** Los proveedores con compras en el puente que al corte no se han recibido ni ligado. */
  proveedoresConPuentePendiente(corte: CorteDelPuente): Promise<string[]>;
}
