import { createHash } from 'node:crypto';
import type { PedidoDeNotaDeVenta } from '../../dto/nota-de-venta.dto.js';

/** Lo que se pidió, para saber si la misma clave de idempotencia trae otra cosa. */
export function huellaDeLaNota({
  ventaId,
  clase,
  conceptoDeIngresoId,
  monto,
  motivo,
  interes,
  lineaId,
}: PedidoDeNotaDeVenta) {
  const contenido = [ventaId, clase, conceptoDeIngresoId, monto, motivo, interes, lineaId ?? null];
  return createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
}
