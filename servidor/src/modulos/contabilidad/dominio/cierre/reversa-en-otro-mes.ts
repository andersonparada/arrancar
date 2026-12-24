/** Una partida del mes que se quiere regenerar y el día de la reversa que tiene en otro mes. */
export interface ReversaAjena {
  numero: number;
  fechaDeLaReversa: string;
}

/** «febrero de 2027». */
export const nombreDelMes = (fecha: string): string =>
  new Date(`${fecha.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString('es-GT', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** Nombra la primera y cuántas más hay. */
export function mensajeDeReversaAjena(mes: string, [primera, ...otras]: readonly ReversaAjena[]): string {
  const demas = otras.length > 0 ? ` (y ${otras.length} ${otras.length === 1 ? 'partida más' : 'partidas más'})` : '';
  return (
    `No se puede regenerar ${mes}: la partida ${primera!.numero} tiene su reversa en ` +
    `${nombreDelMes(primera!.fechaDeLaReversa)}${demas}. Corrija el dato con una partida manual.`
  );
}
