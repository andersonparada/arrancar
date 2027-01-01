import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoRegistrado } from '../../../../core/contratos/core.contratos.js';
import type { PedidoDeDiferencias } from '../../puertos/repositorio-de-costos.js';
import type { RegistrarDiferenciasDeCosto } from './registrar-diferencias.js';

const CLASES_QUE_REPARTEN = ['costo_adicional', 'rebaja_de_costo', 'correccion_de_produccion'];

interface DatosDeInventarios {
  documentoId: string;
  clase?: string;
  diferencias?: Array<{ movimientoId: string; moduloDeOrigen?: string | null }>;
  repartos?: Array<{ documentoId: string }>;
}

type Revisar = Omit<PedidoDeDiferencias, 'eventoId'>;

/** Qué hay que revisar según el evento de Inventarios; nada para los demás. */
const PEDIDOS: Record<string, (datos: DatosDeInventarios) => Revisar | null> = {
  'inventarios.costo_recalculado': ({ diferencias = [], repartos = [] }) => ({
    movimientos: diferencias.filter((d) => d.moduloDeOrigen === 'produccion').map((d) => d.movimientoId),
    documentos: [...new Set(repartos.map((r) => r.documentoId))],
  }),
  // También el que ordenó otra puesta al día: un lote pudo consumir lo de otro (la salsa en el platillo).
  'inventarios.costo_ajustado': ({ documentoId }) => ({ movimientos: [], documentos: [documentoId] }),
  'inventarios.documento_anulado': ({ documentoId, clase }) =>
    CLASES_QUE_REPARTEN.includes(clase ?? '') ? { movimientos: [], documentos: [documentoId] } : null,
};

/** Escucha `core.eventos_registrados` (§10.4): lo que cambia el costo de un ingrediente ya consumido. */
export class AtenderCambiosDeCosto {
  constructor(private readonly registrar: RegistrarDiferenciasDeCosto) {}

  async ejecutar(operador: Operador, eventos: readonly EventoRegistrado[]): Promise<void> {
    for (const evento of eventos) {
      const pedido = PEDIDOS[evento.nombre]?.(evento.datos as DatosDeInventarios);
      if (pedido) await this.registrar.ejecutar(operador, { ...pedido, eventoId: evento.id });
    }
  }
}
