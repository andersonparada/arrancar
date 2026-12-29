import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/produccion.contratos.js';
import type { LineaPreparada, OpcionesDeReceta } from '../../core/contratos/produccion.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  CambioDeIngrediente,
  IngredienteDeLinea,
  OrdenesDeProduccion,
  PedidoDeElecciones,
  PedidoDeOpciones,
  PedidoDePreparacion,
  RecetasAlMomento,
} from '../aplicacion/puertos/puertos-de-produccion.js';
import { RequiereProduccion } from '../dominio/errores-de-descarga.js';

/** Con Recetas y producción apagado, lo que se hace al momento no se puede vender ni preparar. */
async function conProduccion<Respuesta>(producto: string, pedir: () => Promise<Respuesta>): Promise<Respuesta> {
  try {
    return await pedir();
  } catch (error) {
    if (error instanceof ModuloNoDisponible) throw new RequiereProduccion(producto);
    throw error;
  }
}

/** Las órdenes y preguntas de la venta a Producción, por el mediador. */
export class ProduccionEnMediador implements OrdenesDeProduccion {
  async preparar(operador: Operador, pedido: PedidoDePreparacion, producto: string): Promise<LineaPreparada[]> {
    return conProduccion(producto, async () => {
      return (await mediador.enviar(operador, 'produccion.preparar_venta', pedido)).lineas;
    });
  }

  async anotarElecciones(operador: Operador, pedido: PedidoDeElecciones, producto: string): Promise<void> {
    await conProduccion(producto, () => mediador.enviar(operador, 'produccion.guardar_elecciones', pedido));
  }

  async cambiarIngrediente(operador: Operador, cambio: CambioDeIngrediente, producto: string): Promise<void> {
    await conProduccion(producto, () => mediador.enviar(operador, 'produccion.cambiar_ingrediente', cambio));
  }

  async opcionesParaVender(operador: Operador, pedido: PedidoDeOpciones): Promise<OpcionesDeReceta[]> {
    if (pedido.articuloIds.length === 0) return [];
    const respuestas = await mediador.preguntarATodos(operador, 'produccion.opciones_para_vender', pedido);
    return respuestas.flatMap(({ respuesta }) => respuesta.recetas);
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

export class RecetasAlMomentoEnMediador implements RecetasAlMomento {
  async articulos(operador: Operador): Promise<string[]> {
    const respuestas = await mediador.preguntarATodos(operador, 'produccion.articulos_al_vender', {});
    return respuestas.flatMap(({ respuesta }) => respuesta.articuloIds);
  }
}
