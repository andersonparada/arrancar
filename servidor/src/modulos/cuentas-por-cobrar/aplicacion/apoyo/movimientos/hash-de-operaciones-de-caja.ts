import { createHash } from 'node:crypto';
import type { SolicitudDeMovimiento } from '../../dto/movimiento.dto.js';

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

/**
 * La huella de lo pedido al registrar un movimiento, sin la clave ni la autorización: con la misma clave, un contenido
 * distinto no es un reintento.
 */
export function hashDelContenidoDelMovimiento(solicitud: SolicitudDeMovimiento): string {
  const { tipo, turnoId, medioId, monto, conceptoId, descripcion, referencia, fotoArchivoId, compra } = solicitud;
  const contenido = [tipo, turnoId, medioId, monto, conceptoId, descripcion, referencia, fotoArchivoId, compra];
  return createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
}
