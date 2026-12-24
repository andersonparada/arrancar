import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { DatosDeLaCaja } from './usar-datos-de-la-caja';

/** Por qué no se tienen los medios de pago y conceptos: falta de permiso no es lo mismo que una falla. */
export function explicacionDeCatalogos(error: unknown): string {
  if (error instanceof ErrorApi && error.estado === 403) {
    return 'No tiene permiso para ver los medios de pago y conceptos de caja. Pídalo a quien administra los usuarios.';
  }
  return 'No se pudieron traer los medios de pago y conceptos de caja. Revise su conexión y vuelva a abrir la pantalla.';
}

/**
 * Trae los medios de pago y conceptos que piden las ventanas; si falla, avisa y devuelve `false`. Guarda la explicación
 * para que la pantalla la diga en vez de dejar botones que fallan.
 */
export async function traerCatalogosConAviso(datos: DatosDeLaCaja, consecuencia?: string): Promise<boolean> {
  try {
    await datos.catalogos.traer();
    return true;
  } catch (error) {
    const explicacion = explicacionDeCatalogos(error);
    datos.catalogos.faltan.value = explicacion;
    usarAvisos().error(consecuencia ? `${explicacion} ${consecuencia}` : explicacion);
    return false;
  }
}
