import type { NumeracionDeControl } from '../../../dominio/numeracion-de-control.js';
import { NumeracionActivaRepetida, PrefijoRepetido } from '../../errores-de-numeracion.js';
import type { RepositorioNumeraciones } from '../../puertos/puertos-de-numeraciones.js';

/**
 * Antes de guardar, el prefijo no puede repetirse entre todas las numeraciones y no puede haber otra activa para el mismo
 * destino. Los únicos de la base lo garantizan igual; esto da el error con nombre propio.
 * @throws PrefijoRepetido o NumeracionActivaRepetida.
 */
export async function exigirNumeracionUnica(
  repositorio: Pick<RepositorioNumeraciones, 'existePrefijo' | 'hayActiva'>,
  numeracion: NumeracionDeControl,
): Promise<void> {
  const { prefijo, activa, documento, formaId, cajaId } = numeracion.instantanea();
  if (await repositorio.existePrefijo(prefijo, numeracion.id)) throw new PrefijoRepetido();
  if (activa && (await repositorio.hayActiva({ documento, formaId, cajaId }, numeracion.id))) {
    throw new NumeracionActivaRepetida();
  }
}
