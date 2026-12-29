/** Por qué no avanza sola una anulación pedida al certificador. Sin base ni red. */
import type { SolicitudDelDocumento } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';

export interface AtascoDeLaAnulacion {
  explicacion: string;
  anuladaEnLaSat: boolean;
}

const DETENIDA =
  'La anulación se pidió, pero la conexión con el certificador está detenida: hay que reanudarla en Mi certificador.';
const EN_REVISION = 'No se sabe si la SAT anuló la factura: quien resuelve las facturas la tiene que revisar.';
const SIN_REGISTRAR =
  'La SAT ya anuló la factura, pero falta registrarla: la tiene que ver quien resuelve las facturas.';

/** `null` si sigue su camino: se está enviando o esperando respuesta. */
export function atascoDeLaAnulacion(solicitud: SolicitudDelDocumento | null): AtascoDeLaAnulacion | null {
  if (!solicitud) return null;
  const { estado, errorDeEntrega, conexionDetenida } = solicitud;
  if (estado === 'certificada' && errorDeEntrega !== null) {
    return { explicacion: `${SIN_REGISTRAR} ${errorDeEntrega}`, anuladaEnLaSat: true };
  }
  if (estado === 'en_revision') return { explicacion: EN_REVISION, anuladaEnLaSat: false };
  const detenida = conexionDetenida && (estado === 'pendiente' || estado === 'incierta');
  return detenida ? { explicacion: DETENIDA, anuladaEnLaSat: false } : null;
}
