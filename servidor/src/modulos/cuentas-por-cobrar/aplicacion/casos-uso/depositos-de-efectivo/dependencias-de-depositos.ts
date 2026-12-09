import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type {
  ConsultasDeDepositosDeEfectivo,
  OrdenesDeDepositoAlBanco,
  RepositorioDeDepositosDeEfectivo,
} from '../../puertos/puertos-de-depositos.js';

/** El recurso con que se auditan los depósitos de efectivo. */
export const RECURSO_DE_DEPOSITOS = 'cuentas-por-cobrar.depositos-de-efectivo';

/** Lo que necesita depositar o anular un depósito de efectivo. */
export interface DependenciasDeDepositar {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  depositos: RepositorioDeDepositosDeEfectivo;
  lecturas: ConsultasDeDepositosDeEfectivo;
  banco: OrdenesDeDepositoAlBanco;
}

/** Lo que necesita leer depósitos y el efectivo pendiente. */
export interface DependenciasDeLeerDepositos {
  unidadDeTrabajo: UnidadDeTrabajo;
  depositos: ConsultasDeDepositosDeEfectivo;
  reloj: Reloj;
}
