/** Lo que se le dice a quien envió la factura de prueba, sin Vue. */
import type { Solicitud } from '../servicios/solicitudes.api';

export interface ResultadoDeLaPrueba {
  terminado: boolean;
  tono: 'espera' | 'bien' | 'mal';
  mensaje: string;
}

const ESPERA: ResultadoDeLaPrueba = {
  terminado: false,
  tono: 'espera',
  mensaje: 'Enviada. Esperando la respuesta del certificador…',
};

export function resultadoDeLaPrueba(solicitud: Solicitud | null): ResultadoDeLaPrueba {
  if (solicitud?.estado === 'certificada') {
    const { serie, numero } = solicitud;
    return {
      terminado: true,
      tono: 'bien',
      mensaje: `Funcionó: el certificador la certificó (serie ${serie}, número ${numero}).`,
    };
  }
  if (solicitud?.estado === 'rechazada') {
    return { terminado: true, tono: 'mal', mensaje: `La rechazó: ${solicitud.motivoDeRechazo ?? 'sin motivo'}` };
  }
  if (solicitud?.estado === 'en_revision') {
    return { terminado: true, tono: 'mal', mensaje: 'Quedó sin aclarar: revísela en «Facturas por certificar».' };
  }
  return ESPERA;
}
