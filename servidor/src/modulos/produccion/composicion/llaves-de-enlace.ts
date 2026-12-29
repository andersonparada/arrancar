import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { CLASES_DE_COSTO } from '../../core/contratos/produccion.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';

/** Las clases de costo que pasan a producción, para elegir la cuenta de cada una; sin rutas propias. */
export function respuestaDeLlavesDeEnlace(): FastifyPluginAsync {
  const llaves = Object.values(CLASES_DE_COSTO).map((clase) => ({ ...clase, activo: true }));
  mediador.responder('produccion', 'contabilidad.llaves_de_enlace', async ({ rol }) =>
    rol === 'costos_pasados_a_produccion' ? llaves : null,
  );
  return async () => {};
}
