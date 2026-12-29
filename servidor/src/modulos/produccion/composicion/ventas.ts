import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/produccion.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { CambiarIngrediente } from '../aplicacion/casos-uso/ventas/cambiar-ingrediente.js';
import type { DependenciasDePreparar } from '../aplicacion/casos-uso/ventas/dependencias-de-preparar.js';
import { GuardarElecciones } from '../aplicacion/casos-uso/ventas/guardar-elecciones.js';
import { OpcionesParaVender } from '../aplicacion/casos-uso/ventas/opciones-para-vender.js';
import { PrepararVenta } from '../aplicacion/casos-uso/ventas/preparar-venta.js';
import { InventarioDeOrdenesEnMediador } from '../infraestructura/inventario-de-ordenes-en-mediador.js';
import { RepositorioDePreparacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-preparaciones.drizzle.js';
import { RepositorioDeRecetasDrizzle } from '../infraestructura/persistencia/repositorio-de-recetas.drizzle.js';

const MODULO = 'produccion';

function atenderOrdenes(dependencias: DependenciasDePreparar): void {
  const { unidadDeTrabajo, preparaciones } = dependencias;
  const preparar = new PrepararVenta(dependencias);
  const elegir = new GuardarElecciones(dependencias);
  const cambiar = new CambiarIngrediente(dependencias);
  mediador.atender(MODULO, 'produccion.preparar_venta', (datos, operador) => preparar.ejecutar(operador, datos));
  mediador.atender(MODULO, 'produccion.guardar_elecciones', (datos, operador) => elegir.ejecutar(operador, datos));
  mediador.atender(MODULO, 'produccion.cambiar_ingrediente', (datos, operador) => cambiar.ejecutar(operador, datos));
  mediador.atender(MODULO, 'produccion.cerrar_preparaciones', ({ ventaId }, operador) =>
    unidadDeTrabajo.ejecutar(operador, async () => ({
      cerradas: await preparaciones.cerrarDeLaVenta(ventaId),
    })),
  );
}

function responderPreguntas(dependencias: DependenciasDePreparar): void {
  const { unidadDeTrabajo, preparaciones } = dependencias;
  const opciones = new OpcionesParaVender(dependencias);
  mediador.responder(MODULO, 'produccion.opciones_para_vender', (datos, operador) =>
    opciones.ejecutar(operador, datos),
  );
  mediador.responder(MODULO, 'produccion.articulos_al_vender', (_datos, operador) =>
    unidadDeTrabajo.ejecutar(operador, async () => ({
      articuloIds: await dependencias.recetas.articulosAlVender(),
    })),
  );
  mediador.responder(MODULO, 'produccion.ingredientes_de_lineas', ({ lineaIds }, operador) =>
    unidadDeTrabajo.ejecutar(operador, async () => ({
      lineas: [...(await preparaciones.deLineas(lineaIds))].map(([lineaId, ingredientes]) => ({
        lineaId,
        ingredientes: ingredientes.map(({ renglonId, articuloId, nombre, cantidad, alternativas }) => ({
          ...{ renglonId, articuloId, nombre, cantidad, alternativas },
        })),
      })),
    })),
  );
}

/**
 * Atiende lo que Ventas le pide a Producción al vender algo que se hace al momento. Sin ruta ni permiso propio: lo exige
 * la ruta de la venta. Devuelve un plugin vacío para encajar en la lista de rutas del módulo.
 */
export function atenderVentas(): FastifyPluginAsync {
  const dependencias = {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    preparaciones: new RepositorioDePreparacionesDrizzle(),
    recetas: new RepositorioDeRecetasDrizzle(),
    inventario: new InventarioDeOrdenesEnMediador(),
  };
  atenderOrdenes(dependencias);
  responderPreguntas(dependencias);
  return async () => {};
}
