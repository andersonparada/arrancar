import { createHash } from 'node:crypto';

/** Lo que identifica un retiro, un gasto o una compra para ligarle la autorización de otra persona. */
export interface OperacionDeMovimiento {
  accion: 'retiro' | 'gasto';
  cajaId: string;
  turnoId: string;
  medioId: string;
  montoEnCentavos: number;
}

const sha256 = (partes: readonly (string | number)[]): string =>
  createHash('sha256').update(partes.join('|')).digest('hex');

/**
 * El hash (sha-256 en hexadecimal) de `accion|cajaId|turnoId|medioId|montoEnCentavos` que debe llevar la solicitud de
 * autorización de un retiro, un gasto o una compra: la autorización sirve para esa operación y no para otra.
 */
export function hashDeMovimiento({ accion, cajaId, turnoId, medioId, montoEnCentavos }: OperacionDeMovimiento): string {
  return sha256([accion, cajaId, turnoId, medioId, montoEnCentavos]);
}

/** El hash de `anular_arqueo|cajaId|arqueoId` para la autorización de otra persona al anular un arqueo. */
export function hashDeAnulacionDeArqueo(cajaId: string, arqueoId: string): string {
  return sha256(['anular_arqueo', cajaId, arqueoId]);
}
