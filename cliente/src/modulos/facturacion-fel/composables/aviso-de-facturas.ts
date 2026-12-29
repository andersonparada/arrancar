/** El texto del aviso general, sin Vue. */
import type { AvisoDeFacturas } from '../servicios/solicitudes.api';

const QUE_REVISAR: Record<AvisoDeFacturas['causa'], string> = {
  credencial: 'Revise la clave de su certificador.',
  nit: 'El NIT de la empresa no es el de la conexión con su certificador.',
  restauracion: 'Se restauró una copia de la base: cruce con la SAT lo emitido y reanude la conexión.',
  a_mano: 'La conexión con su certificador está detenida.',
  demora: 'Revise su internet y que su certificador esté funcionando.',
};

export function fraseDelAviso({ causa }: AvisoDeFacturas, desde: string): string {
  // Una hora como «9:10 a. m.» ya trae su punto.
  const punto = desde.endsWith('.') ? '' : '.';
  return `Sus facturas no están saliendo desde el ${desde}${punto} ${QUE_REVISAR[causa]}`;
}

export function fraseDePendientes({ pendientes }: AvisoDeFacturas): string | null {
  if (pendientes === 0) return null;
  return pendientes === 1 ? 'Hay 1 sin certificar.' : `Hay ${pendientes} sin certificar.`;
}

/** Con una detención, además, se ofrece ir a la conexión. */
export const seArreglaEnLaConexion = ({ causa }: AvisoDeFacturas): boolean => causa !== 'demora';
