import { PlanillasControlador } from '../http/planillas.controlador.js';
import { ListarPlanillas } from '../aplicacion/casos-uso/planillas/listar-y-obtener-planillas.js';
import { ObtenerPlanilla } from '../aplicacion/casos-uso/planillas/listar-y-obtener-planillas.js';
import { SugerirPlanilla } from '../aplicacion/casos-uso/planillas/sugerir-planilla.js';
import { CrearPlanilla } from '../aplicacion/casos-uso/planillas/crear-planilla.js';
import { CrearPlanillaDeFiniquito } from '../aplicacion/casos-uso/finiquito/crear-planilla-de-finiquito.js';
import { DescartarPlanilla } from '../aplicacion/casos-uso/planillas/descartar-planilla.js';
import { CambiarFechaDePago } from '../aplicacion/casos-uso/planillas/cambiar-fecha-de-pago.js';
import { PoliticasDeFiniquitoEnConfiguracion } from '../infraestructura/politicas-de-finiquito-en-configuracion.js';
import { fechaDePagoDeVacaciones } from './historial-de-finiquito.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import type { DependenciasDeCalculo } from '../aplicacion/casos-uso/planillas/dependencias-de-calculo.js';

/** Las planillas en sí: verlas, sugerir el período, crearlas, cambiarles la fecha de pago y descartarlas. */
export function controladorDePlanillas(dependencias: DependenciasDeCalculo) {
  return new PlanillasControlador({
    listar: new ListarPlanillas(dependencias),
    obtener: new ObtenerPlanilla(dependencias),
    sugerir: new SugerirPlanilla({ ...dependencias, cargaInicial: new CargaInicialEnMediador() }),
    crear: new CrearPlanilla({
      ...dependencias,
      cargaInicial: new CargaInicialEnMediador(),
      pagoDeVacaciones: fechaDePagoDeVacaciones(dependencias),
    }),
    crearFiniquito: new CrearPlanillaDeFiniquito({
      ...dependencias,
      politicasDeFiniquito: new PoliticasDeFiniquitoEnConfiguracion(),
    }),
    descartar: new DescartarPlanilla(dependencias),
    cambiarFechaDePago: new CambiarFechaDePago(dependencias),
  });
}
