import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { BandejaControlador } from './bandeja.controlador.js';
import {
  esquemaAnulacionConfirmada,
  esquemaConsultaDeBandeja,
  esquemaMesDeclarado,
  esquemaParamsSolicitud,
  esquemaReenvio,
  esquemaXmlSubido,
} from './bandeja.esquemas-http.js';

const tags = ['Facturación electrónica'];
const RUTA = '/facturacion-fel/solicitudes';
const UNA = `${RUTA}/:solicitudId`;
const params = esquemaParamsSolicitud;
const con = (accion: string) => proteger({ permiso: `facturacion-fel.solicitudes.${accion}` });

/** Lo que solo hace quien resuelve lo que quedó «en revisión», y ver lo que trajo para resolverlo. */
const rutasDeResolver =
  (bandeja: BandejaControlador): FastifyPluginAsyncZod =>
  async (app) => {
    app.post(`${UNA}/reenviar`, {
      schema: { tags, params, body: esquemaReenvio },
      preHandler: con('resolver'),
      handler: bandeja.reenviar,
    });
    app.post(`${UNA}/registrar-en-su-mes`, {
      schema: { tags, params, body: esquemaMesDeclarado },
      preHandler: con('resolver'),
      handler: bandeja.registrarEnSuMes,
    });
    app.post(`${UNA}/xml`, {
      bodyLimit: 2 * 1024 * 1024,
      schema: { tags, params, body: esquemaXmlSubido },
      preHandler: con('resolver'),
      handler: bandeja.subirXml,
    });
  };

/** «Sí se anuló» con su constancia, y volver a verla. */
const rutasDeLaConstancia =
  (bandeja: BandejaControlador): FastifyPluginAsyncZod =>
  async (app) => {
    app.get(`${UNA}/constancia`, {
      schema: { tags, params },
      preHandler: con('resolver'),
      handler: bandeja.constancia,
    });
    app.post(`${UNA}/confirmar-anulacion`, {
      bodyLimit: 8 * 1024 * 1024,
      schema: { tags, params, body: esquemaAnulacionConfirmada },
      preHandler: con('resolver'),
      handler: bandeja.confirmarAnulacion,
    });
  };

export function rutasDeLaBandeja(bandeja: BandejaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags, querystring: esquemaConsultaDeBandeja },
      preHandler: con('ver'),
      handler: bandeja.listar,
    });
    app.get('/facturacion-fel/aviso', { schema: { tags }, preHandler: con('ver'), handler: bandeja.aviso });
    app.get(UNA, { schema: { tags, params }, preHandler: con('ver'), handler: bandeja.obtener });
    app.post(`${UNA}/reintentar`, {
      schema: { tags, params },
      preHandler: con('reintentar'),
      handler: bandeja.reintentar,
    });
    await app.register(rutasDeResolver(bandeja));
    await app.register(rutasDeLaConstancia(bandeja));
  };
}
