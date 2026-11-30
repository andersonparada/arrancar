import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { ZodType } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ReportesControlador } from './reportes.controlador.js';
import {
  esquemaFiltroDeCuadraturas,
  esquemaFiltroDeHechosSinPartida,
  esquemaFiltroDePartidasPorOrigen,
  esquemaFiltroDelAuxiliar,
  esquemaFiltroDelBalance,
  esquemaFiltroDelDiario,
  esquemaFiltroDelMayor,
} from './reportes.esquemas-http.js';

const etiquetas = ['Contabilidad'];
const RUTA = '/contabilidad/reportes';

/** Los reportes solo leen: todos piden `contabilidad.reportes.ver`. */
const lectura = (querystring: ZodType) => ({
  schema: { tags: etiquetas, querystring },
  preHandler: proteger({ permiso: 'contabilidad.reportes.ver' }),
});

export function rutasReportes(controlador: ReportesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${RUTA}/diario`, { ...lectura(esquemaFiltroDelDiario), handler: controlador.diario });
    app.get(`${RUTA}/mayor`, { ...lectura(esquemaFiltroDelMayor), handler: controlador.mayor });
    app.get(`${RUTA}/balance-de-comprobacion`, { ...lectura(esquemaFiltroDelBalance), handler: controlador.balance });
    app.get(`${RUTA}/auxiliar-por-tercero`, { ...lectura(esquemaFiltroDelAuxiliar), handler: controlador.auxiliar });
    app.get(`${RUTA}/hechos-sin-partida`, {
      ...lectura(esquemaFiltroDeHechosSinPartida),
      handler: controlador.hechosSinPartida,
    });
    app.get(`${RUTA}/partidas-por-origen`, {
      ...lectura(esquemaFiltroDePartidasPorOrigen),
      handler: controlador.origenes,
    });
    app.get(`${RUTA}/cuadraturas`, { ...lectura(esquemaFiltroDeCuadraturas), handler: controlador.cuadraturas });
  };
}
