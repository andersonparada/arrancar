import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ChequeAnulado, ChequePendiente, DecisionDeCheque } from '../../servicios/tipos-de-cheques-anulados';
import { CAUSAS, NATURALEZAS } from '../../textos-de-cheques-de-apertura';

/** Lo que identifica al cheque en cualquier tarjeta. */
function detallesDelCheque(cheque: ChequeAnulado): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Monto', valor: formatearMonto(cheque.monto) },
    { etiqueta: 'Fecha del cheque', valor: formatearFecha(cheque.fecha) },
    { etiqueta: 'Beneficiario', valor: cheque.beneficiario ?? 'Sin beneficiario' },
    { etiqueta: 'Anulado el', valor: formatearFecha(cheque.fechaDelInverso) },
  ];
}

export function detallesDelPendiente(cheque: ChequePendiente): DetalleDeRegistro[] {
  const pagos = cheque.pagosQueLoRefieren.map((p) => p.numero).join(', ');
  return [
    ...detallesDelCheque(cheque),
    ...(pagos ? [{ etiqueta: 'Lo refieren los pagos', valor: pagos, largo: true }] : []),
  ];
}

/** Qué se decidió, con quién y por qué: lo primero que quiere ver quien revisa. */
export function detallesDeLaDecision(decision: DecisionDeCheque): DetalleDeRegistro[] {
  const que =
    decision.decision === 'reconocida'
      ? 'Se debe: se creó la cuenta por pagar'
      : `Descartada: ${CAUSAS[decision.causaDeDescarte ?? 'no_se_debe'].toLowerCase()}`;
  return [
    { etiqueta: 'Decisión', valor: que, largo: true },
    ...(decision.proveedorNombre ? [{ etiqueta: 'Proveedor', valor: decision.proveedorNombre }] : []),
    ...(decision.naturaleza ? [{ etiqueta: 'Naturaleza', valor: NATURALEZAS[decision.naturaleza] }] : []),
    ...detallesDelCheque(decision.cheque).slice(0, 3),
    { etiqueta: 'Motivo', valor: decision.motivo, largo: true },
  ];
}
