import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { FormaDePago } from './pagos.js';
import type { OrigenDeDocumento } from './tipos-de-documento.js';

/** Lo que un pago entregó a un cargo, para que Contabilidad reparta la partida. */
export interface AplicacionDelEvento {
  documentoId: string;
  documentoDeCompraId: string | null;
  origen: OrigenDeDocumento;
  /** En la moneda del cargo. */
  montoCentavos: number;
  /** La moneda del cargo (`GTQ` salvo con Multimoneda). */
  moneda: string;
  /** Lo que sale de la cuenta por este cargo, en la moneda del pago. */
  montoPagadoCentavos: number;
  /** Lo que se liquidó en quetzales. */
  montoEnQuetzalesCentavos: number;
  retencionDescontadaCentavos: number;
  tieneActivoFijo: boolean;
}

/** Qué cuenta usa Contabilidad: el banco, la transitoria de notas por aplicar, la apertura, la corrección de error o el efectivo. */
export type EfectoDePago =
  'banco' | 'transitoria_por_aplicar' | 'apertura' | 'correccion_de_error' | 'efectivo' | 'tarjeta';

export interface DatosDePagoRegistrado {
  empresaId: string;
  /** La cuenta dueña de la empresa y quien registró el pago (para que un suscriptor arme su unidad de trabajo). */
  cuentaId: string;
  usuarioId: string;
  pagoId: string;
  numero: number;
  contrasenaIds: string[];
  proveedorId: string;
  forma: FormaDePago;
  /** La del cheque (Contabilidad fecha la partida aquí, también si está posfechado). */
  fecha: string;
  posfechado: boolean;
  /** En la moneda de los cargos. */
  montoCentavos: number;
  /** La moneda de la cuenta de la que sale el dinero y la de los cargos; el tipo y el equivalente en quetzales del pago. */
  moneda: string;
  monedaDeLosCargos: string;
  tipoDeCambio: string;
  montoEnQuetzalesCentavos: number;
  movimientoId: string | null;
  cuentaBancariaId: string | null;
  retiroId: string | null;
  /** El efectivo salió del dinero guardado. Falta en los eventos guardados antes de esa opción. */
  delDineroGuardado?: boolean;
  sinBancarizar: boolean;
  efecto: EfectoDePago;
  aplicaciones: AplicacionDelEvento[];
  /** El cheque de apertura ya se había ligado a otro pago y desligado. */
  chequeYaDesligado?: boolean;
}

/** Se registró un pago a un proveedor. Se publica tras confirmar la transacción. */
export class PagoRegistrado extends EventoDominio<DatosDePagoRegistrado> {
  readonly nombre = 'cuentas-por-pagar.pago_registrado';

  constructor(datos: DatosDePagoRegistrado) {
    super(datos);
  }
}

export interface DatosDePagoReaplicado {
  empresaId: string;
  pagoId: string;
  /** La de la reaplicación (hoy). */
  fecha: string;
  fechaDelPago: string;
  efecto: EfectoDePago;
  retiroId: string | null;
  antes: AplicacionDelEvento[];
  despues: AplicacionDelEvento[];
}

/** Un pago vigente pasó a cubrir otros cargos; el dinero y su movimiento no cambian. Se publica tras confirmar. */
export class PagoReaplicado extends EventoDominio<DatosDePagoReaplicado> {
  readonly nombre = 'cuentas-por-pagar.pago_reaplicado';

  constructor(datos: DatosDePagoReaplicado) {
    super(datos);
  }
}

export interface DatosDePagoAnulado {
  empresaId: string;
  /** La cuenta dueña de la empresa y quien anuló el pago. */
  cuentaId: string;
  usuarioId: string;
  pagoId: string;
  /** La fecha contable de la anulación (CP5-a). */
  fecha: string;
  /** La del pago. */
  fechaOriginal: string;
  /** `null` en la nota ligada, la cuenta de apertura y el efectivo (nada se anula en Bancos). */
  anulacionEnBancos: 'sin_inverso' | 'con_inverso' | null;
  /** En la moneda de los cargos; la moneda, el tipo y el equivalente en quetzales que se revierten. */
  montoCentavos: number;
  moneda: string;
  monedaDeLosCargos: string;
  tipoDeCambio: string;
  montoEnQuetzalesCentavos: number;
  efecto: EfectoDePago;
  movimientoId: string | null;
  retiroId: string | null;
  delDineroGuardado?: boolean;
}

/** Un pago se anuló: Contabilidad revierte su partida con `fecha` (o la cancela si fue «sin inverso»). Se publica tras confirmar. */
export class PagoAnulado extends EventoDominio<DatosDePagoAnulado> {
  readonly nombre = 'cuentas-por-pagar.pago_anulado';

  constructor(datos: DatosDePagoAnulado) {
    super(datos);
  }
}
