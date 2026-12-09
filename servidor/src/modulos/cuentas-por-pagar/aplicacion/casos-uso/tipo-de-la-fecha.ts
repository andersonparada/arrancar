import { MONEDA_DE_LIBROS } from '../../dominio/conversion-de-moneda.js';
import type { TiposDeCambioPorPagar } from '../puertos/puertos-de-moneda.js';

/**
 * La referencia (quetzales por unidad, texto) de una fecha: `"1"` en quetzales. Es la de la fecha de una aplicación,
 * un ajuste o un reintegro (§5 del diseño de Multimoneda): si falta la publicación se usa el tipo anterior (hasta 7
 * días, lo decide el servicio del núcleo) sin pedir confirmación, porque la operación ya ocurrió.
 * @throws TipoDeCambioNoDisponible si no hay tipo utilizable.
 */
export async function tipoDeLaFecha(tipos: TiposDeCambioPorPagar, moneda: string, fecha: string): Promise<string> {
  if (moneda === MONEDA_DE_LIBROS) return '1';
  return (await tipos.vigente(moneda, fecha)).referencia;
}
