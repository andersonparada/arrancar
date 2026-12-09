import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { ReglasDeLaCuenta } from '../aplicacion/reglas-de-la-cuenta.js';
import type { ConsultasMovimientos } from '../aplicacion/puertos/consultas-movimientos.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { PoliticaDeSobregiroEnConfiguracion } from '../infraestructura/politica-de-sobregiro.configuracion.js';

/** Las reglas de la cuenta con la configuración, la carga inicial y los períodos de Contabilidad reales. */
export const reglasDeLaCuentaReales = (consultas: ConsultasMovimientos): ReglasDeLaCuenta =>
  new ReglasDeLaCuenta({
    consultas,
    politicaDeSobregiro: new PoliticaDeSobregiroEnConfiguracion(),
    cargaInicial: new CargaInicialEnMediador(),
    periodosContables: new PeriodosContablesEnMediador(),
  });
