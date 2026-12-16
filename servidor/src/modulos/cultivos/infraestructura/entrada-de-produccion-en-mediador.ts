import { inArray } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/inventarios-produccion.contratos.js';
import '../../core/contratos/inventarios.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { movimientos } from '../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import type {
  EntradaHecha,
  EntradaPedida,
  InventarioParaCosechar,
  ProductoEntrado,
} from '../aplicacion/puertos/cosechas.js';

const MODULO = 'cultivos';

/**
 * Las órdenes que Cultivos le pide a Inventarios para las cosechas (`registrar_entrada_de_produccion`,
 * `anular_documento_de_origen`): corren en la transacción de la cosecha y con la RLS del operador, así que una bodega que
 * no ve no existe para él. Cada producto entra a su costo fijo y con el lote del ciclo (el código del ciclo).
 */
export class EntradaDeProduccionEnMediador implements InventarioParaCosechar {
  async meter(operador: Operador, pedido: EntradaPedida): Promise<EntradaHecha> {
    const { cosechaId, bodegaId, fecha, renglones } = pedido;
    const respuesta = await mediador.enviar(operador, 'inventarios.registrar_entrada_de_produccion', {
      origen: { modulo: MODULO, documentoId: cosechaId },
      ...{ bodegaId, fecha },
      renglones: renglones.map(({ articuloId, cantidad, costoCentavos, codigoDeLote }) => ({
        ...{ articuloId, cantidad, costoCentavos },
        lote: { codigo: codigoDeLote },
      })),
    });
    const detalle = await this.detalleDe(respuesta.porLinea.map((linea) => linea.movimientoId));
    const entrados: ProductoEntrado[] = respuesta.porLinea.map(({ movimientoId, articuloId }) => ({
      movimientoId,
      articuloId,
      loteId: detalle.get(movimientoId)?.loteId ?? null,
      cantidadBase: (detalle.get(movimientoId)?.cantidad ?? '0').replace(/^-/, ''),
    }));
    return { documentoId: respuesta.documentoId, renglones: entrados };
  }

  async anular(operador: Operador, entrada: { cosechaId: string; motivo: string }): Promise<void> {
    await mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
      origen: { modulo: MODULO, documentoId: entrada.cosechaId },
      clase: 'entrada_de_produccion',
      motivo: entrada.motivo,
    });
  }

  private async detalleDe(ids: readonly string[]): Promise<Map<string, { cantidad: string; loteId: string | null }>> {
    const filas = await transaccionEnCurso()
      .select({ id: movimientos.id, cantidad: movimientos.cantidad, loteId: movimientos.loteId })
      .from(movimientos)
      .where(inArray(movimientos.id, [...ids]));
    return new Map(filas.map((fila) => [fila.id, fila]));
  }
}
