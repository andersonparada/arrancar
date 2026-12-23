import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaParamsAjuste, esquemaParamsLineaDeAjuste } from './ajustes.esquemas-http.js';
import type { SoporteYFacturaControlador } from './soporte-y-factura.controlador.js';
import {
  esquemaCorreccionDeLinea,
  esquemaCorregirSoporte,
  esquemaDebitoFiscal,
  esquemaDejarSinSoporte,
  esquemaFactura,
  esquemaSinFactura,
  esquemaSoportePorAprobar,
  esquemaSoportePosterior,
  esquemaSoportePosteriorEnCuerpo,
} from './soporte-y-factura.esquemas-http.js';

const tags = ['Inventarios'];
type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Lo que llega después de aprobar lo pone quien aprueba: cambia la contabilidad del faltante. */
function rutasDelSoportePosterior(app: Aplicacion, controlador: SoporteYFacturaControlador) {
  const ruta = '/inventarios/ajustes/:ajusteId/lineas/:lineaId/soporte-posterior';
  const aprobar = proteger({ permiso: 'inventarios.ajustes.aprobar' });
  app.post(ruta, {
    schema: {
      tags,
      params: esquemaParamsLineaDeAjuste,
      querystring: esquemaSoportePosterior,
      consumes: ['multipart/form-data'],
    },
    preHandler: [aprobar, limitarSubidas(app)],
    handler: controlador.completarConArchivo,
  });
  app.put(ruta, {
    schema: { tags, params: esquemaParamsLineaDeAjuste, body: esquemaSoportePosteriorEnCuerpo },
    preHandler: aprobar,
    handler: controlador.completar,
  });
}

/** Subir sin ligar, y corregir o retirar el soporte de un faltante aprobado, con su motivo. */
function rutasDeLaCorreccionDelSoporte(app: Aplicacion, controlador: SoporteYFacturaControlador) {
  const linea = '/inventarios/ajustes/:ajusteId/lineas/:lineaId';
  const aprobar = proteger({ permiso: 'inventarios.ajustes.aprobar' });
  app.post('/inventarios/ajustes/:ajusteId/soportes', {
    schema: { tags, params: esquemaParamsAjuste, consumes: ['multipart/form-data'] },
    preHandler: [aprobar, limitarSubidas(app)],
    handler: controlador.guardarArchivo,
  });
  app.post(`${linea}/corregir-soporte`, {
    schema: { tags, params: esquemaParamsLineaDeAjuste, body: esquemaCorregirSoporte },
    preHandler: aprobar,
    handler: controlador.corregirSoporte,
  });
  app.post(`${linea}/dejar-sin-soporte`, {
    schema: { tags, params: esquemaParamsLineaDeAjuste, body: esquemaDejarSinSoporte },
    preHandler: aprobar,
    handler: controlador.dejarSinSoporte,
  });
}

/** Anotar la factura y decidir que no se factura llevan permisos distintos: aprobar mueve existencias. */
function rutasDeLaFactura(app: Aplicacion, controlador: SoporteYFacturaControlador) {
  app.put('/inventarios/ajustes/:ajusteId/factura', {
    schema: { tags, params: esquemaParamsAjuste, body: esquemaFactura },
    preHandler: proteger({ permiso: 'inventarios.ajustes.facturar' }),
    handler: controlador.anotarFactura,
  });
  app.put('/inventarios/ajustes/:ajusteId/sin-factura', {
    schema: { tags, params: esquemaParamsAjuste, body: esquemaSinFactura },
    preHandler: proteger({ permiso: 'inventarios.ajustes.aprobar' }),
    handler: controlador.noSeFactura,
  });
}

/** Mientras espera: quien registra anota el número; quien aprueba reclasifica las líneas de un inventario físico. */
function rutasMientrasEspera(app: Aplicacion, controlador: SoporteYFacturaControlador) {
  const linea = '/inventarios/ajustes/:ajusteId/lineas/:lineaId';
  app.put(`${linea}/soporte`, {
    schema: { tags, params: esquemaParamsLineaDeAjuste, body: esquemaSoportePorAprobar },
    preHandler: proteger({ permiso: 'inventarios.ajustes.crear' }),
    handler: controlador.anotarSoporte,
  });
  app.put(linea, {
    schema: { tags, params: esquemaParamsLineaDeAjuste, body: esquemaCorreccionDeLinea },
    preHandler: proteger({ permiso: 'inventarios.ajustes.aprobar' }),
    handler: controlador.corregirLinea,
  });
}

export function rutasSoporteYFactura(controlador: SoporteYFacturaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDelSoportePosterior(app, controlador);
    rutasDeLaCorreccionDelSoporte(app, controlador);
    rutasDeLaFactura(app, controlador);
    rutasMientrasEspera(app, controlador);
    app.get('/inventarios/ajustes/debito-fiscal', {
      schema: { tags, querystring: esquemaDebitoFiscal },
      preHandler: proteger({ permiso: 'inventarios.ajustes.crear' }),
      handler: controlador.debitoFiscal,
    });
  };
}
