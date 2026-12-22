import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { LLAVE_DE_RECUPERACION } from '../dominio/hechos/reglas/recuperacion-de-costos.js';

const RECUPERACION = {
  llave: LLAVE_DE_RECUPERACION,
  nombre: 'Recuperación de costos de años anteriores',
  activo: true,
};

/**
 * La llave que sirve a varios módulos y no depende de que uno esté activo la ofrece Contabilidad
 * (`contabilidad.llaves_de_enlace`).
 */
export function respuestaDeLlavesPropias(): FastifyPluginAsync {
  mediador.responder('contabilidad', 'contabilidad.llaves_de_enlace', async ({ rol }) =>
    rol === 'otros_ingresos' ? [RECUPERACION] : null,
  );
  return async () => {};
}
