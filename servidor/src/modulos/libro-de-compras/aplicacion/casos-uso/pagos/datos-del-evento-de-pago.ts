import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDePagoDeCompra } from '../../../../core/contratos/libro-de-compras-pagos.contratos.js';
import type { DocumentoPagable } from '../../../dominio/calculo-de-pago.js';
import type { PagoDeDocumento } from '../../../dominio/pago-de-documento.js';
import type { MovimientoParaPagar } from '../../puertos/puertos-de-pagos.js';

interface Entrada {
  pago: PagoDeDocumento;
  documento: DocumentoPagable;
  movimiento: MovimientoParaPagar | null;
}

export function datosDelEvento(operador: Operador, { pago, documento, movimiento }: Entrada): DatosDePagoDeCompra {
  return {
    pagoId: pago.id,
    empresaId: operador.empresaId,
    documentoId: documento.id,
    proveedorId: documento.proveedorId,
    serie: documento.serie,
    numero: documento.numero,
    fechaDeEmision: documento.fechaEmision,
    sentido: pago.sentido,
    forma: pago.forma,
    fecha: pago.fecha,
    montoCentavos: pago.monto,
    retencionNoPracticadaCentavos: pago.retencionNoPracticada,
    tratoDeLaRetencion: pago.tratoDeLaRetencion,
    movimientoBancario: movimiento && {
      movimientoId: movimiento.movimientoId,
      conceptoId: movimiento.conceptoId,
      terceroId: movimiento.terceroId,
    },
    conDineroGuardado: pago.conDineroGuardado,
  };
}
