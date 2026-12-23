import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CastigosControlador } from './castigos.controlador.js';
import {
  esquemaListarCastigos,
  esquemaMotivoDeAnulacion,
  esquemaParamsDeCastigo,
  esquemaPropuestaDeCastigo,
  esquemaRegistrarCastigo,
  esquemaRegistrarRecuperacion,
} from './castigos.esquemas-http.js';
import { limiteDePropuestasDeCastigo } from './limite-de-propuestas-de-castigo.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/castigos';
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.castigos.${accion}` });

/** Los castigos de cartera, sus recuperaciones y el archivo del respaldo. */
export function rutasDeCastigos(controlador: CastigosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(lecturas(controlador));
    await app.register(escrituras(controlador));
    app.post(`${RUTA}/:id/archivo`, {
      schema: { tags, params: esquemaParamsDeCastigo, consumes: ['multipart/form-data'] },
      preHandler: [permiso('crear'), limitarSubidas(app)],
      handler: controlador.adjuntar,
    });
  };
}

function lecturas(controlador: CastigosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags, querystring: esquemaListarCastigos },
      preHandler: permiso('ver'),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/propuesta`, {
      schema: { tags, querystring: esquemaPropuestaDeCastigo },
      preHandler: [permiso('crear'), limiteDePropuestasDeCastigo(app)],
      handler: controlador.proponer,
    });
    app.get(`${RUTA}/:id`, {
      schema: { tags, params: esquemaParamsDeCastigo },
      preHandler: permiso('ver'),
      handler: controlador.obtener,
    });
    app.get(`${RUTA}/:id/archivo`, {
      schema: { tags, params: esquemaParamsDeCastigo },
      preHandler: permiso('ver'),
      handler: controlador.abrirArchivo,
    });
  };
}

function escrituras(controlador: CastigosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(RUTA, {
      schema: { tags, body: esquemaRegistrarCastigo },
      preHandler: permiso('crear'),
      handler: controlador.registrar,
    });
    app.post(`${RUTA}/:id/anular`, {
      schema: { tags, params: esquemaParamsDeCastigo, body: esquemaMotivoDeAnulacion },
      preHandler: permiso('anular'),
      handler: controlador.anular,
    });
    app.post(`${RUTA}/:id/recuperaciones`, {
      schema: { tags, params: esquemaParamsDeCastigo, body: esquemaRegistrarRecuperacion },
      preHandler: permiso('recuperar'),
      handler: controlador.recuperar,
    });
    app.post('/cuentas-por-cobrar/recuperaciones/:id/anular', {
      schema: { tags, params: esquemaParamsDeCastigo, body: esquemaMotivoDeAnulacion },
      preHandler: permiso('anular'),
      handler: controlador.anularRecuperacion,
    });
  };
}
