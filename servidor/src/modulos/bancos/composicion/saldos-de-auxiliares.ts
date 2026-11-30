import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderSaldosDeAuxiliaresDeBancos } from '../aplicacion/casos-uso/ordenes/responder-saldos-de-auxiliares.js';
import { ConsultasDeSaldosEnLibrosDrizzle } from '../infraestructura/persistencia/consultas-de-saldos-en-libros.drizzle.js';

/**
 * Raíz de composición de la respuesta a Contabilidad: este módulo dice cuánto hay en cada cuenta bancaria a una fecha
 * (`contabilidad.saldos_de_auxiliares`); sin rutas propias.
 */
export function respuestaDeSaldosDeAuxiliaresComponida(): FastifyPluginAsync {
  const responder = new ResponderSaldosDeAuxiliaresDeBancos(new ConsultasDeSaldosEnLibrosDrizzle());
  mediador.responder('bancos', 'contabilidad.saldos_de_auxiliares', (datos) => responder.ejecutar(datos));
  return async () => {};
}
