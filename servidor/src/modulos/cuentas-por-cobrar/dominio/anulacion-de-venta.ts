import type { ClaseDeCaja } from './caja.js';

/** Un pago vigente de la venta que se quiere anular. */
export interface PagoPorAnular {
  id: string;
  medioId: string;
  medio: string;
  esEfectivo: boolean;
  esCheque: boolean;
  montoCentavos: number;
  /** El día en que se recibió, `AAAA-MM-DD`. */
  dia: string;
  /** El estado del turno donde entró; nulo en la venta directa. */
  estadoDelTurno: 'abierto' | 'cerrado' | null;
  /** El número y el banco con que se anotó, para reconocer un cheque. */
  referencia?: string | null;
  bancoDelCheque?: string | null;
}

export interface VentaPorSuMomento {
  claseDeCaja: ClaseDeCaja;
  /** Se tomó como pedido: su turno de origen no decide nada, lo deciden sus pagos y el día de la entrega. */
  esPedido: boolean;
  fechaDeEntrega: string | null;
  estadoDelTurno: 'abierto' | 'cerrado' | null;
}

/**
 * Si anular la venta toca algo ya pasado y pide el permiso especial: en la venta directa, una entrega o un pago de otro
 * día; en un pedido, un pago de un turno cerrado o una entrega de otro día; en lo demás, su turno o un pago cerrados.
 */
export function esDelPasado(venta: VentaPorSuMomento, pagos: readonly PagoPorAnular[], hoy: string): boolean {
  const entregadaAntes = venta.fechaDeEntrega !== null && venta.fechaDeEntrega < hoy;
  if (venta.claseDeCaja === 'directa') return entregadaAntes || pagos.some((pago) => pago.dia < hoy);
  const conPagoCerrado = pagos.some((pago) => pago.estadoDelTurno === 'cerrado');
  if (venta.esPedido) return conPagoCerrado || entregadaAntes;
  return venta.estadoDelTurno === 'cerrado' || conPagoCerrado;
}

/** Los pagos cuyo dinero hay que devolver de un turno de hoy: los de turnos ya cerrados. */
export const pagosPorDevolver = (pagos: readonly PagoPorAnular[]): PagoPorAnular[] =>
  pagos.filter((pago) => pago.estadoDelTurno === 'cerrado');
