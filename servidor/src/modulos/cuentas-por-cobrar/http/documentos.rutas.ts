import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DocumentosControlador } from './documentos.controlador.js';
import {
  esquemaCambioDeVencimiento,
  esquemaContrasenaDelCliente,
  esquemaFiltroDeDocumentos,
  esquemaParamsDeDocumento,
} from './documentos.esquemas-http.js';

const tags = ['Ventas y cobros'];

/** Lista y ficha de los documentos por cobrar, y la corrección de su vencimiento y de la contraseña del cliente. */
export function rutasDeDocumentos(controlador: DocumentosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(lecturas(controlador));
    await app.register(correcciones(controlador));
  };
}

function lecturas(controlador: DocumentosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.documentos.ver' });
    app.get('/cuentas-por-cobrar/documentos', {
      schema: { tags, querystring: esquemaFiltroDeDocumentos },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get('/cuentas-por-cobrar/documentos/:documentoId', {
      schema: { tags, params: esquemaParamsDeDocumento },
      preHandler: ver,
      handler: controlador.obtener,
    });
  };
}

function correcciones(controlador: DocumentosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const editar = proteger({ permiso: 'cuentas-por-cobrar.documentos.editar' });
    app.put('/cuentas-por-cobrar/documentos/:documentoId/vencimiento', {
      schema: { tags, params: esquemaParamsDeDocumento, body: esquemaCambioDeVencimiento },
      preHandler: editar,
      handler: controlador.cambiarVencimiento,
    });
    app.put('/cuentas-por-cobrar/documentos/contrasena-del-cliente', {
      schema: { tags, body: esquemaContrasenaDelCliente },
      preHandler: editar,
      handler: controlador.registrarContrasena,
    });
  };
}
