import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { ConsultasDeReportesDeCartera } from '../../puertos/puertos-de-reportes-de-cartera.js';

/** Lo que comparten los reportes de cartera. */
export interface DependenciasDeReportesDeCartera {
  guardia: GuardiaDeFunciones;
  consultas: ConsultasDeReportesDeCartera;
  reloj: Reloj;
}
