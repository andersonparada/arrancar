import { createHash } from 'node:crypto';
import type { LineaPedida } from '../../../dominio/registro-de-pago.js';

/** Pagar a un proveedor con el dinero guardado de las ventas; el dinero como texto con dos decimales. */
export interface PeticionConLoGuardado {
  proveedorId: string;
  /** Hoy si falta. */
  fecha?: string | undefined;
  recibidoPor?: string | null | undefined;
  referencia?: string | null | undefined;
  observaciones?: string | null | undefined;
  /** Obligatorio con una fecha anterior a hoy. */
  motivo?: string | null | undefined;
  motivoSinBancarizar?: string | null | undefined;
  aplicaciones: Array<{ cargoId: string; monto: string }>;
  claveDeIdempotencia: string;
}

/** Con los permisos que la ruta leyó de la sesión. */
export interface PedidoConLoGuardado extends PeticionConLoGuardado {
  puedeSacarDeLoGuardado: boolean;
  puedeSinBancarizar: boolean;
}

/** La huella de lo que se pidió y de quién lo pidió: la misma clave solo vale para exactamente lo mismo. */
export function hashDelPedido(
  usuarioId: string,
  pedido: PeticionConLoGuardado,
  lineas: readonly LineaPedida[],
): string {
  const { proveedorId, fecha, recibidoPor, referencia, observaciones, motivo, motivoSinBancarizar } = pedido;
  const textos = [fecha, recibidoPor, referencia, observaciones, motivo, motivoSinBancarizar].map((t) => t ?? null);
  const ordenadas = lineas
    .map(({ cargoId, montoCentavos }) => [cargoId, montoCentavos] as const)
    .sort(([a], [b]) => a.localeCompare(b));
  const canonico = JSON.stringify([usuarioId, proveedorId, ...textos, ordenadas]);
  return createHash('sha256').update(canonico).digest('hex');
}
