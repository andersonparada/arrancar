import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoRegistrado } from '../../../../core/contratos/core.contratos.js';
import type { PedidoDeRecalculos } from '../../puertos/aplicaciones.js';
import type { RegistradorDeRecalculos } from './registrador-de-recalculos.js';

const MODULO = 'cultivos';
const CLASES_QUE_REPARTEN = ['costo_adicional', 'rebaja_de_costo', 'correccion_de_produccion'];

interface DatosDeInventarios {
  documentoId: string;
  documentoDeInventarioId?: string;
  clase?: string;
  diferencias?: Array<{ movimientoId: string; moduloDeOrigen?: string | null }>;
  repartos?: Array<{ documentoId: string }>;
  /** La rebaja de una bonificación de «Me llegó»; el `documentoId` de ese evento es el de la baja. */
  ajuste?: { documentoId: string } | null;
}

/** Qué hay que revisar según el evento de Inventarios; nada para los demás. */
const PEDIDOS: Record<string, (datos: DatosDeInventarios) => PedidoDeRecalculos | null> = {
  'inventarios.costo_recalculado': ({ diferencias = [], repartos = [] }) => ({
    movimientos: diferencias.filter((d) => d.moduloDeOrigen === MODULO).map((d) => d.movimientoId),
    documentos: [...new Set(repartos.map((r) => r.documentoId))],
  }),
  // También el que ordenó un cierre de Cultivos: la cosecha pudo usarse como semilla.
  'inventarios.costo_ajustado': ({ documentoId }) => ({ movimientos: [], documentos: [documentoId] }),
  // La bonificación no publica `costo_ajustado`: su rebaja viaja dentro de la baja. Anularla sí se anuncia.
  'inventarios.baja_por_facturar': ({ ajuste }) =>
    ajuste ? { movimientos: [], documentos: [ajuste.documentoId] } : null,
  // La corrección de peso de un lote no publica `costo_ajustado`: su documento llega por el hecho de Producción.
  'produccion.correccion_de_peso_aprobada': ({ documentoDeInventarioId }) =>
    documentoDeInventarioId ? { movimientos: [], documentos: [documentoDeInventarioId] } : null,
  'inventarios.documento_anulado': ({ documentoId, clase }) =>
    CLASES_QUE_REPARTEN.includes(clase ?? '') ? { movimientos: [], documentos: [documentoId] } : null,
};

/**
 * Escucha `core.eventos_registrados`: cuando Inventarios cambia el costo de un insumo ya aplicado (una compra con fecha
 * anterior, un flete, una rebaja o su anulación), la diferencia llega al ciclo si está abierto y a variación si ya cerró.
 * Corre dentro de la transacción de quien lo causó, que puede no ver la localidad del ciclo: lee y escribe por funciones
 * `security definer` y no por la RLS del operador (S-1, §5.17).
 */
export class AtenderRecalculoDeInsumos {
  constructor(private readonly registrador: RegistradorDeRecalculos) {}

  async ejecutar(operador: Operador, eventos: readonly EventoRegistrado[]): Promise<void> {
    for (const evento of eventos) {
      const pedido = PEDIDOS[evento.nombre]?.(evento.datos as DatosDeInventarios);
      if (pedido && pedido.movimientos.length + pedido.documentos.length > 0)
        await this.registrador.registrar(operador, { ...pedido, eventoId: evento.id });
    }
  }
}
