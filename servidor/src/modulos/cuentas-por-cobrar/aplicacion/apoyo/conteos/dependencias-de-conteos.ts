import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { DineroGuardado } from '../../puertos/puerto-del-dinero-guardado.js';
import type { RepositorioDeAjustesDeConteo, RepositorioDeConteos } from '../../puertos/puertos-de-conteos.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { Autorizantes } from '../autorizaciones/autorizantes.js';

export const RECURSO_DE_CONTEOS = 'cuentas-por-cobrar.conteos-de-valores';
export const RECURSO_DE_AJUSTES_DE_CONTEO = 'cuentas-por-cobrar.ajustes-de-conteo';

export interface DependenciasDeConteos {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  periodos: PeriodosContables;
  conteos: RepositorioDeConteos;
  ajustes: RepositorioDeAjustesDeConteo;
  dinero: Pick<DineroGuardado, 'saldosAl' | 'menorSaldo'>;
  autorizantes: Pick<Autorizantes, 'exigirQueSePuedaAutoaprobar'>;
  permisosDeUsuario: PermisosDeUsuario;
}
