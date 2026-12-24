import { randomUUID } from 'node:crypto';
import { laFechaMayor } from './fecha-mayor.js';
import type { Cobro } from './cobro.js';

/** Una línea vigente de una devolución que salió del saldo a favor de un recibo. Dinero en centavos. */
export interface LineaDevuelta {
  lineaId: string;
  devolucionId: string;
  cobroId: string;
  /** El número de la devolución, `12/2026`. */
  numero: string;
  fecha: string;
  medio: string;
  montoCentavos: number;
}

/** El cargo que nace al rechazar el cheque del que ya se había devuelto dinero (CXC-5d): no es una venta. */
export interface CargoPorDevolucion {
  id: string;
  devolucionId: string;
  devolucionDeSaldoId: string;
  cobroId: string;
  clienteId: string;
  tipo: 'devolucion_por_cobrar' | 'devolucion_por_cobrar_de_control';
  numero: string;
  /** La emisión y el vencimiento: la mayor entre la del rechazo y la de la devolución. */
  fecha: string;
  montoCentavos: number;
  recibo: string;
}

type ReciboRechazado = Pick<Cobro, 'id' | 'clienteId' | 'claseDeRecibo' | 'numeroImpreso' | 'numero'>;

/** Uno por cada línea devuelta del recibo; toma su clase para que el cliente pague todo con un solo recibo. */
export function cargosPorLoDevuelto(
  recibos: readonly ReciboRechazado[],
  lineas: readonly LineaDevuelta[],
  fechaDelRechazo: string,
): CargoPorDevolucion[] {
  return lineas.flatMap((linea) => {
    const recibo = recibos.find(({ id }) => id === linea.cobroId);
    return recibo ? [cargoDe(recibo, linea, fechaDelRechazo)] : [];
  });
}

function cargoDe(recibo: ReciboRechazado, linea: LineaDevuelta, fechaDelRechazo: string): CargoPorDevolucion {
  const deControl = recibo.claseDeRecibo === 'pago_de_control';
  return {
    id: randomUUID(),
    devolucionId: linea.devolucionId,
    devolucionDeSaldoId: linea.lineaId,
    cobroId: recibo.id,
    clienteId: recibo.clienteId,
    tipo: deControl ? 'devolucion_por_cobrar_de_control' : 'devolucion_por_cobrar',
    numero: linea.numero,
    fecha: laFechaMayor(fechaDelRechazo, linea.fecha),
    montoCentavos: linea.montoCentavos,
    recibo: recibo.numeroImpreso ?? String(recibo.numero),
  };
}
