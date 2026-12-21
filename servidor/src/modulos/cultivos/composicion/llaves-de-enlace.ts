import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderLlavesDeEnlaceDeCultivos } from '../aplicacion/casos-uso/contabilidad/responder-llaves-de-enlace.js';

/** Raíz de composición de la respuesta a Contabilidad: las llaves de enlace de Cultivos (`contabilidad.llaves_de_enlace`); sin rutas propias. */
export function respuestaDeLlavesDeEnlaceDeCultivos(): FastifyPluginAsync {
  const responder = new ResponderLlavesDeEnlaceDeCultivos();
  mediador.responder('cultivos', 'contabilidad.llaves_de_enlace', async (datos) => responder.ejecutar(datos));
  return async () => {};
}
