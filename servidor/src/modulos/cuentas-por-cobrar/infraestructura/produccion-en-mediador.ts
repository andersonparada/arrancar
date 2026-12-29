import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/produccion.contratos.js';
import type { LineaPreparada } from '../../core/contratos/produccion.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  IngredienteDeLinea,
  OrdenesDeProduccion,
  PedidoDePreparacion,
} from '../aplicacion/puertos/puertos-de-produccion.js';
import { RequiereProduccion } from '../dominio/errores-de-descarga.js';

/** Las órdenes y preguntas de la venta a Producción, por el mediador. */
export class ProduccionEnMediador implements OrdenesDeProduccion {
  async preparar(operador: Operador, pedido: PedidoDePreparacion, producto: string): Promise<LineaPreparada[]> {
    try {
      return (await mediador.enviar(operador, 'produccion.preparar_venta', pedido)).lineas;
    } catch (error) {
      if (error instanceof ModuloNoDisponible) throw new RequiereProduccion(producto);
      throw error;
    }
  }

  async ingredientesDe(operador: Operador, lineaIds: string[]): Promise<Map<string, IngredienteDeLinea[]>> {
    if (lineaIds.length === 0) return new Map();
    const respuestas = await mediador.preguntarATodos(operador, 'produccion.ingredientes_de_lineas', { lineaIds });
    const lineas = respuestas.flatMap(({ respuesta }) => respuesta.lineas);
    return new Map(lineas.map((linea) => [linea.lineaId, linea.ingredientes]));
  }

  async cerrar(operador: Operador, ventaId: string): Promise<void> {
    try {
      await mediador.enviar(operador, 'produccion.cerrar_preparaciones', { ventaId });
    } catch (error) {
      if (!(error instanceof ModuloNoDisponible)) throw error;
    }
  }
}
