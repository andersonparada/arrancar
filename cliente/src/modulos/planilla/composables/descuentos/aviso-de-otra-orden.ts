/** Al registrar un embargo a quien ya tiene otro: se avisa que lo retenido puede quedar guardado. No impide nada. */
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import { camposDeLaClase } from './campos-de-la-clase';
import type { EdicionDeDescuento } from './edicion-de-descuento';

export const AVISO_DE_OTRA_ORDEN =
  'Esta persona ya tiene otra orden de embargo. Si después hay dudas sobre a cuál le toca un dinero ya retenido, ' +
  'quedará guardado sin entregarse ni devolverse hasta que el juzgado diga qué hacer.';

export const tieneOtraOrden = (descuentos: readonly Descuento[]): boolean =>
  descuentos.some(({ clase, estado }) => estado === 'vigente' && camposDeLaClase(clase).esEmbargo);

/** `true` si hay que avisar; sin poder consultarlo no se detiene el registro. */
export async function debeAvisarDeOtraOrden({ id, clase, trabajadorId }: EdicionDeDescuento): Promise<boolean> {
  if (id !== null || !trabajadorId || !camposDeLaClase(clase).esEmbargo) return false;
  return apiDescuentos.listar({ trabajadorId }).then(tieneOtraOrden, () => false);
}
