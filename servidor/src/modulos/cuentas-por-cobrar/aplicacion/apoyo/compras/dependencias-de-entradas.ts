import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { DineroGuardado } from '../../puertos/puerto-del-dinero-guardado.js';
import type { AjustesVigentes } from '../../puertos/puertos-de-conteos.js';
import type { RepositorioDeEntradasDeValores } from '../../puertos/puertos-de-entradas.js';
import type { FuncionesDeLaEmpresa } from '../../puertos/puertos-de-funciones.js';
import type { DependenciasDeSalidas } from '../salidas-de-valores/dependencias-de-salidas.js';

export const RECURSO_DE_ENTRADAS = 'cuentas-por-cobrar.entradas-de-valores';

/** Lo que necesita mover el dinero guardado por una compra ya pagada (LC-DP-9). */
export interface DependenciasDeCompras extends Omit<DependenciasDeSalidas, 'dinero'> {
  dinero: Pick<DineroGuardado, 'menorSaldo' | 'seLlevaAl' | 'antesDelPrimerConteo'>;
  entradas: RepositorioDeEntradasDeValores;
  ajustesDeConteo: AjustesVigentes;
  funciones: FuncionesDeLaEmpresa;
  permisosDeUsuario: PermisosDeUsuario;
}
