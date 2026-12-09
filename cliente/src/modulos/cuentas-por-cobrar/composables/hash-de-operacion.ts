import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';

/** El sha-256 en hexadecimal de un texto. Necesita una conexión segura (https) o localhost. */
export async function sha256Hex(texto: string): Promise<string> {
  const huella = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(huella)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Lo que identifica un retiro o un gasto para ligarle la autorización de otra persona. */
export interface OperacionDeMovimiento {
  accion: 'retiro' | 'gasto';
  cajaId: string;
  turnoId: string;
  medioId: string;
  monto: string;
}

/** `accion|cajaId|turnoId|medioId|centavos`: el mismo texto que calcula el servidor al consumir la autorización. */
export function hashDeMovimiento({ accion, cajaId, turnoId, medioId, monto }: OperacionDeMovimiento): Promise<string> {
  return sha256Hex([accion, cajaId, turnoId, medioId, aCentavos(monto) ?? 0].join('|'));
}

/** `anular_arqueo|cajaId|arqueoId`. */
export const hashDeAnulacionDeArqueo = (cajaId: string, arqueoId: string): Promise<string> =>
  sha256Hex(['anular_arqueo', cajaId, arqueoId].join('|'));

/** La acción que se autoriza: el retiro y el gasto; los demás tipos no la piden. */
export const accionDelMovimiento = (tipo: string): 'retiro' | 'gasto' => (tipo === 'retiro' ? 'retiro' : 'gasto');
