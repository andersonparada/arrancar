import { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type {
  AplicacionDeCobroRegistrada,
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

/**
 * Dónde queda el dinero: lo depositado o transferido va a Bancos; el efectivo y los cheques cobrados sin caja esperan
 * en «Valores por depositar»; la tarjeta, en «Tarjeta por liquidar» (§24.10-L4). El efectivo y los cheques recibidos
 * en la caja siguen en ella hasta el depósito del turno.
 */
export function destinoDelDinero(cobro: Pick<Cobro, 'forma' | 'medio'>): DestinoDelDineroDeUnCobro {
  if (cobro.forma === 'solo_retenciones') return 'sin_dinero';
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
  fechaDeRechazo: string;
  montoCentavos: number;
  /** El débito de Bancos; nulo si el banco no lo debitó o no hay Bancos. */
  movimientoDeRechazoId: string | null;
  /** Dónde había quedado el dinero: de ahí sale en el reverso. */
  destinoDelDinero: DestinoDelDineroDeUnCobro;
  /** Lo que vuelve a deberse; las retenciones del cobro se quedan. */
  aplicaciones: AplicacionDeCobroRegistrada[];
}

/** El cheque de un cobro fue rechazado. Se publica dentro de su transacción. */
export class CobroRechazado extends EventoDominio<DatosDelCobroRechazado> {
  readonly nombre = 'cuentas-por-cobrar.cobro_rechazado';

  constructor(datos: DatosDelCobroRechazado) {
    super(datos);
  }
}
