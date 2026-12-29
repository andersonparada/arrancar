import type { DatosDeAnticipo } from './anticipos.js';
import type { ClaseDeRecibo } from './clases-de-recibo.js';
import type { FormaQueSeRegistra, MedioDeCobro } from './medios-del-cobro.js';

export type EstadoDeCobro = 'vigente' | 'anulado' | 'rechazado';

/** Todas las formas que guarda la tabla; este paso registra las de `FormaQueSeRegistra`. */
export type FormaDeCobro =
  FormaQueSeRegistra | 'cuenta_de_apertura' | 'saldo_inicial' | 'tarjeta' | 'caja' | 'compensacion';

/** Las formas con que se guarda un cobro nuevo: las de oficina y el pago recibido en caja. */
export type FormaDeCobroNuevo = FormaQueSeRegistra | 'caja';

/** El rechazo del cheque de un cobro; `movimientoId` es el débito de Bancos, si lo hubo. */
export interface RechazoDeCobro {
  fecha: string;
  motivo: string;
  movimientoId: string | null;
}

/** Un cobro a un cliente: el dinero que entregó, con su recibo numerado. Dinero en centavos. */
export interface Cobro {
  id: string;
  clienteId: string;
  /** Nula solo en los cobros internos (saldo inicial y cuenta de apertura). */
  numeracionId: string | null;
  numero: number;
  anioDeNumero: number;
  /** El número tal como se imprimió, con su prefijo (`RC-000123`). */
  numeroImpreso: string | null;
  forma: FormaDeCobro;
  medio: MedioDeCobro | null;
  fecha: string;
  montoCentavos: number;
  movimientoId: string | null;
  referencia: string | null;
  bancoDelCheque: string | null;
  estado: EstadoDeCobro;
  anticipo: DatosDeAnticipo | null;
  /** El depósito de efectivo que lo ligó; nulo si está pendiente de depositar (solo el efectivo directo). */
  depositoDeEfectivoId: string | null;
  claseDeRecibo: ClaseDeRecibo;
  /** Une los recibos de un mismo pago de dos clases. */
  grupoDePagoId: string | null;
  /** La venta de la que nació el recibo; nula o ausente en los demás cobros. */
  ventaId?: string | null;
  /** La deuda de su clase antes y después de este recibo, como foto para reimprimirlo; nula en cobros viejos. */
  saldoAnteriorCentavos: number | null;
  saldoNuevoCentavos: number | null;
  /** Solo un cobro con estado `rechazado`. */
  rechazo: RechazoDeCobro | null;
}

/** Lo que se guarda de un cobro nuevo: todo lo anterior, con su id ya decidido y sin estado. */
export type CobroNuevo = Omit<
  Cobro,
  'estado' | 'numeracionId' | 'numeroImpreso' | 'forma' | 'depositoDeEfectivoId' | 'rechazo'
> & {
  numeracionId: string;
  numeroImpreso: string;
  forma: FormaDeCobroNuevo;
  /** La venta de la que nace el recibo (su pago inicial o su anticipo). */
  ventaId?: string;
  /** De un cobro de «Cobrar»: su clave y la huella de lo pedido, para que un reintento no cree otro recibo. */
  claveDeIdempotencia?: string;
  hashDelContenido?: string;
  /** Solo el dinero recibido en una caja: el movimiento (abono) o el pago de la venta del que nace. */
  caja?: { cajaId: string; movimientoDeCajaId: string } | { cajaId: string; pagoDeVentaId: string };
};

/** Lo que se guarda al dar por cobrado un saldo inicial sin dinero: sin recibo numerado para el cliente y con su motivo. */
export type CobroDeApertura = Omit<CobroNuevo, 'numeracionId' | 'numeroImpreso' | 'forma' | 'caja'> & {
  numeracionId: null;
  numeroImpreso: null;
  forma: 'cuenta_de_apertura';
  motivo: string;
};

/** La mitad por cobrar de una compensación: sin dinero ni recibo; la referencia es el número de la compensación. */
export type CobroDeCompensacion = Omit<CobroNuevo, 'numeracionId' | 'numeroImpreso' | 'forma' | 'caja'> & {
  numeracionId: null;
  numeroImpreso: null;
  forma: 'compensacion';
};

/** Lo que un cobro rebaja de un cargo. */
export interface AplicacionDelCobro {
  id: string;
  cargoId: string;
  montoCentavos: number;
  vigente: boolean;
}

/** Una retención que el cobro descontó de un cargo. */
export interface RetencionDelCobro {
  id: string;
  cargoId: string;
  retencionRecibidaId: string;
  montoCentavos: number;
  vigente: boolean;
}
