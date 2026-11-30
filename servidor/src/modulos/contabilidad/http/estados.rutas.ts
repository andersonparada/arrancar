import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { ZodType } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { EstadosControlador } from './estados.controlador.js';
import {
  esquemaFiltroDeUnEjercicio,
  esquemaFiltroDeUnRango,
  esquemaFiltroDelBalanceGeneral,
} from './estados.esquemas-http.js';

const etiquetas = ['Contabilidad'];
const RUTA = '/contabilidad/reportes';

/** Los estados financieros solo leen: todos piden `contabilidad.reportes.ver`. */
const lectura = (querystring: ZodType) => ({
  schema: { tags: etiquetas, querystring },
  preHandler: proteger({ permiso: 'contabilidad.reportes.ver' }),
});

export function rutasEstados(controlador: EstadosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${RUTA}/balance-general`, { ...lectura(esquemaFiltroDelBalanceGeneral), handler: controlador.balance });
    app.get(`${RUTA}/estado-de-resultados`, { ...lectura(esquemaFiltroDeUnRango), handler: controlador.resultados });
    app.get(`${RUTA}/flujo-de-efectivo`, { ...lectura(esquemaFiltroDeUnRango), handler: controlador.flujo });
    app.get(`${RUTA}/cambios-en-el-patrimonio`, {
      ...lectura(esquemaFiltroDeUnEjercicio),
      handler: controlador.patrimonio,
    });
    app.get(`${RUTA}/libro-de-inventarios`, {
      ...lectura(esquemaFiltroDeUnEjercicio),
      handler: controlador.inventarios,
    });
  };
}
