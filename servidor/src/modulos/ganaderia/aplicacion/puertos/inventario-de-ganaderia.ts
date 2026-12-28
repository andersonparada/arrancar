import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Lo que Ganadería le pide a Inventarios sacar de una bodega por una aplicación o un suministro. */
export interface PedidoDeDescarga {
  /** El id de la aplicación o del suministro que consume: es la referencia de la salida y la hace idempotente. */
  origenId: string;
  bodegaId: string;
  fecha: string;
  articuloId: string;
  /** En la unidad base del artículo, como texto. */
  cantidad: string;
  /** Lo que Contabilidad lleva a gasto (V-6); si es nulo, Inventarios usa el del artículo y, sin él, rechaza la descarga. */
  conceptoDeGastoId: string | null;
  /** El lote de Inventarios del que sale; obligatorio si el artículo maneja lotes. */
  loteId?: string | null;
  /** La finca donde se consume. */
  localidadId: string;
  observaciones: string;
}

/**
 * Las salidas de bodega que ordena Ganadería a Inventarios (módulo que puede estar apagado en la cuenta: entonces falla
 * con `ModuloNoDisponible`). Corren dentro de la unidad de trabajo de quien las pide.
 */
export interface InventarioDeGanaderia {
  /** Si la cuenta tiene Inventarios: sin él no se nombra la bodega. */
  estaActivo(operador: Operador): Promise<boolean>;
  /** Devuelve el id del documento de salida. */
  descargar(operador: Operador, pedido: PedidoDeDescarga): Promise<string>;
  anularDescarga(operador: Operador, descarga: { origenId: string; motivo: string }): Promise<void>;
}
