import { inArray } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/inventarios-produccion.contratos.js';
import '../../core/contratos/inventarios.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { movimientos } from '../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import type {
  InsumoSacado,
  InventarioParaAplicar,
  SalidaHecha,
  SalidaPedida,
} from '../aplicacion/puertos/aplicaciones.js';

const MODULO = 'cultivos';

const sinSigno = (cantidad: string): string => cantidad.replace(/^-/, '');

type Movimiento = Pick<typeof movimientos.$inferSelect, 'cantidad' | 'cantidadEscrita' | 'unidadEscritaId' | 'loteId'>;

const SIN_MOVIMIENTO: Movimiento = { cantidad: '0', cantidadEscrita: null, unidadEscritaId: null, loteId: null };

/** Lo que dejó el movimiento: la cantidad en la unidad base, la escrita (la base si no hubo otra) y el lote. */
function cantidadesDe(movimiento: Movimiento = SIN_MOVIMIENTO) {
  const cantidadBase = sinSigno(movimiento.cantidad);
  return {
    cantidadBase,
    cantidadEscrita: sinSigno(movimiento.cantidadEscrita ?? cantidadBase),
    unidadEscritaId: movimiento.unidadEscritaId,
    loteId: movimiento.loteId,
  };
}

/**
 * Las órdenes que Cultivos le pide a Inventarios (`registrar_salida_a_produccion`, `anular_documento_de_origen`): corren
 * en la transacción de la aplicación y con la RLS del operador, así que una bodega que no ve no existe para él. Este
 * módulo no importa nada de Inventarios más que sus tablas, para leer lo que dejó cada movimiento.
 */
export class InventarioEnMediador implements InventarioParaAplicar {
  async sacar(operador: Operador, pedido: SalidaPedida): Promise<SalidaHecha> {
    const { aplicacionId, bodegaId, fecha, renglones } = pedido;
    const respuesta = await mediador.enviar(operador, 'inventarios.registrar_salida_a_produccion', {
      origen: { modulo: MODULO, documentoId: aplicacionId },
      ...{ bodegaId, fecha, renglones },
    });
    const detalle = await this.detalleDe(respuesta.porLinea.map((linea) => linea.movimientoId));
    const sacados: InsumoSacado[] = respuesta.porLinea.map(({ movimientoId, articuloId, costoCentavos }) => ({
      ...{ movimientoId, articuloId, costoCentavos },
      ...cantidadesDe(detalle.get(movimientoId)),
    }));
    return { documentoId: respuesta.documentoId, renglones: sacados };
  }

  async anular(operador: Operador, entrada: { aplicacionId: string; motivo: string }): Promise<void> {
    await mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
      origen: { modulo: MODULO, documentoId: entrada.aplicacionId },
      clase: 'salida_a_produccion',
      motivo: entrada.motivo,
    });
  }

  private async detalleDe(ids: readonly string[]): Promise<Map<string, Movimiento>> {
    const filas = await transaccionEnCurso()
      .select({
        id: movimientos.id,
        cantidad: movimientos.cantidad,
        cantidadEscrita: movimientos.cantidadEscrita,
        unidadEscritaId: movimientos.unidadEscritaId,
        loteId: movimientos.loteId,
      })
      .from(movimientos)
      .where(inArray(movimientos.id, [...ids]));
    return new Map(filas.map((fila) => [fila.id, fila]));
  }
}
