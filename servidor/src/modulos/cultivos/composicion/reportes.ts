import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearLibroDeExcel } from '../../core/intercambio/contexto.js';
import {
  ConsultarReporte,
  ExportarReporte,
  type DependenciasDeReportes,
} from '../aplicacion/casos-uso/reportes/reportes-de-cultivos.js';
import { ReportesControlador } from '../http/reportes.controlador.js';
import { rutasDeReportes } from '../http/reportes.rutas.js';
import { IdentidadDeLaEmpresaEnMediador } from '../infraestructura/identidad-de-la-empresa-en-mediador.js';
import { ManoDeObraEnMediador } from '../infraestructura/mano-de-obra-en-mediador.js';
import { ParametrosDeReportesEnConfiguracion } from '../infraestructura/parametros-de-reportes-en-configuracion.js';
import { ConsultasDeReportesDrizzle } from '../infraestructura/persistencia/consultas-de-reportes.drizzle.js';

function dependenciasDeReportes(): DependenciasDeReportes {
  const { unidadDeTrabajo, reloj, auditoria } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    reloj,
    auditoria,
    consultas: new ConsultasDeReportesDrizzle(),
    parametros: new ParametrosDeReportesEnConfiguracion(),
    manoDeObra: new ManoDeObraEnMediador(),
    empresa: new IdentidadDeLaEmpresaEnMediador(),
    excel: crearLibroDeExcel(),
  };
}

/** Raíz de composición de los reportes de la sección Reportes (§13). */
export function rutasDeLosReportesDeCultivos(): FastifyPluginAsyncZod {
  const dependencias = dependenciasDeReportes();
  return rutasDeReportes(
    new ReportesControlador({
      consultar: new ConsultarReporte(dependencias),
      exportar: new ExportarReporte(dependencias),
    }),
  );
}
