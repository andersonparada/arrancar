import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { DatosDeLaCaja } from './usar-datos-de-la-caja';

/** Trae los medios de pago y conceptos que piden las ventanas; si falla, avisa y devuelve `false`. */
export async function traerCatalogosConAviso(datos: DatosDeLaCaja): Promise<boolean> {
  try {
    await datos.catalogos.traer();
    return true;
  } catch (error) {
    usarAvisos().error(
      error instanceof Error ? error.message : 'No se pudieron traer los medios de pago y los conceptos.',
    );
    return false;
  }
}
