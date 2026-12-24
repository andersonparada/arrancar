import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { CargoPorDevolucion } from '../../../dominio/cobros/cargo-por-devolucion.js';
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

export interface RechazoPorAvisar {
  recibos: readonly Cobro[];
  detalle: CobroConDetalleDto;
  /** Sin Bancos en la cuenta no se habla de un débito que no podía haber. */
  conBancos: boolean;
  /** Lo devuelto de este cheque que el cliente vuelve a deber. */
  cargos: readonly CargoPorDevolucion[];
}

/** Por si alguien registró una devolución con la ventana abierta, la respuesta dice lo que nació. */
function avisoDeLoDevuelto(cargos: readonly CargoPorDevolucion[]): string[] {
  if (cargos.length === 0) return [];
  const total = cargos.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  const nombres = cargos.map(({ numero, recibo }) => `Dinero devuelto ${numero} (recibo ${recibo})`).join(', ');
  return [`El cliente debe además Q${deCentavos(total)} que ya se le habían devuelto: ${nombres}.`];
}

/** Lo que conviene saber después de rechazar un cheque; nada de esto bloquea. */
export function avisosDelRechazo({ recibos, detalle, conBancos, cargos }: RechazoPorAvisar): string[] {
  const avisos: string[] = [];
  if (recibos.length > 1) {
    const numeros = recibos.map(({ numeroImpreso }) => numeroImpreso).join(', ');
    avisos.push(`El cheque cubría ${recibos.length} recibos y se rechazaron todos: ${numeros}.`);
  }
  avisos.push(...avisoDeLoDevuelto(cargos), ...avisosDeRetenciones(detalle.retenciones));
  if (conBancos && detalle.rechazo?.movimientoId === null) avisos.push('No se registró ningún débito en el banco.');
  return avisos;
}
