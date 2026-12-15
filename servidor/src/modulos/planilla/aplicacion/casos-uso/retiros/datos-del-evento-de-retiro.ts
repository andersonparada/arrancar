import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';

/** Lo que llevan en común los eventos de un retiro; `fecha` es la de la operación (apertura, liquidación o anulación). */
export function datosDelEventoDeRetiro(operador: Operador, retiro: RetiroDePlanilla, fecha: string) {
  return {
    empresaId: operador.empresaId,
    retiroId: retiro.id,
    numero: retiro.numero,
    anio: retiro.anio,
    fecha,
    movimientoId: retiro.movimientoId,
    montoCentavos: retiro.montoCentavos,
    sobranteCentavos: retiro.sobranteCentavos,
    faltanteCentavos: retiro.faltanteCentavos,
    destinoDelFaltante: retiro.destinoDelFaltante,
  };
}
