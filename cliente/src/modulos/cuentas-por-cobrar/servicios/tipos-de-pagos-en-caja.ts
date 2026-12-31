import type { AnticipoSolicitado, ReciboDeCobro } from './tipos-de-cobros';

/** `cobro`: abona documentos fiscales (recibo de cobro). `pago_de_control`: comprobantes de control (recibo de pago). */
export type ClaseDeRecibo = 'cobro' | 'pago_de_control';

export interface TurnoParaCobrar {
  turnoId: string;
  cajaId: string;
  caja: string;
  numero: number;
}

export interface MedioParaCobrar {
  id: string;
  nombre: string;
  medio: 'efectivo' | 'cheque' | 'transferencia' | 'tarjeta';
  pideReferencia: boolean;
}

export interface OpcionesDePagoEnCaja {
  turnos: TurnoParaCobrar[];
  medios: MedioParaCobrar[];
  /** La clase de recibo que viene marcada en un anticipo; nula si la empresa vende de las dos o de ninguna. */
  claseSugerida?: ClaseDeRecibo | null;
}

/** Lo mínimo para reconocer a un cliente en la caja: su nombre y el final de su NIT. */
export interface ClienteDeCaja {
  id: string;
  nombre: string;
  identificador: string | null;
  /** Sin NIT ni DPI. */
  sinIdentificacion?: boolean;
}

export interface CargoPendiente {
  id: string;
  clase: 'formal' | 'control';
  documento: string;
  fecha: string;
  vencimiento: string | null;
  saldo: string;
  vencido: boolean;
}

export interface DeudaDelCliente {
  clienteId: string;
  clienteNombre: string;
  saldo: string;
  cargos: CargoPendiente[];
}

export interface SolicitudDePago {
  turnoId: string;
  clienteId: string;
  medioId: string;
  monto: string;
  referencia?: string;
  bancoDelCheque?: string;
  aplicaciones: { cargoId: string; monto: string }[];
  claseDelSaldoAFavor?: ClaseDeRecibo;
  anticipo?: AnticipoSolicitado;
}

/** Los recibos de un pago (uno o dos) y los avisos que no bloquearon su registro. */
export interface PagoEnCaja {
  recibos: ReciboDeCobro[];
  avisos: string[];
}

/** Lo que el servidor dice antes de anular un recibo, para no adivinarlo. */
export interface DatosParaAnularRecibo {
  cajaId: string;
  /** Lo que suman los recibos vigentes del pago. */
  monto: string;
  turnoCerrado: boolean;
  turnoAbiertoId: string | null;
  /** Quien debe aceptar la salida de su turno, si no es quien anula. */
  responsable: { id: string; nombre: string } | null;
  /** Lo que sale de cada medio si el turno del pago ya se cerró. */
  salidas: { medioId: string; esEfectivo: boolean; monto: string }[];
  impedimento: 'de_una_venta' | 'ya_anulado' | 'cheque_rechazado' | 'sin_caja' | null;
}

export interface AnulacionDeRecibo {
  referencia?: string | null;
  autorizacionDeDevolucionId?: string | null;
  motivo: string;
  autorizacionId: string;
  /** El turno abierto de donde sale el dinero; solo si el del pago ya se cerró. */
  turnoId: string | null;
}
