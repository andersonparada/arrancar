import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiSolicitudes, type Solicitud } from '../../servicios/solicitudes.api';
import { usarBajaDeRegistro } from '../comunes/usar-baja-de-registro';
import { formatearNumeroDeComprobante } from '../comunes/numero-de-comprobante';
import { resumenDeAprobar, textoDeAprobada, type SolicitudConMoneda } from './detalles-de-solicitud';

const numeroDe = (solicitud: Solicitud): string => formatearNumeroDeComprobante(solicitud) ?? '';

/** Pide confirmar con el resumen de lo que pasará, aprueba y avisa; el error del servidor se muestra tal cual. */
async function aprobarConResumen(solicitud: SolicitudConMoneda, alTerminar: () => Promise<void>): Promise<void> {
  const avisos = usarAvisos();
  const confirmado = await avisos.confirmar({
    titulo: `Aprobar la solicitud ${numeroDe(solicitud)}`,
    mensaje: resumenDeAprobar(solicitud),
    textoConfirmar: 'Aprobar',
  });
  if (!confirmado) return;
  try {
    avisos.exito(textoDeAprobada(await apiSolicitudes.aprobar(solicitud.id)));
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo aprobar la solicitud.');
  }
  await alTerminar();
}

/**
 * Lo que se hace con una solicitud desde la bandeja: aprobar (con un resumen de lo que va a pasar), rechazar y
 * cancelar (piden el motivo) y registrar la referencia del banco. Todo recarga la bandeja al terminar.
 */
export function usarResolucionesDeSolicitud(alTerminar: () => Promise<void>) {
  const aprobar = (solicitud: SolicitudConMoneda) => aprobarConResumen(solicitud, alTerminar);

  const rechazo = usarBajaDeRegistro<Solicitud>({
    ejecutar: (solicitud, { motivo }) => apiSolicitudes.rechazar(solicitud.id, motivo),
    aviso: 'Solicitud rechazada. Quien la pidió verá el motivo.',
    alTerminar,
  });
  const cancelacion = usarBajaDeRegistro<Solicitud>({
    ejecutar: (solicitud, { motivo }) => apiSolicitudes.cancelar(solicitud.id, motivo),
    aviso: 'Solicitud cancelada.',
    alTerminar,
  });
  const referencia = usarBajaDeRegistro<Solicitud>({
    // En esta ventana lo escrito en «motivo» es la referencia del banco.
    ejecutar: (solicitud, { motivo }) => apiSolicitudes.registrarReferencia(solicitud.id, motivo),
    aviso: 'Referencia del banco registrada.',
    alTerminar,
  });

  return { aprobar, rechazo, cancelacion, referencia };
}
