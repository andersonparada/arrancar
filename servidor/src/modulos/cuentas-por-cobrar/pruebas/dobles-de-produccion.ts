import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { LineaPreparada } from '../../core/contratos/produccion.contratos.js';
import type {
  IngredienteDeLinea,
  OrdenesDeProduccion,
  PedidoDePreparacion,
} from '../aplicacion/puertos/puertos-de-produccion.js';

/** Producción en memoria: responde lo que la prueba le ponga y anota lo que le pidieron. */
export class ProduccionEnMemoria implements OrdenesDeProduccion {
  readonly preparadas: PedidoDePreparacion[] = [];
  readonly cerradas: string[] = [];
  /** Por artículo del producto; sin nada, la línea no lleva ingredientes. */
  readonly recetas = new Map<string, Pick<LineaPreparada, 'ingredientes' | 'faltantes'>>();
  readonly ingredientes = new Map<string, IngredienteDeLinea[]>();

  async preparar(_operador: Operador, pedido: PedidoDePreparacion): Promise<LineaPreparada[]> {
    this.preparadas.push(pedido);
    return pedido.lineas.map(({ lineaId, articuloId }) => ({
      lineaId,
      ...(this.recetas.get(articuloId) ?? { ingredientes: [], faltantes: [] }),
    }));
  }

  async ingredientesDe(_operador: Operador, lineaIds: string[]): Promise<Map<string, IngredienteDeLinea[]>> {
    return new Map(lineaIds.map((id) => [id, this.ingredientes.get(id) ?? []]));
  }

  async cerrar(_operador: Operador, ventaId: string): Promise<void> {
    this.cerradas.push(ventaId);
  }
}
