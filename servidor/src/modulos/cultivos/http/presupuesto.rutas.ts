import type { FastifyReply } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../core/compartido/dominio/fecha-local.js';
import { proteger, type MarcaDeSoporte } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { IntercambioDeRecurso } from '../../core/intercambio/aplicacion/intercambio-de-recurso.js';
import { leerArchivoDeExcel } from '../../core/intercambio/http/leer-archivo-de-excel.js';
import { limitarImportaciones } from '../../core/intercambio/http/limite-de-importaciones.js';
import { esquemaParamsCiclo } from './ciclos.esquemas-http.js';
import type { PresupuestoControlador } from './presupuesto.controlador.js';
import {
  esquemaCopiaDePresupuesto,
  esquemaParamsDeRenglon,
  esquemaRenglonDePresupuesto,
} from './presupuesto.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** El Excel del presupuesto de un ciclo: se arma por ciclo porque cada fila se guarda en el ciclo de la ruta. */
export type IntercambioDePresupuesto = (
  cicloId: string,
) => Pick<IntercambioDeRecurso<unknown, unknown, unknown>, 'exportar' | 'plantilla' | 'importar'>;

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/ciclos/:cicloId/presupuesto';
const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const esquemaDeImportacion = z.object({ ensayo: z.enum(['true', 'false']).default('true') });

const conCiclo = { tags: etiquetas, params: esquemaParamsCiclo };

/** El presupuesto es dinero: cada ruta exige el permiso del ciclo y además `costos.ver` (§10.1). */
const permisos = (permiso: string, soporte?: MarcaDeSoporte) => [
  proteger({ permiso, soporte }),
  proteger({ permiso: 'cultivos.costos.ver', soporte }),
];

export function enviarExcel(respuesta: FastifyReply, nombre: string, contenido: Buffer) {
  return respuesta
    .header('Content-Type', TIPO_EXCEL)
    .header('Content-Disposition', `attachment; filename="${nombre}.xlsx"`)
    .send(contenido);
}

/** Exportar, plantilla e importar el presupuesto de un ciclo, con el mismo motor de Excel de los demás recursos. */
function rutasDeDescarga(app: Aplicacion, intercambioDe: IntercambioDePresupuesto) {
  const hoy = () => fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION);

  app.get(
    `${RUTA}/exportar`,
    { schema: conCiclo, preHandler: permisos('cultivos.ciclos.exportar') },
    async (solicitud, respuesta) =>
      enviarExcel(
        respuesta,
        `presupuesto-${hoy()}`,
        await intercambioDe(solicitud.params.cicloId).exportar(operadorDe(solicitud)),
      ),
  );
  app.get(
    `${RUTA}/plantilla`,
    { schema: conCiclo, preHandler: permisos('cultivos.ciclos.importar') },
    async (solicitud, respuesta) =>
      enviarExcel(respuesta, 'plantilla-presupuesto', await intercambioDe(solicitud.params.cicloId).plantilla()),
  );
}

function rutaDeImportar(app: Aplicacion, intercambioDe: IntercambioDePresupuesto) {
  app.post(
    `${RUTA}/importar`,
    {
      schema: { ...conCiclo, querystring: esquemaDeImportacion },
      preHandler: [...permisos('cultivos.ciclos.importar', 'nunca'), limitarImportaciones(app)],
    },
    async (solicitud) =>
      intercambioDe(solicitud.params.cicloId).importar(operadorDe(solicitud), {
        contenido: await leerArchivoDeExcel(solicitud),
        ensayo: solicitud.query.ensayo === 'true',
      }),
  );
}

export function rutasPresupuesto(
  controlador: PresupuestoControlador,
  intercambioDe: IntercambioDePresupuesto,
): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, { schema: conCiclo, preHandler: permisos('cultivos.ciclos.ver'), handler: controlador.listar });
    rutasDeEscritura(app, controlador);
    rutasDeDescarga(app, intercambioDe);
    rutaDeImportar(app, intercambioDe);
  };
}

/** Guardar, quitar y copiar renglones exigen poder editar el ciclo. */
function rutasDeEscritura(app: Aplicacion, controlador: PresupuestoControlador) {
  const editar = permisos('cultivos.ciclos.editar');
  app.post(RUTA, {
    schema: { ...conCiclo, body: esquemaRenglonDePresupuesto },
    preHandler: editar,
    handler: controlador.crear,
  });
  app.put(`${RUTA}/:renglonId`, {
    schema: { tags: etiquetas, params: esquemaParamsDeRenglon, body: esquemaRenglonDePresupuesto },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  quitarYCopiar(app, controlador);
}

function quitarYCopiar(app: Aplicacion, controlador: PresupuestoControlador) {
  const editar = permisos('cultivos.ciclos.editar');
  app.delete(`${RUTA}/:renglonId`, {
    schema: { tags: etiquetas, params: esquemaParamsDeRenglon },
    preHandler: editar,
    handler: controlador.eliminar,
  });
  app.post(`${RUTA}/copiar`, {
    schema: { ...conCiclo, body: esquemaCopiaDePresupuesto },
    preHandler: editar,
    handler: controlador.copiar,
  });
}
