import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  IngredientePreparado,
  LineaPreparada,
  OpcionesDeReceta,
} from '../../../core/contratos/produccion.contratos.js';
import type { OrdenesEntreModulos, PreguntasEntreModulos } from '../../../core/contratos/mediador.contratos.js';

export type PedidoDePreparacion = OrdenesEntreModulos['produccion.preparar_venta']['datos'];
export type PedidoDeElecciones = OrdenesEntreModulos['produccion.guardar_elecciones']['datos'];
export type CambioDeIngrediente = OrdenesEntreModulos['produccion.cambiar_ingrediente']['datos'];
export type PedidoDeOpciones = PreguntasEntreModulos['produccion.opciones_para_vender']['datos'];

/** Lo que lleva toda la línea de un ingrediente, en la unidad base. */
export type IngredienteDeLinea = IngredientePreparado;

/** Para registrar productos: qué artículos se hacen al momento de venderlos. Vacío sin Recetas y producción. */
export interface RecetasAlMomento {
  articulos(operador: Operador): Promise<string[]>;
}

/** Lo que Ventas le pide a Producción por lo que se hace al momento de venderlo, en la transacción de la venta. */
export interface OrdenesDeProduccion {
  /** @throws RequiereProduccion con el módulo apagado, y las de la receta. */
  preparar(operador: Operador, pedido: PedidoDePreparacion, producto: string): Promise<LineaPreparada[]>;
  /** Lo elegido de un pedido. @throws RequiereProduccion y las de la elección. */
  anotarElecciones(operador: Operador, pedido: PedidoDeElecciones, producto: string): Promise<void>;
  /** «Usar otro ingrediente». @throws RequiereProduccion y las de la elección. */
  cambiarIngrediente(operador: Operador, cambio: CambioDeIngrediente, producto: string): Promise<void>;
  /** Lo que se pregunta al vender; vacío sin el módulo. */
  opcionesParaVender(operador: Operador, pedido: PedidoDeOpciones): Promise<OpcionesDeReceta[]>;
  /** Lo que lleva cada línea ya preparada; vacío sin el módulo. */
  ingredientesDe(operador: Operador, lineaIds: string[]): Promise<Map<string, IngredienteDeLinea[]>>;
  /** Al anular la venta. Sin el módulo no hay nada que cerrar. */
  cerrar(operador: Operador, ventaId: string): Promise<void>;
}
