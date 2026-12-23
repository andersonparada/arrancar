import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Cobro } from '../../../dominio/cobros/cobro.js';
import type { CobroConDetalleDto, RetencionDeFichaDto } from '../../dto/cobro.dto.js';

function avisosDeRetenciones(retenciones: readonly RetencionDeFichaDto[]): string[] {
  const vigentes = retenciones.filter(({ vigente }) => vigente);
  const sinConstancia = vigentes.some(({ constancia }) => constancia === null);
  const conConstancia = vigentes.filter(({ constancia }) => constancia !== null);
  const avisos: string[] = [];
  if (sinConstancia) {
    avisos.push(
      'Las retenciones se mantienen: el cliente debe solo el neto. Si no le va a retener, quítelas en la ficha de este recibo.',
    );
  }
  if (conConstancia.length > 0) {
    const retenido = conConstancia.reduce((suma, { monto }) => suma + aCentavos(monto), 0);
    avisos.push(`El cliente ya le retuvo Q${deCentavos(retenido)}: debe solo el neto.`);
  }
  return avisos;
}

/** Lo que conviene saber después de rechazar un cheque; nada de esto bloquea. */
export function avisosDelRechazo(recibos: readonly Cobro[], detalle: CobroConDetalleDto): string[] {
  const avisos: string[] = [];
  if (recibos.length > 1) {
    const numeros = recibos.map(({ numeroImpreso }) => numeroImpreso).join(', ');
    avisos.push(`El cheque cubría ${recibos.length} recibos y se rechazaron todos: ${numeros}.`);
  }
  avisos.push(...avisosDeRetenciones(detalle.retenciones));
  if (detalle.rechazo?.movimientoId === null) avisos.push('No se registró ningún débito en Bancos.');
  return avisos;
}
