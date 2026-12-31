import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  AceptacionResuelta,
  DteVistoPorLaSat,
} from '../../../core/contratos/facturacion-fel-aceptacion.contratos.js';

export interface AvisosDeAceptacion {
  /** Corre en la transacción de quien marca: el dueño reacciona ahí mismo. */
  resuelta(operador: Operador, aviso: AceptacionResuelta): Promise<void>;
}

export interface BandejaDeLaSat {
  /** Lo que la bandeja de la SAT tiene de esas autorizaciones; vacío si nadie la lleva. */
  vistos(operador: Operador, autorizaciones: string[]): Promise<DteVistoPorLaSat[]>;
}
