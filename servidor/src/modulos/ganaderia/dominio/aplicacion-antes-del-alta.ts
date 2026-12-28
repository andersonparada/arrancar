import { EventoFueraDeLaVida } from './vida-del-animal.js';

/** Cómo anotar la medicina puesta antes del alta; la bodega solo se nombra con Inventarios activo. */
const salida = (fechaQueSeUsa: string, conBodega: boolean): string =>
  `use ${fechaQueSeUsa}, escriba en los días de retiro los que faltaban ese día y ponga en el motivo la fecha real.` +
  (conBodega ? ' No la descuente de la bodega.' : '');

export const mensajeDeLoteSinCabezas = (conBodega: boolean): string =>
  `El lote no tenía cabezas ese día. Si la puso antes de anotarlas, ${salida('la fecha de su entrada', conBodega)}`;

/** @throws EventoFueraDeLaVida si la aplicación es anterior al alta del animal. */
export function exigirAplicacionDesdeElAlta(
  fecha: string,
  { fechaDeAlta, conBodega }: { fechaDeAlta: string; conBodega: boolean },
): void {
  if (fecha >= fechaDeAlta) return;
  throw new EventoFueraDeLaVida(
    `La aplicación no puede ser anterior al alta del animal. Si la puso antes, ${salida('la fecha del alta', conBodega)}`,
  );
}
