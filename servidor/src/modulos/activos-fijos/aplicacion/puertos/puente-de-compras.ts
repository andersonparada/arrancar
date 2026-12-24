import type { PropositoDeSaldos } from '../../../core/contratos/contabilidad.contratos.js';
import type { InicioDeLaContabilidad } from './fecha-de-inicio-contable.js';

/** Lo que las compras de activos tienen en su puente a una fecha. Montos en centavos. */
export interface PendienteDeCapitalizar {
  /** El saldo de la puente, con signo (positivo = deudor). */
  saldoCentavos: number;
  compras: { cantidad: number; montoCentavos: number };
  /** Notas de crédito sin aplicar; el monto, en positivo. */
  notas: { cantidad: number; montoCentavos: number };
}

export interface CorteDeLaPuente {
  fecha: string;
  /** La fecha de inicio de la empresa: ningún documento tiene efecto antes de ella. */
  fechaDeInicio: string | null;
  /** En la apertura todo cuenta como esté al consultar; en la cuadratura, lo descartado y lo de control, por fecha. */
  proposito: PropositoDeSaldos;
  /** Para saber qué compras recogió la apertura; `null` sin Contabilidad activa o sin inicio. */
  inicioContable: InicioDeLaContabilidad | null;
  /** Las compras anuladas cuya partida se reversó después de `fecha` (solo en la cuadratura). */
  comprasReversadasDespues?: readonly string[];
}

/** El saldo de la puente de compras de activos, calculado del libro, los costos y los descartes (no se guarda). */
export interface PuenteDeCompras {
  pendienteAl(corte: CorteDeLaPuente): Promise<PendienteDeCapitalizar>;
}
