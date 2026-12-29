import type {} from './mediador.contratos.js';

/** Por qué se perdió; las mismas causas de faltante de un ajuste de Inventarios. */
export type CausaDePerdida = 'perecedero_o_vencimiento' | 'caso_fortuito' | 'robo_o_hurto' | 'sin_causa_exceptuada';

export interface LineaDePerdidaDeProduccion {
  articuloId: string;
  loteId?: string | null;
  /** En positivo, en la unidad escrita (la base si no se indica). */
  cantidad: string;
  unidadId?: string | null;
  causa: CausaDePerdida;
  soporteNumero?: string | null;
  soporteFecha?: string | null;
}

declare module './mediador.contratos.js' {
  /**
   * Lo perdido al producir (`docs/modulos/planes-2026-12-28/PRODUCCION.md` §6.2 y §9, PRO-0b): un ajuste de Inventarios
   * con origen `produccion` y sin módulo de origen. Los permisos los dice quien ordena, sacados de la sesión.
   */
  interface OrdenesEntreModulos {
    /**
     * Crea el ajuste por aprobar; mientras espera, la cantidad queda apartada. Lo aprueba en el acto solo si la empresa
     * no pide aprobación, `puedeAprobar` y ninguna línea espera soporte. No es idempotente: lo cuida quien ordena.
     */
    'inventarios.registrar_perdida_de_produccion': {
      datos: {
        bodegaId: string;
        fecha: string;
        /** Dice de qué lote viene: quien aprueba puede no ver la orden. */
        observaciones: string;
        lineas: LineaDePerdidaDeProduccion[];
        puedeAprobar: boolean;
      };
      respuesta: { ajusteId: string; numero: number; estado: 'por_aprobar' | 'aprobado'; avisos: string[] };
    };
    /**
     * Rechaza la que espera o anula la aprobada (exige `puedeAnular`, otra persona y sin correcciones). Una ya
     * rechazada o anulada se deja como está.
     */
    'inventarios.anular_perdida_de_produccion': {
      datos: { ajusteId: string; motivo: string; puedeAnular: boolean };
      respuesta: { estado: 'rechazado' | 'anulado'; avisos: string[] };
    };
  }
}
