import { deCentavos } from '../../core/compartido/dominio/centavos.js';

/** Lo que el usuario está por hacer cuando ve el aviso. */
export type AntesDe = 'cerrar la carga' | 'armar la apertura';

const salida = (antesDe: AntesDe, vigentes: string) =>
  `Si ${vigentes}, pida a soporte que lo active antes de ${antesDe}; si no, consulte al contador.`;

/** Lo que se avisa de un módulo apagado cuya apertura se canceló: al armar otra vez, sus saldos no entrarán. */
export function avisoDeAperturaCancelada(antesDe: AntesDe): string {
  return (
    'el módulo está apagado y su apertura se canceló. No se volverá a armar y sus saldos no quedarán en la ' +
    `contabilidad. ${salida(antesDe, 'siguen vigentes')}`
  );
}

/** El módulo apagado que no tuvo apertura: solo lo registrado tarde, que se anuló al cancelar. */
export function avisoDeRegistrosTardios(antesDe: AntesDe): string {
  return (
    'el módulo está apagado. Lo que se registró tarde, con fecha anterior al inicio de la contabilidad, se anuló al ' +
    `cancelar la apertura y esos saldos no quedarán en la contabilidad. ${salida(antesDe, 'siguen vigentes')}`
  );
}

/** Las compras tardías con líneas cuyo costo recoge en la apertura un módulo que está apagado. */
export function avisoDeCompraTardia(centavos: number, antesDe: AntesDe): string {
  return (
    'el módulo está apagado y hay compras anteriores al inicio de la contabilidad, registradas tarde, con líneas ' +
    `suyas por Q ${deCentavos(centavos)}. Ese monto no quedará en la apertura. ${salida(antesDe, 'sigue vigente')}`
  );
}
