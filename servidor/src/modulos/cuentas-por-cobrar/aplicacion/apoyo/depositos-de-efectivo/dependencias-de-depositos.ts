import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type {
  ConsultasDeDepositosDeEfectivo,
  OrdenesDeDepositoAlBanco,
  RepositorioDeDepositosDeEfectivo,
} from '../../puertos/puertos-de-depositos.js';
import type { AjustesVigentes } from '../../puertos/puertos-de-conteos.js';
import type { DineroGuardado } from '../../puertos/puerto-del-dinero-guardado.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** El recurso con que se auditan los depósitos de efectivo. */
export const RECURSO_DE_DEPOSITOS = 'cuentas-por-cobrar.depositos-de-efectivo';

/** Lo que necesita depositar o anular un depósito de efectivo. */
export interface DependenciasDeDepositar {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  depositos: RepositorioDeDepositosDeEfectivo;
  lecturas: ConsultasDeDepositosDeEfectivo;
  banco: OrdenesDeDepositoAlBanco;
  dinero: DineroGuardado;
  ajustesDeConteo: AjustesVigentes;
}

/** Lo que necesita leer depósitos y el efectivo pendiente. */
export interface DependenciasDeLeerDepositos {
  guardia: GuardiaDeFunciones;
  depositos: ConsultasDeDepositosDeEfectivo;
  reloj: Reloj;
}
