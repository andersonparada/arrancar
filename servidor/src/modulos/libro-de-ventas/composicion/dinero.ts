import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/presupuestos-dinero.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { retencionesDeClientes, ventasFacturadas } from '../infraestructura/persistencia/dinero-de-ventas.drizzle.js';

/** Libro de ventas dice a «Dinero por mes» lo facturado y las retenciones que le hacen; sin rutas propias. */
export function respuestaDeDineroDelLibroDeVentas(): FastifyPluginAsync {
  mediador.responder('libro-de-ventas', 'presupuestos.dinero', async ({ desde }) => ({
    titulo: 'Libro de ventas',
    permisoDeDetalle: 'libro-de-ventas.documentos.ver',
    hechos: await ventasFacturadas(desde),
    retencionesQueNosHacen: await retencionesDeClientes(desde),
  }));
  return async () => {};
}
