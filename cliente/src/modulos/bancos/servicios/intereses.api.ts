import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Una nota de intereses: lo que dijo el banco (bruto e ISR retenido) y lo que acreditó (neto). */
export interface InteresDelReporte {
  movimientoId: string;
  fecha: string;
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  numero: number | null;
  referencia: string | null;
  /** En la moneda de la cuenta, igual que el ISR y el neto. */
  interesBruto: string;
  isrRetenido: string;
  neto: string;
  moneda: string;
  /** Quetzales por unidad de `moneda` con que se registró la nota; `1` en quetzales. */
  tipoDeCambio: string;
  /** Lo acreditado, el ISR y el bruto llevados a quetzales al tipo de la nota (el bruto es neto más ISR). */
  netoEnQuetzales: string;
  isrRetenidoEnQuetzales: string;
  interesBrutoEnQuetzales: string;
  /** El ISR de la constancia del banco en quetzales (U-8); nulo si no se escribió. */
  isrConstanciaEnQuetzales: string | null;
  /** El ISR de la nota al tipo de la nota, sin la constancia. */
  isrCalculadoEnQuetzales: string;
  /** Constancia menos cálculo, en quetzales; nulo sin constancia. */
  diferenciaDelIsrEnQuetzales: string | null;
}

/** Los totales de una cuenta, para cotejarlos con la constancia de retención que da el banco. */
export interface InteresesDeUnaCuenta {
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  moneda: string;
  cantidad: number;
  /** En la moneda de la cuenta. */
  interesBruto: string;
  isrRetenido: string;
  neto: string;
  interesBrutoEnQuetzales: string;
  isrRetenidoEnQuetzales: string;
  netoEnQuetzales: string;
}

/** Los totales de una moneda, en esa moneda. */
export interface InteresesDeUnaMoneda {
  moneda: string;
  cantidad: number;
  interesBruto: string;
  isrRetenido: string;
  neto: string;
}

export interface ReporteDeIntereses {
  desde: string;
  hasta: string;
  cuentaBancariaId: string | null;
  totalDeNotas: number;
  /** Los tres totales siguientes son en quetzales (la suma de los equivalentes): nunca se suman monedas distintas. */
  interesBruto: string;
  isrRetenido: string;
  neto: string;
  /** Los totales de cada moneda en la suya, quetzales primero. */
  porMoneda: InteresesDeUnaMoneda[];
  /** Notas de un concepto de intereses sin bruto ni ISR (por ejemplo, reclasificadas): faltan en el reporte. */
  notasSinDatos: number;
  porCuenta: InteresesDeUnaCuenta[];
  intereses: InteresDelReporte[];
}

const RUTA = '/bancos/intereses-y-retenciones';

/** Intereses y retenciones es de solo lectura: el reporte y su Excel. */
export class ApiIntereses {
  constructor(private readonly http: ClienteHttp) {}

  /** Solo exportar (es reporte), con el mismo filtro que la pantalla. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  /** El rango es obligatorio; sin cuenta son todas las de la empresa. */
  reporte(filtro: { desde: string; hasta: string; cuentaBancariaId?: string }) {
    return this.http.obtener<ReporteDeIntereses>(RUTA, filtro);
  }
}

export const apiIntereses = new ApiIntereses(clienteHttp);
