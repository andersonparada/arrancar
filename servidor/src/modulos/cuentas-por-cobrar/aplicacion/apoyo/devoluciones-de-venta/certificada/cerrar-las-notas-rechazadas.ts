import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { TramitesFel } from '../../../puertos/puertos-de-tramites-fel.js';
import type { SolicitudesDeNotas } from './dependencias.js';

export interface DependenciasDeCerrarNotas {
  tramites: Pick<TramitesFel, 'rechazadasDeLaVenta'>;
  notas: Pick<SolicitudesDeNotas, 'cerrar'>;
}

/**
 * Al repetir la devolución o anular la venta, las notas que el certificador rechazó antes dejan de pedir atención en la
 * bandeja: cada intento es otro trámite, así que la solicitud nueva no las cierra sola.
 */
export async function cerrarLasNotasRechazadas(
  { tramites, notas }: DependenciasDeCerrarNotas,
  operador: Operador,
  ventaId: string,
): Promise<void> {
  for (const { id } of await tramites.rechazadasDeLaVenta(ventaId)) await notas.cerrar(operador, id);
}
