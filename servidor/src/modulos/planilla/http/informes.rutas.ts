import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { InformesControlador } from './informes.controlador.js';
import {
  esquemaAcuse,
  esquemaAnulacionDeInforme,
  esquemaInforme,
  esquemaParamsDeInforme,
  esquemaParamsDeInformesDeOrden,
} from './informes.esquemas-http.js';

const tags = ['Planilla'];
const DE_LA_ORDEN = '/planilla/descuentos/:descuentoId/informes';
const INFORME = '/planilla/informes-al-juzgado/:informeId';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeCadaInforme(app: Aplicacion, controlador: InformesControlador) {
  const preHandler = proteger({ permiso: 'planilla.descuentos.editar' });
  const informe = { tags, params: esquemaParamsDeInforme };
  app.put(`${INFORME}/acuse`, { schema: { ...informe, body: esquemaAcuse }, preHandler, handler: controlador.acuse });
  app.post(`${INFORME}/anular`, {
    schema: { ...informe, body: esquemaAnulacionDeInforme },
    preHandler,
    handler: controlador.anular,
  });
}

/** Las constancias de lo informado al juzgado (§43.6). */
export function rutasDeInformes(controlador: InformesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const orden = { tags, params: esquemaParamsDeInformesDeOrden };
    app.get(DE_LA_ORDEN, {
      schema: orden,
      preHandler: proteger({ permiso: 'planilla.descuentos.ver' }),
      handler: controlador.listar,
    });
    app.post(DE_LA_ORDEN, {
      schema: { ...orden, body: esquemaInforme },
      preHandler: proteger({ permiso: 'planilla.descuentos.crear' }),
      handler: controlador.registrar,
    });
    rutasDeCadaInforme(app, controlador);
  };
}
