import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/presupuestos-dinero.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { tiposDeCambio } from '../../core/monedas/contexto.js';
import { saldosEnQuetzales } from '../aplicacion/saldos-en-quetzales.js';
import { ConsultasDeSaldosEnLibrosDrizzle } from '../infraestructura/persistencia/consultas-de-saldos-en-libros.drizzle.js';
import { movimientosSueltos } from '../infraestructura/persistencia/directos-para-dinero.drizzle.js';

/** Bancos dice a «Dinero por mes» cuánto hay hoy en cada cuenta y lo pagado o cobrado sin documento; sin rutas. */
export function respuestaDeDineroDeBancos(): FastifyPluginAsync {
  const consultas = new ConsultasDeSaldosEnLibrosDrizzle();
  mediador.responder('bancos', 'presupuestos.dinero', async ({ hoy, desde }) => {
    const tipoDe = async (moneda: string) => (await tiposDeCambio.consultar(moneda, hoy)).referencia;
    return {
      titulo: 'Bancos',
      permisoDeDetalle: 'bancos.cuentas-bancarias.ver',
      saldos: await saldosEnQuetzales(await consultas.hasta(hoy), tipoDe),
      directos: await movimientosSueltos(desde),
    };
  });
  return async () => {};
}
