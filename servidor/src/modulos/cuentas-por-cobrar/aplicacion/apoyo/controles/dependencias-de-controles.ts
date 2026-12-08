import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que usan los casos de uso de los controles. */
export interface DependenciasDeControles {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  configuracion: ConfiguracionDeControles;
}
