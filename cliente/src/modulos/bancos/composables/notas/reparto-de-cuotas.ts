/** Cuántas cuotas admite un cargo (el servidor y la base lo exigen: de 1 a 60). */
export const MAXIMO_DE_CUOTAS = 60;

/** Una cuota del cargo: su número y su monto con dos decimales. */
export interface CuotaRepartida {
  numero: number;
  monto: string;
}

const aCentavos = (monto: string | number): number => Math.round(Number(monto) * 100);
const deCentavos = (centavos: number): string => (centavos / 100).toFixed(2);

/** Si el número de cuotas escrito sirve: un entero de 2 a 60. */
export const cuotasValidas = (cuotas: string | number): boolean => {
  const numero = Number(cuotas);
  return Number.isInteger(numero) && numero >= 2 && numero <= MAXIMO_DE_CUOTAS;
};

/**
 * Cómo se reparte el total de un cargo en cuotas iguales: la última absorbe el redondeo, de modo que la suma sea
 * siempre el total (§4.2 del diseño). Es solo la vista previa: el servidor reparte y manda. Vacío si el monto o el
 * número de cuotas no sirven. Revisar contra el reparto del servidor cuando TC-3 lo programe.
 */
export function repartirEnCuotas(monto: string | number, cuotas: string | number): CuotaRepartida[] {
  const total = aCentavos(monto);
  if (!(total > 0) || !cuotasValidas(cuotas)) return [];
  const cantidad = Number(cuotas);
  const base = Math.floor(total / cantidad);
  if (base < 1) return [];
  return Array.from({ length: cantidad }, (_, indice) => ({
    numero: indice + 1,
    monto: deCentavos(indice === cantidad - 1 ? total - base * (cantidad - 1) : base),
  }));
}

/** Por qué el reparto no se puede mostrar, para decírselo al usuario; `null` si sirve. */
export function motivoSinReparto(monto: string | number, cuotas: string | number): string | null {
  if (!cuotasValidas(cuotas)) return `Escriba un número de cuotas entre 2 y ${MAXIMO_DE_CUOTAS}.`;
  if (!(aCentavos(monto) > 0)) return 'Escriba primero el monto total de la compra.';
  if (!repartirEnCuotas(monto, cuotas).length) return 'El monto es muy pequeño para ese número de cuotas.';
  return null;
}
