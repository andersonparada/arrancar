import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CobrosControlador } from './cobros.controlador.js';
import { hojaDeDirectos } from './excel-de-efectivo.js';
import { rutasDeReporteDeEfectivo, type ReporteDeEfectivo } from './reporte-de-efectivo.rutas.js';
import {
  esquemaListarCobros,
  esquemaParamsDeCobro,
  esquemaParamsDeRetencionAplicada,
  esquemaQuitarRetencion,
  esquemaRangoDelReporte,
  esquemaRechazarCheque,
  esquemaDelClienteDeRetenciones,
  esquemaRegistrarCobro,
  type RangoDelReporteSolicitado,
} from './cobros.esquemas-http.js';

const tags = ['Ventas y cobros'];

/** El reporte de cobros directos: un control que no se puede apagar. */
const reporteDeDirectos = (controlador: CobrosControlador): ReporteDeEfectivo<RangoDelReporteSolicitado> => ({
  nombre: 'cobrado-sin-caja-ni-banco',
  titulo: 'Cobrado sin caja ni banco',
  filtro: esquemaRangoDelReporte,
  ver: (operador, rango) => controlador.verDirectos(operador, rango),
  hoja: async (operador, rango) => hojaDeDirectos(await controlador.verDirectos(operador, rango)),
});

/** Registrar, rechazar y ver cobros, su recibo y el reporte de lo cobrado sin caja ni banco. */
export function rutasDeCobros(controlador: CobrosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(lecturas(controlador));
    await app.register(rutasDeReporteDeEfectivo(reporteDeDirectos(controlador)));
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

function acciones(controlador: CobrosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/cuentas-por-cobrar/cobros/clase-sugerida', {
      schema: { tags },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.crear' }),
      handler: controlador.claseSugerida,
    });
    app.get('/cuentas-por-cobrar/retenciones-de-cobros/antecedentes', {
      schema: { tags, querystring: esquemaDelClienteDeRetenciones },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.cobros.crear' }),
      handler: controlador.antecedentesDeRetenciones,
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
