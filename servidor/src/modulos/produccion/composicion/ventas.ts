import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/produccion.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { PrepararVenta } from '../aplicacion/casos-uso/ventas/preparar-venta.js';
import { InventarioDeOrdenesEnMediador } from '../infraestructura/inventario-de-ordenes-en-mediador.js';
import { RepositorioDePreparacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-preparaciones.drizzle.js';
import { RepositorioDeRecetasDrizzle } from '../infraestructura/persistencia/repositorio-de-recetas.drizzle.js';

const MODULO = 'produccion';

/**
 * Atiende lo que Ventas le pide a Producción al vender algo que se hace al momento. Sin ruta ni permiso propio: lo exige
 * la ruta de la venta. Devuelve un plugin vacío para encajar en la lista de rutas del módulo.
 */
export function atenderVentas(): FastifyPluginAsync {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const preparaciones = new RepositorioDePreparacionesDrizzle();
  const preparar = new PrepararVenta({
    unidadDeTrabajo,
    preparaciones,
    recetas: new RepositorioDeRecetasDrizzle(),
    inventario: new InventarioDeOrdenesEnMediador(),
  });
  mediador.atender(MODULO, 'produccion.preparar_venta', (datos, operador) => preparar.ejecutar(operador, datos));
  mediador.atender(MODULO, 'produccion.cerrar_preparaciones', ({ ventaId }, operador) =>
    unidadDeTrabajo.ejecutar(operador, async () => ({
      cerradas: await preparaciones.cerrarDeLaVenta(ventaId),
    })),
  );
  mediador.responder(MODULO, 'produccion.ingredientes_de_lineas', ({ lineaIds }, operador) =>
    unidadDeTrabajo.ejecutar(operador, async () => ({
      lineas: [...(await preparaciones.deLineas(lineaIds))].map(([lineaId, ingredientes]) => ({
        lineaId,
        ingredientes: ingredientes.map(({ articuloId, nombre, cantidad }) => ({ articuloId, nombre, cantidad })),
      })),
    })),
  );
  return async () => {};
}
