import { formatearNumeroDeComprobante } from '../comunes/numero-de-comprobante';
import type { SolicitudEnviada } from '../../servicios/solicitudes.api';

/** El aviso de éxito al enviar la solicitud: su número y cuántas personas deben aprobarla. */
export function textoDelEnvio(
  solicitud: Pick<SolicitudEnviada, 'numero' | 'anioDeNumero' | 'aprobacionesRequeridas'>,
): string {
  const numero = formatearNumeroDeComprobante(solicitud);
  const quienes =
    solicitud.aprobacionesRequeridas === 1
      ? 'una persona más'
      : `${solicitud.aprobacionesRequeridas} personas distintas de usted`;
  return `Solicitud ${numero} enviada. Falta la aprobación de ${quienes}; el pago se registra al aprobarla.`;
}
