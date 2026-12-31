import type { PropuestaDeEnlace } from '../servicios/enlaces.api';

export const YA_CAMBIO = 'Ese enlace ya no está propuesto: alguien lo cambió. Revise la lista.';

/** Lo que se lee antes de enlazar una propuesta. */
export function confirmacionDeEnlace({ llaveNombre, cuentaCodigo, cuentaNombre, advertencia }: PropuestaDeEnlace) {
  const frases = [
    `«${llaveNombre}» usará ${cuentaCodigo} ${cuentaNombre}.`,
    advertencia,
    'Lo ya contabilizado no cambia: se corrige con una partida manual.',
  ];
  return { titulo: 'Enlazar lo propuesto', mensaje: frases.filter(Boolean).join(' '), textoConfirmar: 'Enlazar' };
}

/** La propuesta sigue vigente si el servidor la vuelve a ofrecer igual. */
export const sigueEnLaLista = (propuesta: PropuestaDeEnlace, actuales: PropuestaDeEnlace[]): boolean =>
  actuales.some(({ llave, cuentaId }) => llave === propuesta.llave && cuentaId === propuesta.cuentaId);
