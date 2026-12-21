import type { FastifyReply } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { IntercambioDeRecurso } from '../../core/intercambio/aplicacion/intercambio-de-recurso.js';
import { leerArchivoDeExcel } from '../../core/intercambio/http/leer-archivo-de-excel.js';
import { limitarImportaciones } from '../../core/intercambio/http/limite-de-importaciones.js';
import { rutasDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { PERMISO_VER_MONTOS } from './puestos.controlador.js';

const PERMISO_DE_IMPORTAR = 'planilla.novedades.importar';
const ARCHIVO = 'novedades-de-aguinaldo-y-bono-14';
/** Importar y la plantilla son de una planilla: los pagos quedan en ella. */
export const RUTA_DE_NOVEDADES_EN_EXCEL = '/planilla/planillas/:planillaId/novedades-excel';
const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const esquemaDeLaPlanilla = z.object({ planillaId: z.uuid() });
const esquemaDeImportacion = z.object({ ensayo: z.enum(['true', 'false']).default('true') });

/** Lo que las rutas necesitan del Excel: exportar todo, y plantilla e importación por planilla. */
export interface IntercambioDeNovedades {
  exportar: Pick<IntercambioDeRecurso<unknown, unknown, unknown>, 'exportar' | 'plantilla' | 'importar'>;
  porPlanilla(planillaId: string): Pick<IntercambioDeRecurso<unknown, unknown, unknown>, 'plantilla' | 'importar'>;
  /** Rechaza el archivo entero si la planilla no admite novedades. */
  exigirPlanilla(operador: Operador, planillaId: string): Promise<void>;
}

async function exigirVerMontos(solicitud: Parameters<typeof contextoDe>[0]): Promise<void> {
  if (!contextoDe(solicitud).permisos.has(PERMISO_VER_MONTOS)) {
    throw new AccesoDenegado('Para llevar los pagos de aguinaldo y Bono 14 a Excel o traerlos necesita ver montos.');
  }
}

const enviarExcel = (respuesta: FastifyReply, nombre: string, contenido: Buffer) =>
  respuesta
    .header('Content-Type', TIPO_EXCEL)
    .header('Content-Disposition', `attachment; filename="${nombre}.xlsx"`)
    .send(contenido);

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Bajar la plantilla de una planilla. */
function rutaDeLaPlantilla(app: Aplicacion, intercambio: IntercambioDeNovedades) {
  app.get(
    `${RUTA_DE_NOVEDADES_EN_EXCEL}/plantilla`,
    { schema: { params: esquemaDeLaPlanilla }, preHandler: proteger({ permiso: PERMISO_DE_IMPORTAR }) },
    async (solicitud, respuesta) =>
      enviarExcel(
        respuesta,
        `plantilla-${ARCHIVO}`,
        await intercambio.porPlanilla(solicitud.params.planillaId).plantilla(),
      ),
  );
}

/** Importar a una planilla: si no admite novedades se rechaza el archivo entero; si sí, cada fila va por las reglas de la captura. */
function rutaDeImportar(app: Aplicacion, intercambio: IntercambioDeNovedades) {
  app.post(
    `${RUTA_DE_NOVEDADES_EN_EXCEL}/importar`,
    {
      schema: { params: esquemaDeLaPlanilla, querystring: esquemaDeImportacion },
      preHandler: [proteger({ permiso: PERMISO_DE_IMPORTAR }), limitarImportaciones(app)],
    },
    async (solicitud) => {
      const { planillaId } = solicitud.params;
      const operador = operadorDe(solicitud);
      await intercambio.exigirPlanilla(operador, planillaId);
      return intercambio.porPlanilla(planillaId).importar(operador, {
        contenido: await leerArchivoDeExcel(solicitud),
        ensayo: solicitud.query.ensayo === 'true',
      });
    },
  );
}

/**
 * Exportar todos los pagos de aguinaldo y de Bono 14, y bajar la plantilla e importar los de una planilla: cada ruta pide
 * su permiso y, además, ver montos (la guardia va al final de la cadena, así que sin sesión o sin el permiso del recurso
 * sigue siendo 401 o 403).
 */
export function rutasDeNovedadesEnExcel(intercambio: IntercambioDeNovedades): FastifyPluginAsyncZod {
  return async (app) => {
    app.addHook('onRoute', (ruta) => {
      ruta.preHandler = [...[ruta.preHandler ?? []].flat(), exigirVerMontos];
    });
    rutasDeIntercambio(app, {
      ruta: '/planilla/novedades',
      archivo: ARCHIVO,
      permisos: { exportar: 'planilla.novedades.exportar' },
      intercambio: intercambio.exportar,
    });
    rutaDeLaPlantilla(app, intercambio);
    rutaDeImportar(app, intercambio);
  };
}
