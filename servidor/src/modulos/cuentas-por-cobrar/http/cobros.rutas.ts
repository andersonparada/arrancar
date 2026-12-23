import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CobrosControlador } from './cobros.controlador.js';
import {
  esquemaListarCobros,
  esquemaParamsDeCobro,
  esquemaParamsDeRetencionAplicada,
  esquemaQuitarRetencion,
  esquemaRangoDelReporte,
  esquemaRechazarCheque,
  esquemaRegistrarCobro,
} from './cobros.esquemas-http.js';

const tags = ['Ventas y cobros'];

/** Registrar, rechazar y ver cobros, su recibo y el reporte de lo cobrado sin caja ni banco. */
export function rutasDeCobros(controlador: CobrosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(lecturas(controlador));
    await app.register(reportes(controlador));
    await app.register(acciones(controlador));
    await app.register(correcciones(controlador));
  };
}

function lecturas(controlador: CobrosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'cuentas-por-cobrar.cobros.ver' });
    app.get('/cuentas-por-cobrar/cobros', {
      schema: { tags, querystring: esquemaListarCobros },
      preHandler: ver,
      handler: controlador.listar,
    });
    app.get('/cuentas-por-cobrar/cobros/:id', {
      schema: { tags, params: esquemaParamsDeCobro },
      preHandler: ver,
      handler: controlador.obtener,
    });
    app.get('/cuentas-por-cobrar/cobros/:id/recibo', {
      schema: { tags, params: esquemaParamsDeCobro },
      preHandler: ver,
      handler: controlador.recibo,
    });
  };
}

/** Los reportes de cobros: los dos controles que no se pueden apagar. */
function reportes(controlador: CobrosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/cuentas-por-cobrar/reportes/cobrado-sin-caja-ni-banco', {
      schema: { tags, querystring: esquemaRangoDelReporte },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.reportes-de-cartera.ver' }),
      handler: controlador.reporteDeDirectos,
    });
    app.get('/cuentas-por-cobrar/reportes/anticipos-de-servicio-vencidos', {
      schema: { tags },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.reportes-de-cartera.ver' }),
      handler: controlador.reporteDeAnticiposVencidos,
    });
  };
}

function acciones(controlador: CobrosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/cuentas-por-cobrar/cobros/clase-sugerida', {
      schema: { tags },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.crear' }),
      handler: controlador.claseSugerida,
    });
    app.post('/cuentas-por-cobrar/cobros', {
      schema: { tags, body: esquemaRegistrarCobro },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.crear' }),
      handler: controlador.registrar,
    });
  };
}

/** Lo que deshace parte de un cobro ya registrado: el cheque que rebotó y la retención que al final no hubo. */
function correcciones(controlador: CobrosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const rechazar = proteger({ permiso: 'cuentas-por-cobrar.cobros.rechazar' });
    app.get('/cuentas-por-cobrar/cobros/:id/rechazo', {
      schema: { tags, params: esquemaParamsDeCobro },
      preHandler: rechazar,
      handler: controlador.prepararRechazo,
    });
    app.post('/cuentas-por-cobrar/cobros/:id/rechazar', {
      schema: { tags, params: esquemaParamsDeCobro, body: esquemaRechazarCheque },
      preHandler: rechazar,
      handler: controlador.rechazar,
    });
    app.post('/cuentas-por-cobrar/retenciones-de-cobros/:retencionAplicadaId/quitar', {
      schema: { tags, params: esquemaParamsDeRetencionAplicada, body: esquemaQuitarRetencion },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.aplicar' }),
      handler: controlador.quitarRetencion,
    });
  };
}
