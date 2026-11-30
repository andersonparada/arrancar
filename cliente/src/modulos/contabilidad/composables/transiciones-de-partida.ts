import { apiPartidas } from '../servicios/partidas.api';

/** Un cambio de estado que se confirma con un resumen de lo que va a pasar. */
export interface Transicion {
  titulo: string;
  mensaje: (nombre: string) => string;
  llamar: (id: string) => Promise<unknown>;
  exito: string;
}

export const TRANSICIONES = {
  contabilizar: {
    titulo: 'Contabilizar',
    mensaje: (nombre) => `${nombre} recibirá su número y ya no se podrá editar: solo anular o reversar.`,
    llamar: (id) => apiPartidas.contabilizar(id),
    exito: 'La partida quedó contabilizada.',
  },
  aprobar: {
    titulo: 'Aprobar y contabilizar',
    mensaje: (nombre) => `${nombre} se contabiliza con su número y ya no se podrá editar.`,
    llamar: (id) => apiPartidas.aprobar(id),
    exito: 'La partida quedó aprobada y contabilizada.',
  },
  enviar: {
    titulo: 'Enviar a aprobar',
    mensaje: (nombre) => `${nombre} queda esperando a quien la apruebe y ya no se podrá editar.`,
    llamar: (id) => apiPartidas.enviar(id),
    exito: 'La partida se envió a aprobar.',
  },
  devolver: {
    titulo: 'Devolver a borrador',
    mensaje: (nombre) => `${nombre} vuelve a borrador para que quien la escribió la corrija.`,
    llamar: (id) => apiPartidas.devolver(id),
    exito: 'La partida volvió a borrador.',
  },
} satisfies Record<string, Transicion>;

export type ClaveDeTransicion = keyof typeof TRANSICIONES;
