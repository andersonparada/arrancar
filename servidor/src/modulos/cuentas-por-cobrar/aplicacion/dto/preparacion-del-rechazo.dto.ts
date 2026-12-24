import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { LineaDevuelta } from '../../dominio/cobros/cargo-por-devolucion.js';

export interface DevolucionDelRechazoDto {
  numero: string;
  fecha: string;
  medio: string;
  monto: string;
}

/** Una fila por devolución, con lo que de ella salió de los recibos del cheque. */
export function devolucionesDelRechazo(lineas: readonly LineaDevuelta[]): DevolucionDelRechazoDto[] {
  const porDevolucion = new Map<string, LineaDevuelta>();
  for (const linea of lineas) {
    const antes = porDevolucion.get(linea.devolucionId)?.montoCentavos ?? 0;
    porDevolucion.set(linea.devolucionId, { ...linea, montoCentavos: antes + linea.montoCentavos });
  }
  return [...porDevolucion.values()].map(({ numero, fecha, medio, montoCentavos }) => ({
    numero,
    fecha,
    medio,
    monto: deCentavos(montoCentavos),
  }));
}
