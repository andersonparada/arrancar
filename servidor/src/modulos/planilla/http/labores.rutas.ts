import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { FormasDeLaborControlador } from './formas-de-labor.controlador.js';
import type { LaboresControlador } from './labores.controlador.js';
import * as esquemas from './labores.esquemas-http.js';
import type { PreciosDeLaborControlador } from './precios-de-labor.controlador.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Planilla'];
const RUTA = '/planilla/labores';
const PRECIOS = '/planilla/precios-de-labor';

const conLabor = { tags, params: esquemas.esquemaParamsLabor };
const conForma = { tags, params: esquemas.esquemaParamsForma };

const puede = (permiso: string) => proteger({ permiso: `planilla.${permiso}` });

function rutasDeLasLabores(app: Aplicacion, controlador: LaboresControlador) {
  const ver = puede('labores.ver');
  const editar = puede('labores.editar');
  const body = esquemas.esquemaLabor;
  const unaLabor = `${RUTA}/:laborId`;

  app.get(RUTA, { schema: { tags }, preHandler: ver, handler: controlador.listar });
  app.get(`${RUTA}/en-cultivos`, { schema: { tags }, preHandler: ver, handler: controlador.enlaces });
  app.get(unaLabor, { schema: conLabor, preHandler: ver, handler: controlador.obtener });
  app.post(RUTA, { schema: { tags, body }, preHandler: puede('labores.crear'), handler: controlador.crear });
  app.post(`${RUTA}/traer-de-cultivos`, {
    schema: { tags },
    preHandler: puede('labores.crear'),
    handler: controlador.traerDeCultivos,
  });
  app.put(unaLabor, { schema: { ...conLabor, body }, preHandler: editar, handler: controlador.editar });
  app.post(`${unaLabor}/inactivar`, { schema: conLabor, preHandler: editar, handler: controlador.inactivar });
  app.post(`${unaLabor}/reactivar`, { schema: conLabor, preHandler: editar, handler: controlador.reactivar });
  app.delete(unaLabor, { schema: conLabor, preHandler: puede('labores.eliminar'), handler: controlador.eliminar });
}

function rutasDeLasFormas(app: Aplicacion, controlador: FormasDeLaborControlador) {
  const editar = puede('labores.editar');
  const body = esquemas.esquemaForma;
  const formas = `${RUTA}/:laborId/formas`;
  const unaForma = `${formas}/:formaId`;

  app.post(formas, {
    schema: { ...conLabor, body },
    preHandler: puede('labores.crear'),
    handler: controlador.crear,
  });
  app.put(unaForma, { schema: { ...conForma, body }, preHandler: editar, handler: controlador.editar });
  app.post(`${unaForma}/inactivar`, { schema: conForma, preHandler: editar, handler: controlador.inactivar });
  app.post(`${unaForma}/reactivar`, { schema: conForma, preHandler: editar, handler: controlador.reactivar });
  app.delete(unaForma, { schema: conForma, preHandler: puede('labores.eliminar'), handler: controlador.eliminar });
}

function rutasDeLosPrecios(app: Aplicacion, controlador: PreciosDeLaborControlador) {
  const ver = puede('precios-de-labor.ver');

  app.get(PRECIOS, {
    schema: { tags, querystring: esquemas.esquemaConsultaDePrecios },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${PRECIOS}/que-no-alcanzan`, { schema: { tags }, preHandler: ver, handler: controlador.queNoAlcanzan });
  app.post(PRECIOS, {
    schema: { tags, body: esquemas.esquemaPrecio },
    preHandler: puede('precios-de-labor.crear'),
    handler: controlador.agregar,
  });
  app.post(`${PRECIOS}/:precioId/anular`, {
    schema: { tags, params: esquemas.esquemaParamsPrecio, body: esquemas.esquemaAnulacionDePrecio },
    preHandler: puede('precios-de-labor.anular'),
    handler: controlador.anular,
  });
}

export interface ControladoresDeLabores {
  labores: LaboresControlador;
  formas: FormasDeLaborControlador;
  precios: PreciosDeLaborControlador;
}

export function rutasLabores({ labores, formas, precios }: ControladoresDeLabores): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLasLabores(app, labores);
    rutasDeLasFormas(app, formas);
    rutasDeLosPrecios(app, precios);
  };
}
