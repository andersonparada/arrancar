import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { LineaPreparada } from '../../../core/contratos/produccion.contratos.js';
import type { OrdenesEntreModulos } from '../../../core/contratos/mediador.contratos.js';

export type PedidoDePreparacion = OrdenesEntreModulos['produccion.preparar_venta']['datos'];

export interface IngredienteDeLinea {
  articuloId: string;
  nombre: string;
  /** Lo que lleva toda la línea, en la unidad base. */
  cantidad: string;
}

/** Lo que Ventas le pide a Producción por lo que se hace al momento de venderlo, en la transacción de la venta. */
export interface OrdenesDeProduccion {
  /** @throws RequiereProduccion con el módulo apagado, y las de la receta. */
  preparar(operador: Operador, pedido: PedidoDePreparacion, producto: string): Promise<LineaPreparada[]>;
  /** Lo que lleva cada línea ya preparada; vacío sin el módulo. */
  ingredientesDe(operador: Operador, lineaIds: string[]): Promise<Map<string, IngredienteDeLinea[]>>;
  /** Al anular la venta. Sin el módulo no hay nada que cerrar. */
  cerrar(operador: Operador, ventaId: string): Promise<void>;
}
