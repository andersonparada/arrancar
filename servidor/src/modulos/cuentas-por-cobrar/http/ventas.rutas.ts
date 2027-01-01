import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import {
  esquemaCorregirFactura,
  esquemaRegistrarVentaConCertificador,
} from './ventas-con-certificador.esquemas-http.js';
import { esquemaFechaDeTipos, esquemaRegistrarVentaConFactura } from './ventas-con-factura.esquemas-http.js';
import { limiteDeRegistrosDeFacturas } from '../../core/compartido/composicion/limite-de-registros-de-facturas.js';
import type { VentasControlador } from './ventas.controlador.js';
import {
  esquemaAnularVenta,
  esquemaEntregarVenta,
  esquemaListarVentas,
  esquemaParamsMostrador,
  esquemaParamsVenta,
  esquemaRegistrarVenta,
} from './ventas.esquemas-http.js';

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/ventas';
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.ventas.${accion}` });

/** Lo que se hace antes de anular: revisar qué pasará y subir el acta o la denuncia de una merma (VCJ-4j). */
function antesDeAnular(app: Parameters<FastifyPluginAsyncZod>[0], controlador: VentasControlador): void {
  app.get(`${RUTA}/:ventaId/anulacion`, {
    schema: { tags: etiquetas, params: esquemaParamsVenta },
    preHandler: permiso('anular'),
    handler: controlador.paraAnular,
  });
  app.post(`${RUTA}/soportes-de-merma`, {
    schema: { tags: etiquetas, consumes: ['multipart/form-data'] },
    preHandler: [permiso('anular'), limitarSubidas(app)],
    handler: controlador.subirSoporte,
  });
}

/** La venta de una factura hecha en otro sistema; el caso de uso exige además `dte.transcribir` (VCJ-9). */
function conFactura(app: Parameters<FastifyPluginAsyncZod>[0], controlador: VentasControlador): void {
  app.get(`${RUTA}/tipos-de-factura`, {
    schema: { tags: etiquetas, querystring: esquemaFechaDeTipos },
    preHandler: permiso('crear'),
    handler: controlador.tiposDeFactura,
  });
  const limite = limiteDeRegistrosDeFacturas(app);
  app.post(`${RUTA}/con-factura`, {
    schema: { tags: etiquetas, body: esquemaRegistrarVentaConFactura },
    preHandler: [permiso('crear'), limite.contar],
    onSend: limite.descontar,
    handler: controlador.registrarConFactura,
  });
}

/** Vender con el certificador de la empresa y volver a pedir una factura que no salió; sin Factura electrónica o Libro de ventas responde 404. */
function conCertificador(app: Parameters<FastifyPluginAsyncZod>[0], controlador: VentasControlador): void {
  app.post(`${RUTA}/con-certificador`, {
    schema: { tags: etiquetas, body: esquemaRegistrarVentaConCertificador },
    preHandler: permiso('crear'),
    handler: controlador.registrarConCertificador,
  });
  app.post(`${RUTA}/:ventaId/corregir-factura`, {
    schema: { tags: etiquetas, params: esquemaParamsVenta, body: esquemaCorregirFactura },
    preHandler: permiso('corregir-factura'),
    handler: controlador.corregirFactura,
  });
  app.post(`${RUTA}/:ventaId/sustituir-factura`, {
    schema: { tags: etiquetas, params: esquemaParamsVenta },
    preHandler: permiso('corregir-factura'),
    handler: controlador.sustituirFactura,
  });
}

/** La lista para encontrar una venta ya hecha. */
function busqueda(app: Parameters<FastifyPluginAsyncZod>[0], controlador: VentasControlador): void {
  app.get(RUTA, {
    schema: { tags: etiquetas, querystring: esquemaListarVentas },
    preHandler: permiso('ver'),
    handler: controlador.listar,
  });
}

/** Lo que se lee: las existencias del mostrador, la venta y sus recibos. */
function lecturas(controlador: VentasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/cuentas-por-cobrar/mostrador/:cajaId/existencias', {
      schema: { tags: etiquetas, params: esquemaParamsMostrador },
      preHandler: permiso('crear'),
      handler: controlador.existencias,
    });
    app.get('/cuentas-por-cobrar/mostrador/pedidos', {
      schema: { tags: etiquetas },
      preHandler: permiso('crear'),
      handler: controlador.pedidos,
    });
    app.get(`${RUTA}/:ventaId`, {
      schema: { tags: etiquetas, params: esquemaParamsVenta },
      preHandler: permiso('ver'),
      handler: controlador.obtener,
    });
    app.get(`${RUTA}/:ventaId/recibos`, {
      schema: { tags: etiquetas, params: esquemaParamsVenta },
      preHandler: permiso('ver'),
      handler: controlador.recibos,
    });
  };
}

/**
 * Registrar, ver, entregar y anular ventas. Cada ruta exige el permiso de su acción; el caso de uso pide además los que
 * dependen de la caja, la forma y la fecha, y la segunda persona al anular.
 */
export function rutasVentas(controlador: VentasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(lecturas(controlador));
    busqueda(app, controlador);
    antesDeAnular(app, controlador);
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaRegistrarVenta },
      preHandler: permiso('crear'),
      handler: controlador.registrar,
    });
    conFactura(app, controlador);
    conCertificador(app, controlador);
    app.post(`${RUTA}/:ventaId/entregar`, {
      schema: { tags: etiquetas, params: esquemaParamsVenta, body: esquemaEntregarVenta },
      preHandler: permiso('crear'),
      handler: controlador.entregar,
    });
    app.post(`${RUTA}/:ventaId/anular`, {
      schema: { tags: etiquetas, params: esquemaParamsVenta, body: esquemaAnularVenta },
      preHandler: permiso('anular'),
      handler: controlador.anular,
    });
  };
}
