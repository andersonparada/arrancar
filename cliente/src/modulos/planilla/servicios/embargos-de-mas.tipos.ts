/** Lo retenido de más a un trabajador y las correcciones de una orden ya usada en una planilla. */
import type { FormaDeDescuento, MedidaEnLaLiquidacion } from './descuentos.tipos';

export type CausaDeDevolucion =
  'sobre_el_limite' | 'sobre_lo_ordenado' | 'fuente_no_embargable' | 'error_de_registro' | 'tras_el_cese';

/** Por qué algo retenido de más todavía no se puede devolver. */
export type ImpedimentoDeDevolver =
  | 'sin_levantamiento'
  | 'alimentos_posteriores'
  | 'por_autorizar'
  | 'no_pagar'
  | 'finiquito_sin_pagar'
  | 'sin_medicion'
  | 'otra_orden';

export interface LineaDeMas {
  lineaId: string;
  periodoDesde: string;
  periodoHasta: string;
  fechaDeDevengo: string;
  causa: CausaDeDevolucion;
  impedimento: ImpedimentoDeDevolver | null;
  retenido: string;
  /** Lo que se debió retener; `null` si el servidor no lo pudo calcular. */
  correcto: string | null;
  deMas: string;
  /** Lo que hoy se puede pedir devolver. */
  devolvible: string;
  /** Lo ya entregado al acreedor de más: el sistema no lo devuelve. */
  entregadoDeMas: string;
}

export interface LoRetenidoDeMas {
  lineas: LineaDeMas[];
}

export interface SolicitudDeDevolucionDeMas {
  causa: CausaDeDevolucion;
  /** El levantamiento, solo en lo retenido tras el cese. */
  resolucionId: string | null;
  documentoDeRespaldo: string;
  motivo: string;
}

/** Lo que ve quien va a autorizar una devolución de lo retenido de más; la huella se devuelve al autorizar. */
export interface DevolucionRevisada {
  lineas: LineaDeMas[];
  huellaDeLoRevisado: string;
}

export interface ConRespaldo {
  documentoDeRespaldo: string;
  motivo: string;
}

export interface CorreccionDeLoQuePide extends ConRespaldo {
  forma: Extract<FormaDeDescuento, 'cuota' | 'porcentaje' | 'monto_mensual'>;
  cuota: string | null;
  porcentaje: string | null;
  montoTotal: string | null;
  enLaLiquidacion: MedidaEnLaLiquidacion | null;
  montoEnLaLiquidacion: string | null;
  /** `null` deja la que la orden tiene. */
  alcanzaIndemnizacion: boolean | null;
}
