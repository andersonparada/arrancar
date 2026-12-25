import type { EstadoDeUnPago, FormaDePago } from '../../dominio/pagos.js';
import type { OrigenDeDocumento, TipoDeDocumento } from '../../dominio/tipos-de-documento.js';

/** Una contraseña vigente del proveedor, con su número como se lee (`15` o `2026-15`). */
export interface ContrasenaDelPagoDto {
  id: string;
  numero: string;
}

/** Lo que el pago entrega a un cargo, con la contraseña de donde sale. Dinero como texto con dos decimales. */
export interface AplicacionDelPagoDto {
  documentoId: string;
  tipo: TipoDeDocumento;
  serie: string | null;
  numero: string;
  origen: OrigenDeDocumento;
  total: string;
  retenciones: string;
  contrasena: ContrasenaDelPagoDto;
  /** La retención que este pago descuenta: las del cargo en su primer pago vigente, cero después. */
  retencionDescontada: string;
  /** En la moneda del cargo. */
  monto: string;
  /** La moneda del cargo. */
  moneda: string;
  /** Lo que sale de la cuenta por este cargo, en la moneda del pago. */
  montoPagado: string;
  /** Lo que se liquidó en quetzales. */
  montoEnQuetzales: string;
  /** Lo que el pago cubre del cargo: el monto en dinero más la retención en constancia. */
  cubre: string;
}

/** La diferencia de centavos que se dio por saldada de un cargo del pago. */
export interface DiferenciaDelPagoDto {
  cargoId: string;
  monto: string;
}

/** El movimiento que Bancos creó para el pago. `numero` es el del cheque o el de la nota. */
export interface MovimientoDelPagoDto {
  id: string;
  cuentaBancariaId: string;
  numero: number;
}

/** El pago con los avisos que no bloquean al registrarlo (los suyos y los de Bancos); vacíos al leerlo después. */
export interface PagoDto {
  id: string;
  /** Como se lee: `15` o `2026-15`. */
  numero: string;
  contrasenas: ContrasenaDelPagoDto[];
  proveedor: { id: string; nombre: string; nit: string | null };
  /** El nombre del NIT del proveedor: lo que va en el cheque o la nota. */
  beneficiario: string;
  forma: FormaDePago;
  fecha: string;
  /** Con fecha posterior a hoy el pago es un cheque posfechado: el documento queda comprometido. */
  posfechado: boolean;
  /** En la moneda de los cargos (lo que se paga de la deuda); con una cuenta de otra moneda, ver `montoPagado`. */
  monto: string;
  /** La moneda de los cargos y la de la cuenta de la que sale el dinero (en quetzales si son de quetzales). */
  monedaDeLosCargos: string;
  moneda: string;
  /** Lo que sale de la cuenta, en su moneda. */
  montoPagado: string;
  /** Quetzales por unidad de la moneda extranjera del pago (`1` si todo es en quetzales). */
  tipoDeCambio: string;
  /** La referencia del Banguat de la fecha, para comparar con lo acordado; nula en quetzales. */
  tipoDeReferencia: string | null;
  /** Lo que se liquidó en quetzales. */
  montoEnQuetzales: string;
  /** `null` en la cuenta de apertura y en efectivo. */
  movimiento: MovimientoDelPagoDto | null;
  observaciones: string | null;
  /** Solo en la cuenta de apertura: por qué se dio por pagado, y si la carga inicial estaba cerrada. */
  motivo: string | null;
  conCargaCerrada: boolean | null;
  /** Solo en la cuenta de apertura y solo informativo: el cheque en circulación de la carga inicial que pagó lo mismo. */
  chequeDeAperturaReferidoId: string | null;
  /** Solo en efectivo: el retiro de donde sale el dinero, quien recibió por el proveedor y la excepción de bancarización. */
  retiroId: string | null;
  /** El efectivo salió del dinero guardado de las ventas, no de un retiro. */
  delDineroGuardado: boolean;
  recibidoPor: string | null;
  motivoSinBancarizar: string | null;
  estado: EstadoDeUnPago;
  /** Solo en un pago anulado: la fecha contable de la anulación y el motivo. */
  anulacion: { fecha: string; motivo: string } | null;
  aplicaciones: AplicacionDelPagoDto[];
  diferencias: DiferenciaDelPagoDto[];
  avisos: string[];
}
