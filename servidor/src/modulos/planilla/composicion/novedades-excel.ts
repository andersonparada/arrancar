import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { ExigirPlanillaParaNovedades } from '../aplicacion/casos-uso/novedades/exigir-planilla-para-novedades.js';
import {
  ListarNovedadesDePrestacionParaExcel,
  type NovedadDePrestacionParaExcel,
} from '../aplicacion/casos-uso/novedades/listar-novedades-de-prestacion-para-excel.js';
import {
  RegistrarNovedadDePrestacion,
  type PagoDePrestacionRegistrado,
  type SolicitudDeNovedadDePrestacion,
} from '../aplicacion/casos-uso/novedades/registrar-novedad-de-prestacion.js';
import { RegistrarNovedades } from '../aplicacion/casos-uso/novedades/registrar-novedades.js';
import { AvisosDePagoDePrestacion } from '../aplicacion/avisos-de-pago-de-prestacion.js';
import { LoDebidoDeLaPrestacion } from '../aplicacion/lo-debido-de-la-prestacion.js';
import {
  COLUMNAS_DE_NOVEDADES_SOLO_AL_EXPORTAR,
  columnasDeNovedadesDePrestacion,
  NOTAS_DE_NOVEDADES_EXCEL,
} from '../http/novedades-excel.columnas.js';
import { esquemaNovedadDePrestacionEnExcel } from '../http/novedades-excel.esquemas-http.js';
import { rutasDeNovedadesEnExcel } from '../http/novedades-excel.rutas.js';
import { ConsultasDeConceptosDePrestacionDrizzle } from '../infraestructura/persistencia/consultas-de-conceptos-de-prestacion.drizzle.js';
import { ConsultasDePagosDePrestacionDrizzle } from '../infraestructura/persistencia/consultas-de-pagos-de-prestacion.drizzle.js';
import { ConsultasDeTrabajadoresParaExcel } from '../infraestructura/persistencia/consultas-de-trabajadores-para-excel.drizzle.js';
import { LectorDeHistorialDeFiniquitoDrizzle } from '../infraestructura/persistencia/lector-de-historial-de-finiquito.drizzle.js';
import { LectorDeRelacionDeLaPersonaDrizzle } from '../infraestructura/persistencia/lector-de-relacion-de-la-persona.drizzle.js';
import { PoliticaDePrestacionesEnConfiguracion } from '../infraestructura/politica-de-prestaciones-en-configuracion.js';
import { PoliticasDeFiniquitoEnConfiguracion } from '../infraestructura/politicas-de-finiquito-en-configuracion.js';
import type { RepositorioDePlanillasDrizzle } from '../infraestructura/persistencia/repositorio-de-planillas.drizzle.js';
import { lectorDeCifras } from './cifras.js';
import { dependenciasDeNovedades } from './novedades.js';

/** Las rutas del Excel piden ver montos, así que aquí se escribe que se ven. */
const VISTA_CON_MONTOS = { verMontos: true };

/** Lo que hace falta para decir si un pago pasa de lo que corresponde. */
function loDebidoDeLaPrestacion() {
  return new LoDebidoDeLaPrestacion({
    relaciones: new LectorDeRelacionDeLaPersonaDrizzle(),
    historial: new LectorDeHistorialDeFiniquitoDrizzle(),
    politicas: new PoliticasDeFiniquitoEnConfiguracion(),
    cifras: lectorDeCifras,
    prestaciones: new PoliticaDePrestacionesEnConfiguracion(),
  });
}

/** Las dependencias de los casos de uso del Excel de novedades. */
function casosDeUso(planillas: RepositorioDePlanillasDrizzle) {
  const dependencias = dependenciasDeNovedades(planillas);
  const personas = new ConsultasDeTrabajadoresParaExcel();
  const conceptosDePrestacion = new ConsultasDeConceptosDePrestacionDrizzle();
  const pagos = new ConsultasDePagosDePrestacionDrizzle();
  return {
    personas,
    conceptosDePrestacion,
    listar: new ListarNovedadesDePrestacionParaExcel({ ...dependencias, personas, conceptosDePrestacion, pagos }),
    crear: new RegistrarNovedadDePrestacion({
      consultas: dependencias.consultas,
      pagos,
      avisos: new AvisosDePagoDePrestacion({ pagos, loDebido: loDebidoDeLaPrestacion() }),
      registrar: new RegistrarNovedades(dependencias),
    }),
    exigir: new ExigirPlanillaParaNovedades(dependencias),
  };
}

/**
 * Exportar los pagos de aguinaldo y de Bono 14 e importar los de una planilla: cada fila pasa por las mismas reglas que la
 * captura de la pantalla (borrador, período y grupo de la planilla), propone el período si falta, rechaza lo repetido y
 * avisa del anticipo, el pago tardío, el período antiguo y el pago de más.
 */
export function rutasDeNovedadesEnExcelComponidas(planillas: RepositorioDePlanillasDrizzle): FastifyPluginAsyncZod {
  const { personas, conceptosDePrestacion, listar, crear, exigir } = casosDeUso(planillas);
  const intercambioDe = (planillaId = '') =>
    crearIntercambio<NovedadDePrestacionParaExcel, SolicitudDeNovedadDePrestacion>({
      nombre: 'Novedades de aguinaldo y Bono 14',
      columnas: columnasDeNovedadesDePrestacion(
        opcionesDe(personas, 'nombre', 'codigo'),
        opcionesDe(conceptosDePrestacion, 'nombre', 'codigo'),
      ),
      columnasSoloAlExportar: COLUMNAS_DE_NOVEDADES_SOLO_AL_EXPORTAR,
      notasDeInstrucciones: NOTAS_DE_NOVEDADES_EXCEL,
      validar: validadorDeZod(esquemaNovedadDePrestacionEnExcel),
      listar: (operador) => listar.ejecutar(operador),
      crear: (operador, solicitud) => crear.ejecutar(operador, { solicitud, vista: VISTA_CON_MONTOS, planillaId }),
      avisarDeFila: (_solicitud, creado) => (creado as PagoDePrestacionRegistrado).avisos,
    });
  return rutasDeNovedadesEnExcel({
    exportar: intercambioDe(),
    porPlanilla: intercambioDe,
    exigirPlanilla: (operador, planillaId) => exigir.ejecutar(operador, planillaId),
  });
}
