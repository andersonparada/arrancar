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

/**
 * Dónde queda el dinero: lo depositado o transferido va a Bancos; el efectivo y los cheques cobrados sin caja esperan
 * en «Valores por depositar»; la tarjeta, en «Tarjeta por liquidar» (§24.10-L4).
 */
export function destinoDelDinero(cobro: Pick<Cobro, 'forma' | 'medio'>): DestinoDelDineroDeUnCobro {
  if (cobro.forma === 'solo_retenciones') return 'sin_dinero';
  if (cobro.forma !== 'directo') return 'banco';
  if (cobro.medio === 'tarjeta') return 'tarjeta_por_liquidar';
  return cobro.medio === 'transferencia' ? 'banco' : 'valores_por_depositar';
}
