import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { crearLibroDeExcel } from '../../core/intercambio/contexto.js';
import {
  ConsultarReporte,
  ExportarReporte,
  type DependenciasDeReportes,
} from '../aplicacion/casos-uso/reportes/reportes-de-planilla.js';
import { lectorDeCifras } from './cifras.js';
import { ReportesControlador } from '../http/reportes.controlador.js';
import { rutasDeReportes } from '../http/reportes.rutas.js';
import { IdentidadDeLaEmpresaEnMediador } from '../infraestructura/identidad-de-la-empresa-en-mediador.js';
import { ConsultasDeReportesDrizzle } from '../infraestructura/persistencia/consultas-de-reportes.drizzle.js';
import { PoliticasDeAnticiposEnConfiguracion } from '../infraestructura/politicas-de-anticipos-en-configuracion.js';
import { ConsultasDeReportesDeCuadrillasDrizzle } from '../infraestructura/persistencia/reportes-de-cuadrillas.drizzle.js';
import { ConsultasDeReportesDelDiaDrizzle } from '../infraestructura/persistencia/reportes-del-dia.drizzle.js';
import { PoliticaDeContingenciaEnConfiguracion } from '../infraestructura/politica-de-contingencia-en-configuracion.js';
import { PoliticaDelMesDelIsrEnConfiguracion } from '../infraestructura/politica-del-mes-del-isr-en-configuracion.js';

function dependenciasDeReportes(): DependenciasDeReportes {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    reloj: compartidas.reloj,
    auditoria: compartidas.auditoria,
    consultas: new ConsultasDeReportesDrizzle(),
    cuadrillas: new ConsultasDeReportesDeCuadrillasDrizzle(),
    dias: new ConsultasDeReportesDelDiaDrizzle(),
    politicaDelIsr: new PoliticaDelMesDelIsrEnConfiguracion(),
    politicaDeContingencia: new PoliticaDeContingenciaEnConfiguracion(),
    politicaDeAnticipos: new PoliticasDeAnticiposEnConfiguracion(),
    cifras: lectorDeCifras,
    empresa: new IdentidadDeLaEmpresaEnMediador(),
    excel: crearLibroDeExcel(),
    modulos: new ModulosActivosDeLaCuentaEnRegistro(),
  };
}

/** Raíz de composición de los reportes de la sección Reportes (§13). */
export function rutasDeLosReportesDePlanilla(): FastifyPluginAsyncZod {
  const dependencias = dependenciasDeReportes();
  return rutasDeReportes(
    new ReportesControlador({
      consultar: new ConsultarReporte(dependencias),
      exportar: new ExportarReporte(dependencias),
    }),
  );
}
