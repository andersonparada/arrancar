import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ConexionesControlador } from './conexiones.controlador.js';
import {
  esquemaConexion,
  esquemaCredenciales,
  esquemaEdicionDeConexion,
  esquemaFacturaDePrueba,
  esquemaParamsConexion,
  esquemaReanudacion,
  esquemaReemplazo,
} from './conexiones.esquemas-http.js';
import { limitarPruebas } from './limite-de-pruebas.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Facturación electrónica'];
const RUTA = '/facturacion-fel/conexiones';
const UNA = `${RUTA}/:conexionId`;
const params = esquemaParamsConexion;
const con = (accion: string) => proteger({ permiso: `facturacion-fel.conexiones.${accion}` });

function rutasDeDatos(app: Aplicacion, conexiones: ConexionesControlador): void {
  app.get('/facturacion-fel/certificadores', {
    schema: { tags },
    preHandler: con('ver'),
    handler: conexiones.certificadores,
  });
  app.get(RUTA, { schema: { tags }, preHandler: con('ver'), handler: conexiones.listar });
  app.post(RUTA, { schema: { tags, body: esquemaConexion }, preHandler: con('crear'), handler: conexiones.crear });
  app.put(UNA, {
    schema: { tags, params, body: esquemaEdicionDeConexion },
    preHandler: con('editar'),
    handler: conexiones.editar,
  });
  app.put(`${UNA}/credenciales`, {
    schema: { tags, params, body: esquemaCredenciales },
    preHandler: con('cambiar-credenciales'),
    handler: conexiones.credenciales,
  });
}

function rutasDeEstado(app: Aplicacion, conexiones: ConexionesControlador): void {
  const schema = { tags, params };
  const probar = [con('probar'), ...limitarPruebas(app)];
  app.post(`${UNA}/probar`, { schema, preHandler: probar, handler: conexiones.probar });
  app.post(`${UNA}/factura-de-prueba`, {
    schema: { ...schema, body: esquemaFacturaDePrueba },
    preHandler: probar,
    handler: conexiones.facturaDePrueba,
  });
  app.post(`${UNA}/activar`, { schema, preHandler: con('activar'), handler: conexiones.activar });
  app.post(`${UNA}/retirar`, { schema, preHandler: con('activar'), handler: conexiones.retirar });
  app.post(`${UNA}/reanudar`, {
    schema: { ...schema, body: esquemaReanudacion },
    preHandler: con('activar'),
    handler: conexiones.reanudar,
  });
  app.post(`${UNA}/cerrar`, { schema, preHandler: con('activar'), handler: conexiones.cerrar });
}

/** Cambiar de certificador o volver al portal (FEL-C14). */
function rutasDeCambio(app: Aplicacion, conexiones: ConexionesControlador): void {
  const schema = { tags, params };
  app.get(`${UNA}/cambio`, { schema, preHandler: con('activar'), handler: conexiones.cambio });
  app.post(`${UNA}/reemplazar`, {
    schema: { ...schema, body: esquemaReemplazo },
    preHandler: con('activar'),
    handler: conexiones.reemplazar,
  });
  app.post(`${UNA}/volver-al-portal`, { schema, preHandler: con('activar'), handler: conexiones.volverAlPortal });
}

export function rutasDeConexiones(conexiones: ConexionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeDatos(app, conexiones);
    rutasDeEstado(app, conexiones);
    rutasDeCambio(app, conexiones);
  };
}
