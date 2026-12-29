import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/inventarios.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularDocumentoDeOrigen } from '../aplicacion/casos-uso/ventas/anular-documento-de-origen.js';
import { ExigirMesAbierto } from '../aplicacion/casos-uso/ventas/exigir-mes-abierto.js';
import type { DependenciasDeVentas } from '../aplicacion/casos-uso/ventas/dependencias-de-ventas.js';
import { RegistrarDevolucionDeVenta } from '../aplicacion/casos-uso/ventas/registrar-devolucion-de-venta.js';
import { RegistrarSalidaPorVenta } from '../aplicacion/casos-uso/ventas/registrar-salida-por-venta.js';
import { ConsultasDeVentasDrizzle } from '../infraestructura/persistencia/consultas-de-ventas.drizzle.js';
import { dependenciasDelKardex } from './movimientos.js';
import { atenderPerdidasDeDevolucion, reclasificarSalidaPorVenta } from './ventas-reclasificacion.js';

const MODULO = 'inventarios';

function dependenciasDeVentas(): DependenciasDeVentas {
  return { ...dependenciasDelKardex(), ventas: new ConsultasDeVentasDrizzle() };
}

/**
 * Atiende por el mediador las órdenes que Ventas y cobros le pide a Inventarios (`docs/modulos/diseno-ventas-y-caja.md`
 * §7.1 y §13.1): la salida por venta, su devolución, la anulación desde el origen, el mes abierto y la reclasificación
 * de una venta anulada. No tienen ruta HTTP ni piden permiso propio (lo exige la ruta de la venta), salvo la
 * reclasificación. Devuelve un plugin vacío para encajar en la lista de rutas del módulo.
 */
export function atenderOrdenesDeVenta(): FastifyPluginAsync {
  const dependencias = dependenciasDeVentas();
  const salida = new RegistrarSalidaPorVenta(dependencias);
  const devolucion = new RegistrarDevolucionDeVenta(dependencias);
  const anular = new AnularDocumentoDeOrigen(dependencias);
  const mesAbierto = new ExigirMesAbierto(dependencias.cierres);
  mediador.atender(MODULO, 'inventarios.exigir_mes_abierto', ({ fecha }) => mesAbierto.ejecutar(fecha));
  mediador.atender(MODULO, 'inventarios.registrar_salida_por_venta', (datos, operador) =>
    salida.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'inventarios.registrar_devolucion_de_venta', (datos, operador) =>
    devolucion.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'inventarios.anular_documento_de_origen', (datos, operador) =>
    anular.ejecutar(operador, datos),
  );
  atenderPerdidasDeDevolucion();
  const reclasificar = reclasificarSalidaPorVenta();
  mediador.atender(MODULO, 'inventarios.reclasificar_salida_por_venta', (datos, operador) =>
    reclasificar.ejecutar(operador, datos),
  );
  return async () => {};
}
