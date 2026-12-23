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
const SIN_DINERO: readonly string[] = ['solo_retenciones', 'cuenta_de_apertura'];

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
