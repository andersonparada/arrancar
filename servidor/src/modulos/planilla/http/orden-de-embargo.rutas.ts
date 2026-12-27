import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import {
  esquemaClase,
  esquemaConsultaDeLaClase,
  esquemaConsultaDeContinuables,
  esquemaLoQuePide,
  esquemaEntrega,
  esquemaOficio,
  esquemaParamsDeOrden,
  esquemaRecepcion,
} from './embargos.esquemas-http.js';
import type { OrdenDeEmbargoControlador } from './orden-de-embargo.controlador.js';

const tags = ['Planilla'];
const RUTA = '/planilla/descuentos/:descuentoId';
const con = <Cuerpo>(body: Cuerpo) => ({ schema: { tags, params: esquemaParamsDeOrden, body } });

/** Lo que se cambia de una orden ya registrada; lo que no hace una sola persona queda por autorizar. */
export function rutasDeLaOrdenDeEmbargo(controlador: OrdenDeEmbargoControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/planilla/descuentos/continuables', {
      schema: { tags, querystring: esquemaConsultaDeContinuables },
      preHandler: proteger({ permiso: 'planilla.descuentos.crear' }),
      handler: controlador.continuables,
    });
    const editar = proteger({ permiso: 'planilla.descuentos.editar' });
    app.put(`${RUTA}/oficio`, { ...con(esquemaOficio), preHandler: editar, handler: controlador.completarDatos });
    app.put(`${RUTA}/entrega`, { ...con(esquemaEntrega), preHandler: editar, handler: controlador.cambiarEntrega });
    app.put(`${RUTA}/recepcion`, {
      ...con(esquemaRecepcion),
      preHandler: editar,
      handler: controlador.corregirRecepcion,
    });
    await app.register(rutasDeCorreccion(controlador));
  };
}

/** Lo que de una orden ya aplicada se escribió mal; siempre lo autoriza otra persona. */
function rutasDeCorreccion(controlador: OrdenDeEmbargoControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const preHandler = proteger({ permiso: 'planilla.descuentos.editar' });
    app.put(`${RUTA}/lo-que-pide`, { ...con(esquemaLoQuePide), preHandler, handler: controlador.corregirLoQuePide });
    app.put(`${RUTA}/clase`, { ...con(esquemaClase), preHandler, handler: controlador.corregirClase });
    app.get(`${RUTA}/clase`, {
      schema: { tags, params: esquemaParamsDeOrden, querystring: esquemaConsultaDeLaClase },
      preHandler: proteger({ permiso: 'planilla.descuentos.ver' }),
      handler: controlador.verLaClase,
    });
  };
}
