import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearLibroDeExcel } from '../../core/intercambio/contexto.js';
import type { DependenciasDeImpresion } from '../aplicacion/casos-uso/impresion/dependencias-de-impresion.js';
import { GenerarCertificadoDeTrabajo } from '../aplicacion/casos-uso/impresion/generar-certificado-de-trabajo.js';
import { GenerarConstanciasDeLiquidacion } from '../aplicacion/casos-uso/impresion/generar-constancias-de-liquidacion.js';
import { GenerarRecibosEnPdf } from '../aplicacion/casos-uso/impresion/generar-recibos-en-pdf.js';
import {
  ConsultarReporteDePlanilla,
  ExportarReporteDePlanilla,
} from '../aplicacion/casos-uso/impresion/reporte-de-la-planilla.js';
import { GenerarConstanciasDeVacaciones } from '../aplicacion/casos-uso/impresion/generar-constancias-de-vacaciones.js';
import { ConsultasDeConstanciasDeVacacionesDrizzle } from '../infraestructura/persistencia/consultas-de-constancias-de-vacaciones.drizzle.js';
import { GeneradorPdfkitDeConstanciaDeVacaciones } from '../infraestructura/pdf/generador-pdfkit-de-constancia-de-vacaciones.js';
import { lectorDeConstanciaDeVacaciones } from './vacaciones.js';
import { ImpresionControlador } from '../http/impresion.controlador.js';
import { rutasDeImpresion } from '../http/impresion.rutas.js';
import { IdentidadDeLaEmpresaEnMediador } from '../infraestructura/identidad-de-la-empresa-en-mediador.js';
import { ConsultasDePlanillasDrizzle } from '../infraestructura/persistencia/consultas-de-planillas.drizzle.js';
import { ConsultasDeRecibosDrizzle } from '../infraestructura/persistencia/consultas-de-recibos.drizzle.js';
import { ConsultasParaImprimirDrizzle } from '../infraestructura/persistencia/consultas-para-imprimir.drizzle.js';
import { RepositorioGruposDePagoDrizzle } from '../infraestructura/persistencia/repositorio-grupos-de-pago.drizzle.js';
import { EmisionesDeConstanciaDrizzle } from '../infraestructura/persistencia/emisiones-de-constancia.drizzle.js';
import { GeneradorPdfkitDeCertificado } from '../infraestructura/pdf/generador-pdfkit-de-certificado.js';
import { ConsultasDelCertificadoDrizzle } from '../infraestructura/persistencia/consultas-del-certificado.drizzle.js';
import { GeneradorPdfkitDeRecibos } from '../infraestructura/pdf/generador-pdfkit-de-recibos.js';
import { PoliticasDeImpresionEnConfiguracion } from '../infraestructura/politicas-de-impresion-en-configuracion.js';

function dependenciasDeImpresion(): DependenciasDeImpresion {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    consultas: new ConsultasDePlanillasDrizzle(),
    grupos: new RepositorioGruposDePagoDrizzle(),
    impresion: new ConsultasParaImprimirDrizzle(new ConsultasDeRecibosDrizzle()),
    politicas: new PoliticasDeImpresionEnConfiguracion(),
    empresa: new IdentidadDeLaEmpresaEnMediador(),
    generador: new GeneradorPdfkitDeRecibos(),
    excel: crearLibroDeExcel(),
    computos: new ConsultasDeRecibosDrizzle(),
    emisiones: new EmisionesDeConstanciaDrizzle(),
    auditoria: compartidas.auditoria,
  };
}

function constanciasDeVacaciones(dependencias: DependenciasDeImpresion): GenerarConstanciasDeVacaciones {
  const constancias = new ConsultasDeConstanciasDeVacacionesDrizzle();
  return new GenerarConstanciasDeVacaciones({
    ...dependencias,
    constancias,
    lector: lectorDeConstanciaDeVacaciones(constancias),
    generadorDeVacaciones: new GeneradorPdfkitDeConstanciaDeVacaciones(),
  });
}

/** Raíz de composición de los recibos en PDF y del reporte de la planilla. */
export function rutasDeLaImpresionDePlanillas(): FastifyPluginAsyncZod {
  const dependencias = dependenciasDeImpresion();
  return rutasDeImpresion(
    new ImpresionControlador({
      recibosEnPdf: new GenerarRecibosEnPdf(dependencias),
      constancias: new GenerarConstanciasDeLiquidacion(dependencias),
      vacaciones: constanciasDeVacaciones(dependencias),
      certificado: new GenerarCertificadoDeTrabajo({
        unidadDeTrabajo: dependencias.unidadDeTrabajo,
        certificados: new ConsultasDelCertificadoDrizzle(),
        empresa: dependencias.empresa,
        generador: new GeneradorPdfkitDeCertificado(),
        auditoria: dependencias.auditoria,
      }),
      reporte: new ConsultarReporteDePlanilla(dependencias),
      exportar: new ExportarReporteDePlanilla(dependencias),
    }),
  );
}
