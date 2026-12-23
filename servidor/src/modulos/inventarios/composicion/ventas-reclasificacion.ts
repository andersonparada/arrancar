import { ReclasificarSalidaPorVenta } from '../aplicacion/casos-uso/ventas/reclasificar-salida-por-venta.js';
import { ConsultasDeVentasDrizzle } from '../infraestructura/persistencia/consultas-de-ventas.drizzle.js';
import { SoportesPorReclamarDrizzle } from '../infraestructura/persistencia/soportes-por-reclamar.drizzle.js';
import { dependenciasDeAjustes } from './ajustes.js';
import { tienePermisoEnLaCuenta } from './permisos.js';

/** La orden que reemplaza la salida de una venta anulada por un ajuste o una salida especial (VCJ-4j). */
export function reclasificarSalidaPorVenta(): ReclasificarSalidaPorVenta {
  return new ReclasificarSalidaPorVenta({
    ...dependenciasDeAjustes(),
    ventas: new ConsultasDeVentasDrizzle(),
    permisos: { tiene: tienePermisoEnLaCuenta },
    soportesPorReclamar: new SoportesPorReclamarDrizzle(),
  });
}
