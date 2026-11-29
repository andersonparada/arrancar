import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { LibroControlador } from './libro.controlador.js';
import {
  esquemaConsultaDeEmisiones,
  esquemaCorreccionDelFolio,
  esquemaEmisionDelLibro,
  esquemaParamsDeEmision,
  esquemaParamsDelPeriodo,
} from './libro.esquemas-http.js';
import { limitarPdfs } from './limite-de-pdfs.js';

const tags = ['Libro de ventas'];
const RUTA = '/libro-de-ventas/libro';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const delPeriodo = { tags, params: esquemaParamsDelPeriodo };

function rutasDeConsulta(app: Aplicacion, controlador: LibroControlador): void {
  const ver = proteger({ permiso: 'libro-de-ventas.libro.ver' });
  const exportar = proteger({ permiso: 'libro-de-ventas.libro.exportar' });
  app.get(`${RUTA}/:periodo`, { schema: delPeriodo, preHandler: ver, handler: controlador.consultar });
  app.get(`${RUTA}/:periodo/exportar`, { schema: delPeriodo, preHandler: exportar, handler: controlador.exportar });
  app.get(`${RUTA}/:periodo/pdf`, {
    schema: delPeriodo,
    preHandler: [ver, limitarPdfs(app, { clave: 'borrador', maximo: 10 })],
    handler: controlador.borrador,
  });
}

function rutasDeEmisiones(app: Aplicacion, controlador: LibroControlador): void {
  const ver = proteger({ permiso: 'libro-de-ventas.libro.ver' });
  const emitir = proteger({ permiso: 'libro-de-ventas.libro.emitir' });
  app.post(`${RUTA}/:periodo/emitir`, {
    schema: { ...delPeriodo, body: esquemaEmisionDelLibro },
    preHandler: [emitir, limitarPdfs(app, { clave: 'emision', maximo: 5 })],
    handler: controlador.emitir,
  });
  app.get(`${RUTA}/emisiones`, {
    schema: { tags, querystring: esquemaConsultaDeEmisiones },
    preHandler: ver,
    handler: controlador.emisiones,
  });
  app.get(`${RUTA}/emisiones/:emisionId/pdf`, {
    schema: { tags, params: esquemaParamsDeEmision },
    preHandler: ver,
    handler: controlador.copia,
  });
  app.put(`${RUTA}/foliacion`, {
    schema: { tags, body: esquemaCorreccionDelFolio },
    preHandler: emitir,
    handler: controlador.corregirFolio,
  });
}

/** El libro exige `libro.ver`; el Excel, `libro.exportar`; emitir con folios y corregirlos, `libro.emitir`. */
export const rutasDelLibro =
  (controlador: LibroControlador): FastifyPluginAsyncZod =>
  async (app) => {
    rutasDeConsulta(app, controlador);
    rutasDeEmisiones(app, controlador);
  };
