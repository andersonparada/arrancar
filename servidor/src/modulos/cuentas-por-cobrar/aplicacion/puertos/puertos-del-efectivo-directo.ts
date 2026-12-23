import type { MedioDeDevolucion } from '../../dominio/medios-de-devolucion.js';
import type { FilaDeCobro } from './puertos-de-cobros.js';

export interface AnulacionLeida {
  fecha: string;
  motivo: string;
  anuladoPor: string | null;
  /** La segunda persona de un cobro directo. */
  autorizadoPor: string | null;
}

/** Un cobro directo visto desde el período que se consulta. */
export interface CobroDirectoDelRango extends FilaDeCobro {
  /** Contaba al `hasta`: vigente o dado de baja después. */
  contabaAlHasta: boolean;
  anulacion: AnulacionLeida | null;
  /** Quién registró el rechazo de su cheque. */
  rechazadoPor: string | null;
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
  registradoPor: string | null;
  autorizadoPor: string | null;
  fechaDeAnulacion: string | null;
}

export interface ConsultasDelEfectivoDirecto {
  saldosAl(fecha: string): Promise<SaldosDelEfectivoDirecto>;
  /**
   * Las devoluciones ligadas a recibos directos y todas las hechas en efectivo, con fecha en el rango o anuladas dentro
   * de él (para que el cuadre se explique).
   */
  devolucionesDelRango(rango: { desde: string; hasta: string }): Promise<LineaDeDevolucionDelReporte[]>;
}
