import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderAContabilidadDeCuentasPorLiquidar } from '../aplicacion/casos-uso/contabilidad/responder-a-contabilidad.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { ConsultasParaContabilidadDrizzle } from '../infraestructura/persistencia/saldos-para-contabilidad.drizzle.js';

/**
 * Raíz de composición de la respuesta a Contabilidad: lo que los anticipos tienen por justificar y los documentos sin
 * asignar (`contabilidad.saldos_de_auxiliares`); sin rutas propias.
 */
export function respuestaAContabilidadComponida(): FastifyPluginAsync {
  const responder = new ResponderAContabilidadDeCuentasPorLiquidar(
    new ConsultasParaContabilidadDrizzle(),
    new CargaInicialEnMediador(),
  );
  mediador.responder('cuentas-por-liquidar', 'contabilidad.saldos_de_auxiliares', (datos, operador) =>
    responder.saldos(operador, datos),
  );
  return async () => {};
}
