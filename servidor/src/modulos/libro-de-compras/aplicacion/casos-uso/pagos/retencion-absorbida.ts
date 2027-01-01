import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoPagable } from '../../../dominio/calculo-de-pago.js';
import { RetencionAbsorbidaRevertida } from '../../../dominio/eventos-de-pago.js';
import type { PagoGuardado } from '../../puertos/puertos-de-pagos.js';

/** La factura anulada ya no deja la pérdida de la retención que la empresa absorbió en cada uno de estos pagos. */
export function reversionesDeLoAbsorbido(
  operador: Operador,
  { documento, pagos, fecha }: { documento: DocumentoPagable; pagos: readonly PagoGuardado[]; fecha: string },
): RetencionAbsorbidaRevertida[] {
  return pagos
    .filter((pago) => pago.tratoDeLaRetencion === 'absorbida')
    .map(
      (pago) =>
        new RetencionAbsorbidaRevertida({
          ...{ pagoId: pago.id, empresaId: operador.empresaId, documentoId: documento.id, fecha },
          proveedorId: documento.proveedorId,
          montoCentavos: pago.retencionNoPracticada,
        }),
    );
}
