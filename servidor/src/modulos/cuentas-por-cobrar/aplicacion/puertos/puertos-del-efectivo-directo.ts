import type { MedioDeDevolucion } from '../../dominio/medios-de-devolucion.js';
import type { FilaDeCobro } from './puertos-de-cobros.js';

export interface AnulacionLeida {
  fecha: string;
  motivo: string;
  anuladoPor: string | null;
  /** La segunda persona de un cobro directo. */
  autorizadoPor: string | null;
  /** Nadie más que quien anuló intervino. */
  sinOtraPersona: boolean;
}

/** Un cobro directo visto desde el período que se consulta. */
export interface CobroDirectoDelRango extends FilaDeCobro {
  /** Contaba al `hasta`: vigente o dado de baja después. */
  contabaAlHasta: boolean;
  anulacion: AnulacionLeida | null;
  /** Quién registró el rechazo de su cheque. */
  rechazadoPor: string | null;
  autorizacion: AutorizacionDelDirecto | null;
}

/** El efectivo de los cobros directos visto a una fecha (§24.8-E.5). */
export interface SaldosDelEfectivoDirecto {
  /** «Valores por depositar»: efectivo y cheques directos sin depositar, menos lo devuelto en efectivo. */
  porDepositarCentavos: number;
  /** Todo lo devuelto en efectivo que cuenta a la fecha. */
  devueltoEnEfectivoCentavos: number;
  /** La parte devuelta que no salió de un recibo por depositar (baja el saldo general). */
  sinReciboCentavos: number;
}

/** La parte de una devolución que salió de un recibo o nota, como la muestra el reporte. */
export interface LineaDeDevolucionDelReporte {
  devolucionId: string;
  fecha: string;
  numero: number;
  anioDeNumero: number;
  clienteNombre: string;
  /** Nulo si salió de una nota de crédito. */
  cobroId: string | null;
  recibo: string;
  fechaDelRecibo: string;
  /** De una nota, la de su documento; de un recibo se completa con las ventas que abonó. */
  clases: Array<'formal' | 'control'>;
  medio: MedioDeDevolucion;
  referencia: string | null;
  montoCentavos: number;
  motivo: string;
  /** A quién se le entregó el dinero. */
  recibidoPor: string | null;
  /** Quién registró el cobro del que sale; nulo si salió de una nota. */
  cobradoPor: string | null;
  registradoPor: string | null;
  autorizadoPor: string | null;
  /** La autorizó quien la registró. */
  autoaprobada: boolean;
  autorizador: DatosDelAutorizador | null;
  fechaDeAnulacion: string | null;
  /** La hizo el dueño sin otra persona. */
  delDueno: boolean;
  /** Tiene marcada «Hoja firmada archivada». */
  hojaArchivada: boolean;
}

/** Quién es quien autorizó una devolución, visto al momento de ella (§24.10, punto 18). */
export interface DatosDelAutorizador {
  usuarioDesde: string;
  dadoDeAltaPor: string | null;
  /** Otra persona le puso la contraseña en los 30 días anteriores a la devolución. */
  contrasenaPuestaPorOtro: boolean;
}

/** Lo que salió y volvió a «Valores por depositar» en un período, para que el cuadre se explique. */
export interface MovimientosDelEfectivoDirecto {
  /** Lo depositado en el período, por el monto de los recibos ligados. */
  depositadoCentavos: number;
  depositosAnterioresAnuladosCentavos: number;
  devueltoCentavos: number;
  devolucionesAnterioresAnuladasCentavos: number;
}

/** Una venta de contado pagada en la caja directa, sin recibo de cartera: tampoco pasó por caja ni banco. */
export interface ContadoSinCaja {
  /** El día en que se recibió el dinero. */
  fecha: string;
  numero: string;
  cliente: string;
  vendedor: string | null;
  medio: string;
  clase: 'formal' | 'control';
  montoCentavos: number;
  fechaDeAnulacion: string | null;
  /** De una venta anulada: a quién se le devolvió el dinero y con qué referencia (§24.8-M.2). */
  recibioLaDevolucion: string | null;
  referenciaDeDevolucion: string | null;
  autorizacion: AutorizacionDelDirecto | null;
}

/** Lo devuelto en dinero de una venta de contado sin caja (VCJ-14). */
export interface DevueltoDelContado {
  fecha: string;
  clase: 'formal' | 'control';
  montoCentavos: number;
  fechaDeAnulacion: string | null;
}

/** Quién autorizó sobre el tope; nulo en `autorizacion` si no hizo falta. */
export interface AutorizacionDelDirecto {
  autorizadoPor: string;
  autoaprobada: boolean;
}

export interface DiferenciasAlDepositar {
  faltantes: { cantidad: number; centavos: number };
  sobrantes: { cantidad: number; centavos: number };
}

/** Un depósito que pasó de lo guardado, se anotó tarde o corrige a otro (CXC-DG-A). */
export interface DepositoPorRevisar {
  fecha: string;
  /** El día en que se anotó. */
  anotadoEl: string;
  totalCentavos: number;
  depositadoCentavos: number;
  excesoCentavos: number;
  sobreElTopeCentavos: number;
  motivoDeExceso: string | null;
  motivoDeCorreccion: string | null;
  /** Del que reemplaza. */
  fechaAnterior: string | null;
  anteriorCentavos: number | null;
  depositadoAnteriorCentavos: number | null;
  registradoPor: string | null;
  anulado: boolean;
}

export interface ConsultasDelEfectivoDirecto {
  /** Los de fecha o anotación en el período que piden revisión. */
  depositosPorRevisar(rango: { desde: string; hasta: string }): Promise<DepositoPorRevisar[]>;
  saldosAl(fecha: string): Promise<SaldosDelEfectivoDirecto>;
  /**
   * Las devoluciones ligadas a recibos directos y todas las hechas en efectivo, con fecha en el rango o anuladas dentro
   * de él (para que el cuadre se explique).
   */
  devolucionesDelRango(rango: { desde: string; hasta: string }): Promise<LineaDeDevolucionDelReporte[]>;
  movimientosDelRango(rango: { desde: string; hasta: string }): Promise<MovimientosDelEfectivoDirecto>;
  /** Lo pagado en el período y lo anulado en él de cualquier período; solo lo que ve quien pide. */
  contadoSinCaja(rango: { desde: string; hasta: string }): Promise<ContadoSinCaja[]>;
  /** Las devoluciones de esas ventas hechas o anuladas en el período. */
  devueltoDelContado(rango: { desde: string; hasta: string }): Promise<DevueltoDelContado[]>;
  diferenciasAlDepositar(rango: { desde: string; hasta: string }): Promise<DiferenciasAlDepositar>;
  veLaCajaDirecta(usuarioId: string): Promise<boolean>;
}
