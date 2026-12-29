import { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type {
  AplicacionDeCobroRegistrada,
  DestinoDelDineroAlRechazar,
  DestinoDelDineroDeUnCobro,
  RetencionDeCobroRegistrada,
} from '../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { Cobro } from './cobro.js';

export interface DatosDelCobroRegistrado {
  cobroId: string;
  empresaId: string;
  clienteId: string;
  forma: string;
  medio: string | null;
  fecha: string;
  montoCentavos: number;
  movimientoId: string | null;
  cuentaBancariaId: string | null;
  /** La venta de la que nace el recibo; ausente o nulo si es un cobro suelto. */
  ventaId?: string | null;
  destinoDelDinero: DestinoDelDineroDeUnCobro;
  aplicaciones: AplicacionDeCobroRegistrada[];
  retenciones: RetencionDeCobroRegistrada[];
  saldoAFavorCentavos: number;
  esAnticipo: boolean;
}

/** Un cobro quedó registrado (lo escucha Contabilidad, cuando exista). Se publica dentro de su transacción. */
export class CobroRegistrado extends EventoDominio<DatosDelCobroRegistrado> {
  readonly nombre = 'cuentas-por-cobrar.cobro_registrado';

  constructor(datos: DatosDelCobroRegistrado) {
    super(datos);
  }
}

const SE_QUEDA_EN_CAJA: readonly (string | null)[] = ['efectivo', 'cheque'];
/** Las formas en que no entra dinero nuevo. */
const SIN_DINERO: readonly string[] = ['solo_retenciones', 'cuenta_de_apertura', 'compensacion'];

/**
 * Dónde queda el dinero: lo depositado o transferido va a Bancos; el efectivo y los cheques cobrados sin caja esperan
 * en «Valores por depositar»; la tarjeta, en «Tarjeta por liquidar» (§24.10-L4). El efectivo y los cheques recibidos
 * en la caja siguen en ella hasta el depósito del turno.
 */
export function destinoDelDinero(cobro: Pick<Cobro, 'forma' | 'medio'>): DestinoDelDineroDeUnCobro {
  if (SIN_DINERO.includes(cobro.forma)) return 'sin_dinero';
  if (cobro.forma === 'caja' && SE_QUEDA_EN_CAJA.includes(cobro.medio)) return 'caja';
  if (cobro.forma !== 'directo' && cobro.forma !== 'caja') return 'banco';
  if (cobro.medio === 'tarjeta') return 'tarjeta_por_liquidar';
  return cobro.medio === 'transferencia' ? 'banco' : 'valores_por_depositar';
}

export interface DatosDelCobroRechazado {
  cobroId: string;
  empresaId: string;
  clienteId: string;
  forma: string;
  medio: string | null;
  /** La venta cuyo pago originó el recibo; nula en un cobro de oficina o de cartera. */
  ventaId: string | null;
  fechaDeRechazo: string;
  montoCentavos: number;
  /** El débito de Bancos; nulo si el banco no lo debitó o no hay Bancos. */
  movimientoDeRechazoId: string | null;
  /** Dónde estaba el dinero al rebotar: de ahí sale en el reverso. */
  destinoDelDinero: DestinoDelDineroAlRechazar;
  /** Lo que vuelve a deberse; las retenciones del cobro se quedan. */
  aplicaciones: AplicacionDeCobroRegistrada[];
  saldoAFavorCentavos: number;
  esAnticipo: boolean;
  /** Lo ya devuelto de este cheque que vuelve a deberse, con su cargo (CXC-5d). */
  devoluciones: Array<{ devolucionId: string; cargoId: string; fecha: string; montoCentavos: number }>;
}

/** El cheque de un cobro fue rechazado. Se publica dentro de su transacción. */
export class CobroRechazado extends EventoDominio<DatosDelCobroRechazado> {
  readonly nombre = 'cuentas-por-cobrar.cobro_rechazado';

  constructor(datos: DatosDelCobroRechazado) {
    super(datos);
  }
}

export interface DatosDeLaRetencionDesaplicada {
  empresaId: string;
  clienteId: string;
  cobroId: string;
  cargoId: string;
  retencionRecibidaId: string;
  montoCentavos: number;
  /** El día en que se quitó: desde él la factura vuelve a deber ese monto. */
  fecha: string;
  impuesto: 'iva' | 'isr';
}

export class RetencionDesaplicada extends EventoDominio<DatosDeLaRetencionDesaplicada> {
  readonly nombre = 'cuentas-por-cobrar.retencion_desaplicada';

  constructor(datos: DatosDeLaRetencionDesaplicada) {
    super(datos);
  }
}
