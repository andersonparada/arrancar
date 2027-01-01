import type { ConteoAnuladoConCantidades } from '../../../core/contratos/inventarios-correcciones.contratos.js';

export interface PedidoDeConteos {
  fechaDelLote: string;
  anotadoEn: string;
  bodegaDelLote: string;
  ajustesDelLote: readonly string[];
}

export interface ConteoQueImpide {
  numero: number;
  estado: string;
  articulo: string;
}

/** Lo que los conteos y los ajustes dicen de un artículo desde que se anotó un lote. */
export interface ConteosDeArticulos {
  bloquearTodasLasBodegas(): Promise<void>;
  conteoQueImpide(pedido: PedidoDeConteos, articuloId: string): Promise<ConteoQueImpide | null>;
  anuladosConCantidades(pedido: PedidoDeConteos, articuloId: string): Promise<ConteoAnuladoConCantidades[]>;
  tieneAjustes(pedido: PedidoDeConteos, articuloId: string, sentido: 1 | -1): Promise<boolean>;
  /** Los artículos de esas entradas con una salida posterior (faltante, retiro o donación) ya facturada. */
  facturadosDespuesDe(entradaIds: readonly string[]): Promise<string[]>;
}
