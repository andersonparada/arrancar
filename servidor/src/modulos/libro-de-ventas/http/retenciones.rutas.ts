import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { RetencionesControlador } from './retenciones.controlador.js';
import {
  esquemaAjusteDeRetencion,
  esquemaAnulacionDeConstancia,
  esquemaBajaDeRetencion,
  esquemaCambioDePeriodo,
  esquemaConstancia,
  esquemaFiltroDeConstancias,
  esquemaFiltroDeRetenciones,
  esquemaParamsDeConstancia,
  esquemaParamsDeRetencion,
  esquemaRetencionInformada,
} from './retenciones.esquemas-http.js';

const tags = ['Libro de ventas'];
const RETENCIONES = '/libro-de-ventas/retenciones';
const CONSTANCIAS = '/libro-de-ventas/constancias';
type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Ver: `retenciones.ver`. Informar: `retenciones.crear`. */
function rutasDeLecturaYAltaDeRetenciones(app: Aplicacion, controlador: RetencionesControlador): void {
  app.get(RETENCIONES, {
    schema: { tags, querystring: esquemaFiltroDeRetenciones },
    preHandler: proteger({ permiso: 'libro-de-ventas.retenciones.ver' }),
    handler: controlador.listar,
  });
  app.post(RETENCIONES, {
    schema: { tags, body: esquemaRetencionInformada },
    preHandler: proteger({ permiso: 'libro-de-ventas.retenciones.crear' }),
    handler: controlador.informar,
  });
}

/** Ajustar y cambiar el período: `retenciones.ajustar`. Anular: `retenciones.anular`. */
function rutasDeCambiosDeRetenciones(app: Aplicacion, controlador: RetencionesControlador): void {
  const params = esquemaParamsDeRetencion;
  const ajustar = proteger({ permiso: 'libro-de-ventas.retenciones.ajustar' });
  app.post(`${RETENCIONES}/:retencionId/ajustar`, {
    schema: { tags, params, body: esquemaAjusteDeRetencion },
    preHandler: ajustar,
    handler: controlador.ajustar,
  });
  app.post(`${RETENCIONES}/:retencionId/periodo`, {
    schema: { tags, params, body: esquemaCambioDePeriodo },
    preHandler: ajustar,
    handler: controlador.cambiarPeriodo,
  });
  app.post(`${RETENCIONES}/:retencionId/anular`, {
    schema: { tags, params, body: esquemaBajaDeRetencion },
    preHandler: proteger({ permiso: 'libro-de-ventas.retenciones.anular' }),
    handler: controlador.anular,
  });
}

/** Ver las constancias y abrir su archivo: `retenciones.ver`. */
function rutasDeLecturaDeConstancias(app: Aplicacion, controlador: RetencionesControlador): void {
  const params = esquemaParamsDeConstancia;
  const ver = proteger({ permiso: 'libro-de-ventas.retenciones.ver' });
  app.get(CONSTANCIAS, {
    schema: { tags, querystring: esquemaFiltroDeConstancias },
    preHandler: ver,
    handler: controlador.listarConstancias,
  });
  app.get(`${CONSTANCIAS}/:constanciaId`, {
    schema: { tags, params },
    preHandler: ver,
    handler: controlador.obtenerConstancia,
  });
  app.get(`${CONSTANCIAS}/:constanciaId/archivo`, {
    schema: { tags, params },
    preHandler: ver,
    handler: controlador.abrirArchivo,
  });
}

/** Registrar, anular y subir el archivo de una constancia: `retenciones.constancias`. */
function rutasDeCambiosDeConstancias(app: Aplicacion, controlador: RetencionesControlador): void {
  const params = esquemaParamsDeConstancia;
  const gestionar = proteger({ permiso: 'libro-de-ventas.retenciones.constancias' });
  app.post(CONSTANCIAS, {
    schema: { tags, body: esquemaConstancia },
    preHandler: gestionar,
    handler: controlador.registrarConstancia,
  });
  app.post(`${CONSTANCIAS}/:constanciaId/anular`, {
    schema: { tags, params, body: esquemaAnulacionDeConstancia },
    preHandler: gestionar,
    handler: controlador.anularConstancia,
  });
  app.post(`${CONSTANCIAS}/:constanciaId/archivo`, {
    schema: { tags, params, consumes: ['multipart/form-data'] },
    preHandler: [gestionar, limitarSubidas(app)],
    handler: controlador.subirArchivo,
  });
}

/** Retenciones recibidas y sus constancias (§7.5 del diseño). */
export function rutasDeLasRetenciones(controlador: RetencionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLecturaYAltaDeRetenciones(app, controlador);
    rutasDeCambiosDeRetenciones(app, controlador);
    rutasDeLecturaDeConstancias(app, controlador);
    rutasDeCambiosDeConstancias(app, controlador);
  };
}
