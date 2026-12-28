/**
 * El precio escrito al vender, sin Vue: qué precio rige en una línea, cuánto se rebaja respecto del normal y qué se
 * corrige. Es una estimación para la pantalla; el servidor vuelve a calcular y decide si se puede.
 */
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { formatearMonto } from '@/modulos/core/utilidades/formato';

export interface PrecioDeLaLinea {
  /** El normal: el del producto o el del menú. */
  precioEnCentavos: number;
  /** Lo escrito encima; sin escribir, rige el normal. */
  precioEscrito?: string;
  menuId?: string;
  esCombo?: true;
}

/** El de un combo o de un menú del día no se cambia al vender. */
export const admiteOtroPrecio = ({ menuId, esCombo }: PrecioDeLaLinea): boolean => !menuId && !esCombo;

/** Los centavos escritos, `null` si no es un monto mayor que cero. */
function centavosEscritos(texto: string): number | null {
  if (errorDeMonto(texto)) return null;
  const centavos = aCentavos(texto);
  return centavos !== null && centavos > 0 ? centavos : null;
}

/** El precio distinto del normal que se va a cobrar; `null` si la línea va con el normal. */
export function precioDistinto(linea: PrecioDeLaLinea): number | null {
  if (linea.precioEscrito === undefined || !admiteOtroPrecio(linea)) return null;
  const centavos = centavosEscritos(linea.precioEscrito);
  return centavos === linea.precioEnCentavos ? null : centavos;
}

export const precioQueRige = (linea: PrecioDeLaLinea): number => precioDistinto(linea) ?? linea.precioEnCentavos;

/** Lo escrito no sirve como precio. */
export const precioPorRevisar = (linea: PrecioDeLaLinea): boolean =>
  linea.precioEscrito !== undefined && admiteOtroPrecio(linea) && centavosEscritos(linea.precioEscrito) === null;

/** Lo que dice la casilla: lo escrito o, propuesto, el normal. */
export const textoDelPrecio = ({ precioEscrito, precioEnCentavos }: PrecioDeLaLinea): string =>
  precioEscrito ?? centavosATexto(precioEnCentavos);

/** «por quintal», «por qq»; la «u» sola no se entiende, y sin existencias no hay unidad: «por unidad». */
export const porUnidad = (unidad: string | undefined): string => `por ${!unidad || unidad === 'u' ? 'unidad' : unidad}`;

/** Al tocar una casilla con su valor puesto, lo que se escribe lo reemplaza en vez de pegarse a él. */
export const seleccionarTodo = (evento: Event): void => (evento.target as HTMLInputElement).select();

/**
 * «Q20.00 menos que el precio normal»; `null` si no se baja. Sin permiso para descontar la pantalla no conoce el tope
 * de la empresa: dentro de él se vende sin autorización, así que solo lo advierte.
 */
export function avisoDeRebaja(linea: PrecioDeLaLinea, puedeDescontar: boolean): string | null {
  const escrito = precioDistinto(linea);
  if (escrito === null) return null;
  if (linea.precioEnCentavos === 0) {
    return puedeDescontar ? null : 'Este producto no tiene precio: lo autoriza un encargado';
  }
  if (escrito >= linea.precioEnCentavos) return null;
  const menos = `${formatearMonto(centavosATexto(linea.precioEnCentavos - escrito))} menos que el precio normal`;
  return puedeDescontar ? menos : `${menos}: si pasa del tope, lo autoriza un encargado`;
}
