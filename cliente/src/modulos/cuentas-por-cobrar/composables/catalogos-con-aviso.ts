import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { DatosDeLaCaja } from './usar-datos-de-la-caja';

/**
 * Trae los medios de pago y conceptos que piden las ventanas; si falla, avisa y devuelve `false`. Marca los catálogos
 * como no disponibles para que la pantalla explique en vez de dejar botones que fallan.
 */
export async function traerCatalogosConAviso(datos: DatosDeLaCaja, aviso?: string): Promise<boolean> {
  try {
    await datos.catalogos.traer();
    return true;
  } catch (error) {
    datos.catalogos.faltan.value = true;
    usarAvisos().error(
      aviso ?? (error instanceof Error ? error.message : 'No se pudieron traer los medios de pago y los conceptos.'),
    );
    return false;
  }
}
