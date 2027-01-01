import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { VentasSinFacturaContablesDrizzle } from '../infraestructura/persistencia/ventas-sin-factura.drizzle.js';

/** La respuesta al reporte «Ventas pendientes de factura» (`contabilidad.ventas_sin_factura`); sin rutas propias. */
export function respuestaDeVentasSinFactura(): FastifyPluginAsync {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const consultas = new VentasSinFacturaContablesDrizzle();
  mediador.responder('contabilidad', 'contabilidad.ventas_sin_factura', (_datos, operador) =>
    unidadDeTrabajo.ejecutar(operador, () => consultas.leer()),
  );
  return async () => {};
}
