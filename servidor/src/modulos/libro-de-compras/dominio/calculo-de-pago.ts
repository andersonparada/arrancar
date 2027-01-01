import {
  FaltaElTipoDePersona,
  FaltaQuienPagaLaRetencion,
  FechaDePagoFutura,
  NoHayNadaQuePagar,
  PagoEnOtraMonedaOtroDia,
  RetencionQueNoExiste,
} from './errores-de-pagos.js';
import type { SentidoDelPago, TratoDeLaRetencion } from './pago-de-documento.js';
import type { ImpuestoRetenido } from './retencion-propuesta.js';
import type { DatosDelPago } from './solicitud-de-pago.js';

/** Lo que hace falta saber de un documento del destino propio para anotarle un pago. Dinero en centavos. */
export interface DocumentoPagable {
  id: string;
  proveedorId: string;
  nombreEmisor: string;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  moneda: string;
  anulado: boolean;
  periodo: string;
  total: number;
  /** El total menos las notas de crédito: lo que cuenta para la bancarización. */
  totalConNotas: number;
  /** Positivo se debe; negativo, el proveedor debe. */
  saldo: number;
  retenciones: Partial<Record<ImpuestoRetenido, number>>;
}

export interface MontoDelPago {
  monto: number;
  retencionNoPracticada: number;
  tratoDeLaRetencion: TratoDeLaRetencion | null;
}

export interface ContextoDelPago {
  hoy: string;
  tipoDePersona: 'individual' | 'juridica' | null;
}

/** El día de un pago que no lo dice: el de la factura; el de una devolución, hoy. */
export function fechaPropiaDelPago(
  documento: Pick<DocumentoPagable, 'fechaEmision'>,
  { sentido, datos, hoy }: { sentido: SentidoDelPago; datos: Pick<DatosDelPago, 'fecha'>; hoy: string },
): string {
  return datos.fecha ?? (sentido === 'devolucion' ? hoy : documento.fechaEmision);
}

/** La fecha no es futura; en otra moneda solo se paga el día de la emisión o queda «No sé todavía». */
export function exigirPagoPosible(documento: DocumentoPagable, datos: DatosDelPago, contexto: ContextoDelPago): string {
  const fecha = datos.fecha ?? documento.fechaEmision;
  if (fecha > contexto.hoy) throw new FechaDePagoFutura();
  const otroDia = documento.moneda !== 'GTQ' && fecha !== documento.fechaEmision;
  if (otroDia && datos.forma !== 'por_aclarar') throw new PagoEnOtraMonedaOtroDia();
  if (datos.forma === 'propietario' && contexto.tipoDePersona === null) throw new FaltaElTipoDePersona();
  return fecha;
}

/**
 * Lo que se le entregó al proveedor: lo que falta por pagar más las retenciones que no se practicaron, que exigen decir
 * quién las paga.
 */
export function montoDelPago(documento: DocumentoPagable, datos: DatosDelPago): MontoDelPago {
  if (documento.anulado || documento.saldo <= 0) throw new NoHayNadaQuePagar();
  return conLoNoRetenido(documento, datos, documento.saldo);
}

/**
 * Corregir un pago no cambia lo que se entregó (una nota posterior no lo toca): solo cambia con las retenciones que se
 * digan ahora como no practicadas.
 */
export function montoCorregido(documento: DocumentoPagable, original: MontoDelPago, datos: DatosDelPago): MontoDelPago {
  return conLoNoRetenido(documento, datos, original.monto - original.retencionNoPracticada);
}

function conLoNoRetenido(documento: DocumentoPagable, datos: DatosDelPago, sinRetenciones: number): MontoDelPago {
  const noPracticada = [...new Set(datos.sinRetener)].reduce((suma, impuesto) => {
    const retenido = documento.retenciones[impuesto] ?? 0;
    if (retenido <= 0) throw new RetencionQueNoExiste();
    return suma + retenido;
  }, 0);
  if (noPracticada === 0) return { monto: sinRetenciones, retencionNoPracticada: 0, tratoDeLaRetencion: null };
  if (datos.tratoDeLaRetencion === null) throw new FaltaQuienPagaLaRetencion();
  return {
    monto: sinRetenciones + noPracticada,
    retencionNoPracticada: noPracticada,
    tratoDeLaRetencion: datos.tratoDeLaRetencion,
  };
}

export type SituacionDePago = 'pagada' | 'sin_pagar' | 'por_aclarar' | 'le_deben';

export function situacionDePago({ saldo, porAclarar }: { saldo: number; porAclarar: boolean }): SituacionDePago {
  if (porAclarar) return 'por_aclarar';
  if (saldo < 0) return 'le_deben';
  return saldo > 0 ? 'sin_pagar' : 'pagada';
}
