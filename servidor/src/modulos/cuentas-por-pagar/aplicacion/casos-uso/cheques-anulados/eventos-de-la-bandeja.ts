import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ChequeAnulado, DecisionDeCheque } from '../../../dominio/decision-de-cheque-anulado.js';
import {
  ChequeDeAperturaAnuladoDecidido,
  ChequeDeAperturaAnuladoDeshecho,
  type DatosDeChequeAnuladoDecidido,
} from '../../../dominio/eventos-de-cheques-anulados.js';

function datosDelEvento(
  operador: Operador,
  decision: DecisionDeCheque,
  cheque: ChequeAnulado,
): DatosDeChequeAnuladoDecidido {
  return {
    empresaId: operador.empresaId,
    cuentaId: operador.cuentaId,
    usuarioId: operador.usuarioId,
    movimientoId: decision.movimientoId,
    inversoId: decision.inversoId,
    decision: decision.decision,
    causa: decision.causaDeDescarte,
    proveedorId: decision.proveedorId,
    naturaleza: decision.naturaleza,
    documentoId: decision.documentoId,
    fecha: decision.fecha,
    montoCentavos: cheque.montoCentavos,
    medio: decision.medioDePago,
    movimientoDePagoId: decision.movimientoDePagoId,
    moduloDelPago: decision.moduloDelPago,
    documentoDelPagoId: decision.documentoDelPagoId,
  };
}

export const eventoDeDecision = (operador: Operador, decision: DecisionDeCheque, cheque: ChequeAnulado) =>
  new ChequeDeAperturaAnuladoDecidido(datosDelEvento(operador, decision, cheque));

export const eventoDeDeshacer = (operador: Operador, decision: DecisionDeCheque, cheque: ChequeAnulado) =>
  new ChequeDeAperturaAnuladoDeshecho({
    ...datosDelEvento(operador, decision, cheque),
    motivo: decision.motivoDeDeshacer ?? '',
  });
