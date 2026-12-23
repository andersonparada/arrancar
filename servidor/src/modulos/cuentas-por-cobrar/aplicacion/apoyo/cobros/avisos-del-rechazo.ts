import type { Cobro } from '../../../dominio/cobros/cobro.js';
import type { CobroConDetalleDto } from '../../dto/cobro.dto.js';

/** Lo que conviene saber después de rechazar un cheque; nada de esto bloquea. */
export function avisosDelRechazo(recibos: readonly Cobro[], detalle: CobroConDetalleDto): string[] {
  const avisos: string[] = [];
  if (recibos.length > 1) {
    const numeros = recibos.map(({ numeroImpreso }) => numeroImpreso).join(', ');
    avisos.push(`El cheque cubría ${recibos.length} recibos y se rechazaron todos: ${numeros}.`);
  }
  if (detalle.retenciones.some(({ vigente }) => vigente)) {
    avisos.push('Las retenciones del recibo se mantienen: el cliente debe solo el neto.');
  }
  if (detalle.rechazo?.movimientoId === null) avisos.push('No se registró ningún débito en Bancos.');
  return avisos;
}
