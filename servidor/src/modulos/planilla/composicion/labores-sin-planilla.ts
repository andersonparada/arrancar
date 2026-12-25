import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ContarLaboresSinPlanilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/labores-sin-planilla.js';
import { PrestacionesQueSeProvisionan } from '../aplicacion/casos-uso/dias-de-cuadrilla/prestaciones-que-se-provisionan.js';
import { rutasDeLaboresSinPlanilla } from '../http/labores-sin-planilla.rutas.js';
import { ConsultasDeCostoEstimadoDrizzle } from '../infraestructura/persistencia/consultas-de-costo-estimado.drizzle.js';
import { RepositorioDeDatosPatronalesDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-patronales.drizzle.js';
import {
  ReglasDelEstimadoEnConfiguracion,
  ReservaDeIndemnizacionEnConfiguracion,
} from '../infraestructura/reglas-del-estimado-en-configuracion.js';
import { lectorDeCifras } from './cifras.js';

/** El que cuenta las labores sin planilla aprobada: lo usan el aviso de las planillas y la revisión del mes. */
export function contadorDeLaboresSinPlanilla(): ContarLaboresSinPlanilla {
  const { reloj, unidadDeTrabajo } = dependenciasCompartidas();
  return new ContarLaboresSinPlanilla({
    unidadDeTrabajo,
    reloj,
    consultas: new ConsultasDeCostoEstimadoDrizzle(),
    estimado: new ReglasDelEstimadoEnConfiguracion(),
    cifras: lectorDeCifras,
    datosPatronales: new RepositorioDeDatosPatronalesDrizzle(),
    prestaciones: new PrestacionesQueSeProvisionan({
      reserva: new ReservaDeIndemnizacionEnConfiguracion(),
      cifras: lectorDeCifras,
      reloj,
    }),
  });
}

export function rutasDeLasLaboresSinPlanilla(): FastifyPluginAsyncZod {
  return rutasDeLaboresSinPlanilla(contadorDeLaboresSinPlanilla());
}
