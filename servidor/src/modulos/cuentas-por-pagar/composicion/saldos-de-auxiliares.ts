import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderSaldosDeAuxiliaresDeCuentasPorPagar } from '../aplicacion/casos-uso/saldos-iniciales/responder-saldos-de-auxiliares.js';
import { abiertosDeLaEmpresa } from '../infraestructura/persistencia/abiertos-de-la-empresa.drizzle.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { SaldosParaContabilidadDrizzle } from '../infraestructura/persistencia/saldos-para-contabilidad.drizzle.js';

/**
 * Raíz de composición de la respuesta a Contabilidad: este módulo dice cuánto se debe a cada proveedor a una fecha
 * (`contabilidad.saldos_de_auxiliares`); sin rutas propias.
 */
export function respuestaDeSaldosDeAuxiliaresComponida(): FastifyPluginAsync {
  const responder = new ResponderSaldosDeAuxiliaresDeCuentasPorPagar({
    consultas: new SaldosParaContabilidadDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
  });
  mediador.responder('cuentas-por-pagar', 'contabilidad.saldos_de_auxiliares', (datos, operador) =>
    responder.ejecutar(operador, datos),
  );
  mediador.responder('cuentas-por-pagar', 'cuentas-por-pagar.abiertos_de_la_empresa', async (_, operador) => ({
    abiertos: await abiertosDeLaEmpresa(operador.empresaId),
  }));
  return async () => {};
}
