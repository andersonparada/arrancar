import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import {
  ListarNovedadesDePrestacionParaExcel,
  type NovedadDePrestacionParaExcel,
} from '../aplicacion/casos-uso/novedades/listar-novedades-de-prestacion-para-excel.js';
import {
  RegistrarNovedadDePrestacion,
  type SolicitudDeNovedadDePrestacion,
} from '../aplicacion/casos-uso/novedades/registrar-novedad-de-prestacion.js';
import { RegistrarNovedades } from '../aplicacion/casos-uso/novedades/registrar-novedades.js';
import { columnasDeNovedadesDePrestacion, NOTAS_DE_NOVEDADES_EXCEL } from '../http/novedades-excel.columnas.js';
import { esquemaNovedadDePrestacionEnExcel } from '../http/novedades-excel.esquemas-http.js';
import { rutasDeNovedadesEnExcel } from '../http/novedades-excel.rutas.js';
import { ConsultasDeConceptosDePrestacionDrizzle } from '../infraestructura/persistencia/consultas-de-conceptos-de-prestacion.drizzle.js';
import { ConsultasDeTrabajadoresParaExcel } from '../infraestructura/persistencia/consultas-de-trabajadores-para-excel.drizzle.js';
import type { RepositorioDePlanillasDrizzle } from '../infraestructura/persistencia/repositorio-de-planillas.drizzle.js';
import { dependenciasDeNovedades } from './novedades.js';

/** Las rutas del Excel piden ver montos, así que aquí se escribe que se ven. */
const VISTA_CON_MONTOS = { verMontos: true };

/**
 * Exportar e importar en Excel los pagos de aguinaldo y de Bono 14: cada fila pasa por las mismas reglas que la captura
 * de la pantalla, y si no trae el período, se propone el que corresponde a su fecha.
 */
export function rutasDeNovedadesEnExcelComponidas(planillas: RepositorioDePlanillasDrizzle): FastifyPluginAsyncZod {
  const dependencias = dependenciasDeNovedades(planillas);
  const personas = new ConsultasDeTrabajadoresParaExcel();
  const conceptosDePrestacion = new ConsultasDeConceptosDePrestacionDrizzle();
  const listar = new ListarNovedadesDePrestacionParaExcel({ ...dependencias, personas, conceptosDePrestacion });
  const crear = new RegistrarNovedadDePrestacion({ ...dependencias, registrar: new RegistrarNovedades(dependencias) });
  const intercambio = crearIntercambio<NovedadDePrestacionParaExcel, SolicitudDeNovedadDePrestacion>({
    nombre: 'Novedades de aguinaldo y Bono 14',
    columnas: columnasDeNovedadesDePrestacion(
      opcionesDe(personas, 'nombre', 'codigo'),
      opcionesDe(conceptosDePrestacion, 'nombre', 'codigo'),
    ),
    notasDeInstrucciones: NOTAS_DE_NOVEDADES_EXCEL,
    validar: validadorDeZod(esquemaNovedadDePrestacionEnExcel),
    listar: (operador) => listar.ejecutar(operador),
    crear: (operador, solicitud) => crear.ejecutar(operador, { solicitud, vista: VISTA_CON_MONTOS }),
  });
  return rutasDeNovedadesEnExcel(intercambio);
}
