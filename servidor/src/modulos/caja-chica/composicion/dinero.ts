import type { FastifyPluginAsync } from 'fastify';
import type { PagoPendiente } from '../../core/contratos/presupuestos-dinero.contratos.js';
import '../../core/contratos/presupuestos-dinero.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RECURSO_DE_FONDOS } from '../dominio/fondos.js';
import { ConsultasParaContabilidadDrizzle } from '../infraestructura/persistencia/saldos-para-contabilidad.drizzle.js';
import { facturasSinFondo, valesDeGasto } from '../infraestructura/persistencia/vales-para-dinero.drizzle.js';

const porPagar = (centavos: number, hoy: string): PagoPendiente[] =>
  centavos > 0 ? [{ sentido: 'sale', concepto: 'Facturas sin asignar a un fondo', fecha: hoy, centavos }] : [];

/**
 * Caja chica dice a «Dinero por mes» el efectivo de cada fondo, las facturas que esperan fondo y sus vales sin factura;
 * sin rutas.
 */
export function respuestaDeDineroDeCajaChica(): FastifyPluginAsync {
  const consultas = new ConsultasParaContabilidadDrizzle();
  mediador.responder('caja-chica', 'presupuestos.dinero', async ({ hoy, desde }, operador) => {
    const fondos = await consultas.saldosDeLosFondos(hoy);
    return {
      titulo: 'Caja chica',
      permisoDeDetalle: 'caja-chica.fondos.ver',
      saldos: fondos.map(({ nombre, saldoCentavos }) => ({ nombre, centavos: saldoCentavos })),
      pagos: porPagar(await facturasSinFondo(), hoy),
      directos: await valesDeGasto(desde),
      incompleto: !operador.recursosAlcanceTotal?.includes(RECURSO_DE_FONDOS),
    };
  });
  return async () => {};
}
