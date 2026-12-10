import type { ConversionDeMovimiento } from '../../../dominio/conversion-de-movimiento.js';
import type { PatasDeTransferencia } from '../../../dominio/patas-de-transferencia.js';
import type { ConceptosDeLasNotas } from '../../conceptos-de-transferencia.js';
import type { SolicitudDeTransferencia } from '../../dto/transferencia.dto.js';

/** Lo que cambia entre las dos notas de una transferencia. */
export interface DatosPropiosDeLaNota {
  tipo: 'debito' | 'credito';
  conceptoId: string;
  cuentaBancariaId: string;
  beneficiario: string;
  /** Lo que sale del origen o lo que entra al destino, en la moneda de su cuenta. */
  monto: string;
  conversion: ConversionDeMovimiento;
}

/** Lo que el usuario escribió de la transferencia, sin lo que solo sirve para convertir ni lo que ya resolvió la aprobación. */
export function datosDeLaTransferencia(solicitud: SolicitudDeTransferencia) {
  const {
    desdeSolicitud: _aprobada,
    montoDestino: _montoDestino,
    confirmarTipoAnterior: _confirmacion,
    confirmarDiferencia: _diferencia,
    ...datos
  } = solicitud;
  return datos;
}

/** La nota de origen: lo que sale, en la moneda de su cuenta. */
export const notaDeOrigen = (
  solicitud: SolicitudDeTransferencia,
  {
    conceptos,
    patas,
    nombreDestino,
  }: { conceptos: ConceptosDeLasNotas; patas: PatasDeTransferencia; nombreDestino: string },
): DatosPropiosDeLaNota => ({
  tipo: 'debito',
  conceptoId: conceptos.debito,
  cuentaBancariaId: solicitud.cuentaOrigenId,
  beneficiario: `Transferencia a ${nombreDestino}`,
  monto: solicitud.monto,
  conversion: patas.origen,
});

/** La nota de destino: lo que entra, en la moneda de su cuenta. */
export const notaDeDestino = (
  solicitud: SolicitudDeTransferencia,
  {
    conceptos,
    patas,
    nombreOrigen,
  }: { conceptos: ConceptosDeLasNotas; patas: PatasDeTransferencia; nombreOrigen: string },
): DatosPropiosDeLaNota => ({
  tipo: 'credito',
  conceptoId: conceptos.credito,
  cuentaBancariaId: solicitud.cuentaDestinoId,
  beneficiario: `Transferencia desde ${nombreOrigen}`,
  monto: patas.montoDestino,
  conversion: patas.destino,
});
