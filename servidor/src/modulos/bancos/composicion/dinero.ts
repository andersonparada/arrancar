import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/presupuestos-dinero.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ConsultasDeSaldosEnLibrosDrizzle } from '../infraestructura/persistencia/consultas-de-saldos-en-libros.drizzle.js';

/** Bancos dice a «Dinero por mes» cuánto hay hoy en libros en cada cuenta; sin rutas propias. */
export function respuestaDeDineroDeBancos(): FastifyPluginAsync {
  const consultas = new ConsultasDeSaldosEnLibrosDrizzle();
  mediador.responder('bancos', 'presupuestos.dinero', async ({ hoy }) => {
    const cuentas = await consultas.hasta(hoy);
    return {
      titulo: 'Bancos',
      permisoDeDetalle: 'bancos.cuentas-bancarias.ver',
      saldos: cuentas.map(({ nombre, saldoCentavos }) => ({ nombre, centavos: saldoCentavos })),
    };
  });
  return async () => {};
}
