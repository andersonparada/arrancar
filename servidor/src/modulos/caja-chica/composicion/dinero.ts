import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/presupuestos-dinero.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RECURSO_DE_FONDOS } from '../dominio/fondos.js';
import { ConsultasParaContabilidadDrizzle } from '../infraestructura/persistencia/saldos-para-contabilidad.drizzle.js';
import { valesDeGasto } from '../infraestructura/persistencia/vales-para-dinero.drizzle.js';

/** Caja chica dice a «Dinero por mes» el efectivo de cada fondo y sus vales sin factura; sin rutas. */
export function respuestaDeDineroDeCajaChica(): FastifyPluginAsync {
  const consultas = new ConsultasParaContabilidadDrizzle();
  mediador.responder('caja-chica', 'presupuestos.dinero', async ({ hoy, desde }, operador) => {
    const fondos = await consultas.saldosDeLosFondos(hoy);
    return {
      titulo: 'Caja chica',
      permisoDeDetalle: 'caja-chica.fondos.ver',
      saldos: fondos.map(({ nombre, saldoCentavos }) => ({ nombre, centavos: saldoCentavos })),
      directos: await valesDeGasto(desde),
      incompleto: !operador.recursosAlcanceTotal?.includes(RECURSO_DE_FONDOS),
    };
  });
  return async () => {};
}
