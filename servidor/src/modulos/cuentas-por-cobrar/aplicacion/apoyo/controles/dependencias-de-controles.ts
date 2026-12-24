import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { PreparadorDeAutorizacion } from '../../funciones/preparador-de-autorizacion.js';
import type { CandadoDeFunciones } from '../../puertos/puertos-de-funciones.js';

/** Lo que usan los casos de uso de los controles. */
export interface DependenciasDeControles {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  configuracion: ConfiguracionDeControles;
  /** Para que dos cambios a la vez no suban un tope sin que nadie lo autorice. */
  candado: CandadoDeFunciones;
  autorizacion: PreparadorDeAutorizacion;
}
