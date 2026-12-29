/** El texto del aviso general, sin Vue. */
import type { AvisoDeFacturas } from '../servicios/solicitudes.api';

const QUE_REVISAR: Record<AvisoDeFacturas['causa'], string> = {
  credencial: 'Revise la clave de su certificador.',
  nit: 'El NIT de la empresa no es el de la conexión con su certificador.',
  restauracion: 'Se restauró una copia de la base: cruce con la SAT lo emitido y reanude la conexión.',
  a_mano: 'La conexión con su certificador está detenida.',
  demora: 'Revise su internet y que su certificador esté funcionando.',
  revision: 'No se resuelven solas.',
};

const porRevisarEnPalabras = (cuantas: number) =>
  cuantas === 1 ? '1 factura que alguien tiene que revisar' : `${cuantas} facturas que alguien tiene que revisar`;

export function fraseDelAviso({ causa, porRevisar }: AvisoDeFacturas, desde: string): string {
  // Una hora como «9:10 a. m.» ya trae su punto.
  const punto = desde.endsWith('.') ? '' : '.';
  if (causa === 'revision') {
    return `Hay ${porRevisarEnPalabras(porRevisar)}, desde el ${desde}${punto} ${QUE_REVISAR[causa]}`;
  }
  return `Sus facturas no están saliendo desde el ${desde}${punto} ${QUE_REVISAR[causa]}`;
}

/** Con otra causa al frente, además se dice lo que espera una revisión. */
export function fraseDeRevision({ causa, porRevisar }: AvisoDeFacturas): string | null {
  if (causa === 'revision' || porRevisar === 0) return null;
  return `Además hay ${porRevisarEnPalabras(porRevisar)}.`;
}

export function fraseDePendientes({ causa, pendientes }: AvisoDeFacturas): string | null {
  // Si el aviso es solo de revisión, lo pendiente va a su ritmo: no se alarma con ello.
  if (causa === 'revision' || pendientes === 0) return null;
  return pendientes === 1 ? 'Hay 1 sin certificar.' : `Hay ${pendientes} sin certificar.`;
}

/** Con una detención, además, se ofrece ir a la conexión. */
export const seArreglaEnLaConexion = ({ causa }: AvisoDeFacturas): boolean =>
  causa !== 'demora' && causa !== 'revision';
