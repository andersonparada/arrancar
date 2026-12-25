import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiCobros } from '../../servicios/cobros.api';
import type { CobroDirectoPorAutorizar } from '../../servicios/tipos-de-cobro-directo';
import type { CobroConDetalle, SolicitudDeCobro } from '../../servicios/tipos-de-cobros';
import type { SegundaPersona } from '../saldos/usar-segunda-persona';
import { conAutorizacion } from '../usar-autorizacion';

/** Lo que autoriza otra persona: exactamente lo que se va a registrar. */
export function cobroPorAutorizar(solicitud: SolicitudDeCobro): CobroDirectoPorAutorizar {
  const { clienteId, monto = '', medio, fecha, referencia, bancoDelCheque, aplicaciones } = solicitud;
  return { clienteId, monto, medio: medio!, fecha, referencia, bancoDelCheque, documentos: aplicaciones };
}

/**
 * Registra el cobro; si el servidor responde que un cobro directo pasa del tope (no guardó nada), pide ahí mismo la
 * autorización de otra persona y reenvía el mismo cobro, con su misma clave.
 */
export function enviarCobro(
  solicitud: SolicitudDeCobro,
  segunda: SegundaPersona,
  cliente: string,
): Promise<CobroConDetalle> {
  const { monto } = solicitud;
  return conAutorizacion(
    (autorizacionId) => apiCobros.registrar(autorizacionId ? { ...solicitud, autorizacionId } : solicitud),
    () =>
      segunda.pedir({
        accion: 'cobro_directo_sobre_tope',
        puedeSerUsted: true,
        monto: null,
        cobroDirecto: cobroPorAutorizar(solicitud),
        resumen: `anotar un cobro sin caja ni banco de ${formatearMonto(monto ?? '0')} de ${cliente}`,
      }),
  );
}
