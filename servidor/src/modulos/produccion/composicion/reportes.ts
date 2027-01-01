import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearLibroDeExcel } from '../../core/intercambio/contexto.js';
import {
  ConsultarReporte,
  ExportarReporte,
  type DependenciasDeReportes,
} from '../aplicacion/casos-uso/reportes/generar-reporte.js';
import { rutasDeReportes } from '../http/reportes.rutas.js';
import { DatosAjenosDeReportesEnMediador } from '../infraestructura/datos-ajenos-de-reportes-en-mediador.js';
import { consultasDeReportes } from '../infraestructura/persistencia/consultas-de-reportes.drizzle.js';
import { PoliticaDeProduccionEnConfiguracion } from '../infraestructura/politica-en-configuracion.js';

/** Raíz de composición de los reportes (PRO-6). */
export function rutasDeLosReportesDeProduccion(): FastifyPluginAsyncZod {
  const { unidadDeTrabajo, reloj, auditoria } = dependenciasCompartidas();
  const dependencias: DependenciasDeReportes = {
    ...{ unidadDeTrabajo, reloj, auditoria },
    consultas: consultasDeReportes(),
    ajenos: new DatosAjenosDeReportesEnMediador(),
    politica: new PoliticaDeProduccionEnConfiguracion(),
    excel: crearLibroDeExcel(),
  };
  return rutasDeReportes({
    consultar: new ConsultarReporte(dependencias),
    exportar: new ExportarReporte(dependencias),
  });
}
