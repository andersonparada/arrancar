import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { GuardiaPermiso, proteger } from '../../core/compartido/http/guardias.js';
import { CATALOGO_DE_REPORTES } from '../aplicacion/reportes/catalogo-de-reportes.js';
import { limitarImpresos } from './limite-de-impresos.js';
import type { ReportesControlador } from './reportes.controlador.js';
import { esquemaConsultaDeReporte } from './reportes.esquemas-http.js';

/** Los reportes de consulta que un usuario puede pedir por minuto (valor de instalación; el costo es leer y armar el reporte). */
const CONSULTAS_POR_MINUTO = 60;

/** Un permiso más, después de la cadena de `proteger`. */
const ademasExigir = (permiso: string | undefined) => async (solicitud: FastifyRequest, respuesta: FastifyReply) => {
  if (permiso) await new GuardiaPermiso(permiso).manejar(solicitud, respuesta);
};

const schema = { tags: ['Planilla'], querystring: esquemaConsultaDeReporte };

/**
 * Los reportes de §13 (`/planilla/reportes/<clave>` y `…/exportar`), uno por cada reporte del catálogo. Ver exige
 * `planilla.reportes.ver`; exportar, `.exportar` y un límite de 10 por minuto por usuario (S17); el libro de salarios y el resumen del IGSS piden además
 * `planilla.trabajadores.ver`. Consultar tiene su propio límite de 60 por minuto por usuario. Los que son dinero
 * piden además ver montos, y eso lo valida el caso de uso.
 */
export const rutasDeReportes =
  (controlador: ReportesControlador): FastifyPluginAsyncZod =>
  async (app) => {
    for (const { clave, permisoParaExportar } of CATALOGO_DE_REPORTES) {
      const ruta = `/planilla/reportes/${clave}`;
      app.get(ruta, {
        schema,
        preHandler: [
          proteger({ permiso: 'planilla.reportes.ver' }),
          limitarImpresos(app, { clave: `consulta-${clave}`, maximo: CONSULTAS_POR_MINUTO }),
        ],
        handler: controlador.consultar(clave),
      });
      app.get(`${ruta}/exportar`, {
        schema,
        preHandler: [
          proteger({ permiso: 'planilla.reportes.exportar' }),
          ademasExigir(permisoParaExportar),
          limitarImpresos(app, { clave: `reporte-${clave}`, maximo: 10 }),
        ],
        handler: controlador.exportar(clave),
      });
    }
  };
