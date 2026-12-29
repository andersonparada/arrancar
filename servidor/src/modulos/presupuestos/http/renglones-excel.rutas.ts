import type { FastifyReply } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../core/compartido/dominio/fecha-local.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { IntercambioDeRecurso } from '../../core/intercambio/aplicacion/intercambio-de-recurso.js';
import { leerArchivoDeExcel } from '../../core/intercambio/http/leer-archivo-de-excel.js';
import { limitarImportaciones } from '../../core/intercambio/http/limite-de-importaciones.js';
import { esquemaParamsPresupuesto } from './presupuestos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** El Excel de los renglones se arma por presupuesto: cada fila se guarda en el de la ruta. */
export type IntercambioDeRenglones = (
  presupuestoId: string,
) => Pick<IntercambioDeRecurso<unknown, unknown, unknown>, 'exportar' | 'plantilla' | 'importar'>;

const RUTA = '/presupuestos/presupuestos/:presupuestoId/renglones';
const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const conId = { tags: ['Presupuestos'], params: esquemaParamsPresupuesto };
const esquemaDeImportacion = z.object({ ensayo: z.enum(['true', 'false']).default('true') });

function enviarExcel(respuesta: FastifyReply, nombre: string, contenido: Buffer) {
  return respuesta
    .header('Content-Type', TIPO_EXCEL)
    .header('Content-Disposition', `attachment; filename="${nombre}.xlsx"`)
    .send(contenido);
}

function rutasDeDescarga(app: Aplicacion, intercambioDe: IntercambioDeRenglones) {
  const hoy = () => fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION);

  app.get(
    `${RUTA}/exportar`,
    { schema: conId, preHandler: proteger({ permiso: 'presupuestos.presupuestos.exportar' }) },
    async (solicitud, respuesta) =>
      enviarExcel(
        respuesta,
        `presupuesto-${hoy()}`,
        await intercambioDe(solicitud.params.presupuestoId).exportar(operadorDe(solicitud)),
      ),
  );
  app.get(
    `${RUTA}/plantilla`,
    { schema: conId, preHandler: proteger({ permiso: 'presupuestos.presupuestos.importar' }) },
    async (solicitud, respuesta) =>
      enviarExcel(respuesta, 'plantilla-presupuesto', await intercambioDe(solicitud.params.presupuestoId).plantilla()),
  );
}

export function rutasDeExcelDeRenglones(app: Aplicacion, intercambioDe: IntercambioDeRenglones) {
  rutasDeDescarga(app, intercambioDe);
  app.post(
    `${RUTA}/importar`,
    {
      schema: { ...conId, querystring: esquemaDeImportacion },
      preHandler: [proteger({ permiso: 'presupuestos.presupuestos.importar' }), limitarImportaciones(app)],
    },
    async (solicitud) =>
      intercambioDe(solicitud.params.presupuestoId).importar(operadorDe(solicitud), {
        contenido: await leerArchivoDeExcel(solicitud),
        ensayo: solicitud.query.ensayo === 'true',
      }),
  );
}
