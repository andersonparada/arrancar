import '../../core/contratos/inventarios.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularPerdidaDeDevolucion } from '../aplicacion/casos-uso/ventas/reclasificacion/anular-perdida-de-devolucion.js';
import { RegistrarPerdidaDeDevolucion } from '../aplicacion/casos-uso/ventas/reclasificacion/registrar-perdida-de-devolucion.js';
import { ReclasificarSalidaPorVenta } from '../aplicacion/casos-uso/ventas/reclasificar-salida-por-venta.js';
import { ArchivosDeSoporteDrizzle } from '../infraestructura/persistencia/archivos-de-soporte.drizzle.js';
import { ConsultasDeVentasDrizzle } from '../infraestructura/persistencia/consultas-de-ventas.drizzle.js';
import { dependenciasDeAjustes } from './ajustes.js';
import { tienePermisoEnLaCuenta } from './permisos.js';

const dependenciasDeReclasificacion = () => ({
  ...dependenciasDeAjustes(),
  ventas: new ConsultasDeVentasDrizzle(),
  permisos: { tiene: tienePermisoEnLaCuenta },
  archivos: new ArchivosDeSoporteDrizzle(),
});

/** La orden que reemplaza la salida de una venta anulada por un ajuste o una salida especial (VCJ-4j). */
export function reclasificarSalidaPorVenta(): ReclasificarSalidaPorVenta {
  return new ReclasificarSalidaPorVenta(dependenciasDeReclasificacion());
}

/** Lo devuelto que se perdió (PRO-4b): su ajuste y la anulación de este. */
export function atenderPerdidasDeDevolucion(): void {
  const registrar = new RegistrarPerdidaDeDevolucion(dependenciasDeReclasificacion());
  const anular = new AnularPerdidaDeDevolucion(dependenciasDeAjustes());
  mediador.atender('inventarios', 'inventarios.registrar_perdida_de_devolucion', (datos, operador) =>
    registrar.ejecutar(operador, datos),
  );
  mediador.atender('inventarios', 'inventarios.anular_perdida_de_devolucion', (datos, operador) =>
    anular.ejecutar(operador, datos),
  );
}
