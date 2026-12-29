import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderSaldosDeAuxiliaresDeVentas } from '../aplicacion/casos-uso/contabilidad/responder-saldos-de-auxiliares.js';
import { ConsultasDeReportesDeCarteraDrizzle } from '../infraestructura/persistencia/consultas-de-reportes-de-cartera.drizzle.js';
import { DineroGuardadoDrizzle } from '../infraestructura/persistencia/dinero-guardado.drizzle.js';
import { TercerosDeClientesDrizzle } from '../infraestructura/persistencia/terceros-de-clientes.drizzle.js';
import { VentasSinFacturaDrizzle } from '../infraestructura/persistencia/ventas-sin-factura.drizzle.js';

import { guardiaDeFunciones } from './funciones.js';

/**
 * Raíz de composición de la respuesta a Contabilidad: los saldos de Clientes, Anticipos y dinero guardado a una fecha
 * (`contabilidad.saldos_de_auxiliares`); sin rutas propias.
 */
export function respuestaDeSaldosDeVentasComponida(): FastifyPluginAsync {
  const responder = new ResponderSaldosDeAuxiliaresDeVentas({
    guardia: guardiaDeFunciones(),
    cartera: new ConsultasDeReportesDeCarteraDrizzle(),
    terceros: new TercerosDeClientesDrizzle(),
    dinero: new DineroGuardadoDrizzle(),
    sinFactura: new VentasSinFacturaDrizzle(),
  });
  mediador.responder('cuentas-por-cobrar', 'contabilidad.saldos_de_auxiliares', (datos, operador) =>
    responder.ejecutar(operador, datos),
  );
  return async () => {};
}
