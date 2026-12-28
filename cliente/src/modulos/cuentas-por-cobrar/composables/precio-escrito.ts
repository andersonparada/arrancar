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
  /** El precio se pacta en cada venta: `precioEnCentavos` es el menor sin autorización, que no se muestra. */
  pactado?: true;
}

/** El de un combo o de un menú del día no se cambia al vender. */
export const admiteOtroPrecio = ({ menuId, esCombo }: PrecioDeLaLinea): boolean => !menuId && !esCombo;

/** Los centavos escritos, `null` si no es un monto mayor que cero. */
function centavosEscritos(texto: string): number | null {
  if (errorDeMonto(texto)) return null;
  const centavos = aCentavos(texto);
  return centavos !== null && centavos > 0 ? centavos : null;
}

/**
 * El precio que se manda: el distinto del normal o, con el precio pactado, el escrito aunque sea igual al menor; `null`
 * si la línea va con el normal o todavía no se escribió nada válido.
 */
export function precioDistinto(linea: PrecioDeLaLinea): number | null {
  if (linea.precioEscrito === undefined || !admiteOtroPrecio(linea)) return null;
  const centavos = centavosEscritos(linea.precioEscrito);
  return !linea.pactado && centavos === linea.precioEnCentavos ? null : centavos;
}

export const precioQueRige = (linea: PrecioDeLaLinea): number =>
  precioDistinto(linea) ?? (linea.pactado ? 0 : linea.precioEnCentavos);

/** Lo escrito no sirve como precio; con el precio pactado, tampoco no haber escrito nada. */
export function precioPorRevisar(linea: PrecioDeLaLinea): boolean {
  if (!admiteOtroPrecio(linea)) return false;
  if (linea.precioEscrito === undefined) return !!linea.pactado;
  return centavosEscritos(linea.precioEscrito) === null;
}

/** Lo que dice la casilla: lo escrito o, propuesto, el normal; el precio pactado sale vacío. */
export const textoDelPrecio = ({ precioEscrito, precioEnCentavos, pactado }: PrecioDeLaLinea): string =>
  precioEscrito ?? (pactado ? '' : centavosATexto(precioEnCentavos));

/** «por quintal», «por qq»; la «u» sola no se entiende, y sin existencias no hay unidad: «por unidad». */
export const porUnidad = (unidad: string | undefined): string => `por ${!unidad || unidad === 'u' ? 'unidad' : unidad}`;

/** Al tocar una casilla con su valor puesto, lo que se escribe lo reemplaza en vez de pegarse a él. */
export const seleccionarTodo = (evento: Event): void => (evento.target as HTMLInputElement).select();

/** Debajo del menor (o sin menor) de un precio pactado, sin decir cuál es el menor. */
export function avisoDelPactado(
  linea: PrecioDeLaLinea,
  { nombre, total }: { nombre: string; total: number },
): string | null {
  const escrito = precioDistinto(linea);
  if (escrito === null) return null;
  if (linea.precioEnCentavos === 0) {
    return `${nombre} no tiene un menor precio fijado. Un encargado debe autorizar ${enMonto(total)}.`;
  }
  if (escrito >= linea.precioEnCentavos) return null;
  return `${nombre} a ${enMonto(escrito)} está debajo del menor precio permitido. Un encargado debe autorizarlo.`;
}

const enMonto = (centavos: number) => formatearMonto(centavosATexto(centavos));

/**
 * «Q20.00 menos que el precio normal»; `null` si no se baja. Sin permiso para descontar la pantalla no conoce el tope
 * de la empresa: dentro de él se vende sin autorización, así que solo lo advierte.
 */
export function avisoDeRebaja(linea: PrecioDeLaLinea, puedeDescontar: boolean): string | null {
  const escrito = precioDistinto(linea);
  if (escrito === null || linea.pactado || escrito >= linea.precioEnCentavos) return null;
  const menos = `${enMonto(linea.precioEnCentavos - escrito)} menos que el precio normal`;
  return puedeDescontar ? menos : `${menos}: si pasa del tope, lo autoriza un encargado`;
}
