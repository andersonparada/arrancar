import type { PagoEnEfectivoSolicitado } from './tipos-de-retiros';
import type { ChequesDeAperturaSinLigar, OrigenDelDocumento, TipoDeDocumento } from './tipos';

export type * from './tipos-de-consulta-de-pagos';

/** Las formas que se registran desde «Nuevo pago»; el efectivo tiene su propia pantalla. */
export type FormaDePagoNuevo =
  'cheque' | 'nota_de_debito' | 'tarjeta' | 'nota_ligada' | 'cuenta_de_apertura' | 'cheque_de_apertura';
/** `compensacion` no se registra aquí: es la mitad por pagar de una compensación de Ventas y cobros. */
export type FormaDePago = FormaDePagoNuevo | 'efectivo' | 'compensacion';
export type EstadoDeUnPago = 'vigente' | 'anulado';
/** Los cinco estados de pago de un cargo, iguales en la lista, la ficha, la contraseña y los reportes. */
export type EstadoDePago = 'pendiente' | 'en_parte' | 'comprometido_en_parte' | 'comprometido' | 'pagado';

/** Un pago de la contraseña, con lo que entregó dentro de ella. */
export interface PagoDeLaContrasena {
  pagoId: string;
  numero: string;
  forma: FormaDePago;
  fecha: string;
  estado: EstadoDeUnPago;
  monto: string;
  comprometido: boolean;
}

export interface ContrasenaDelPago {
  id: string;
  numero: string;
}

/** Un proveedor con cargos autorizados con saldo en contraseñas vigentes: el selector de «Nuevo pago». */
export interface ProveedorPorPagar {
  proveedorId: string;
  nombre: string;
  nit: string | null;
  /** La deuda con el proveedor (también lo comprometido con cheques posfechados). */
  porPagar: string;
  /** Lo que aún se puede pagar: `porPagar` menos lo comprometido. */
  disponible: string;
  contrasenas: number;
  /** Las monedas de sus cargos por pagar; `porPagar` y `disponible` suman solo los de quetzales. */
  monedas: string[];
}

export interface PaginaDeProveedoresPorPagar {
  elementos: ProveedorPorPagar[];
  total: number;
}

/** Un cargo que la pantalla ofrece pagar, con lo necesario para decidir cuánto. Dinero como texto. */
export interface CargoParaPagar {
  id: string;
  contrasenaId: string;
  /** La moneda del cargo: todos sus montos están en ella. */
  moneda: string;
  /** Quetzales por unidad de `moneda` (el del documento); `"1"` en quetzales. */
  tipoDeCambio: string;
  tipo: TipoDeDocumento;
  serie: string | null;
  numero: string;
  origen: OrigenDelDocumento;
  fechaDeEmision: string;
  fechaDeRecepcion: string | null;
  vencimiento: string | null;
  total: string;
  /** La deuda: también lo comprometido con cheques posfechados. */
  saldo: string;
  /** La parte de la deuda cubierta con cheques posfechados. */
  comprometido: string;
  /** Lo que aún se puede pagar (`saldo` menos `comprometido`): el tope del monto. */
  disponible: string;
  /** La fecha del cheque posfechado más lejano; `null` si no hay. */
  comprometidoHasta: string | null;
  propuesto: string;
  retencionPorDescontar: string;
  retencionesPorPracticar: string;
  constanciasPendientes: number;
  /** `AAAA-MM`: el mes con el que se entera la retención más antigua. */
  mesDeRetencion: string | null;
  tieneActivoFijo: boolean;
  /** Hasta cuánto se puede dar por saldada la diferencia de centavos, en la moneda del cargo (lo calcula el servidor). */
  topeDiferencia: string;
  sobreUmbralDeBancarizacion: boolean;
}

/** Lo que «Nuevo pago» necesita de un proveedor. */
export interface ParaPagar {
  contrasenas: Array<ContrasenaDelPago & { fecha: string }>;
  cargos: CargoParaPagar[];
  noAutorizados: CargoParaPagar[];
  fechaMinima: string | null;
  fechaDeInicio: string | null;
  cargaCerrada: boolean;
  /** El nombre del NIT; `null` si hay que escribirlo en Terceros. */
  beneficiario: string | null;
  sumaDelMesAlProveedor: string;
  umbralDeBancarizacion: string;
  topeDiferencia: string;
  /** Posfechados de apertura sin ligar que podrían ser de este proveedor (AP-0). */
  chequesDeAperturaSinLigar: ChequesDeAperturaSinLigar;
}

export interface ChequeraParaPagar {
  chequeraId: string;
  serie: string | null;
  siguienteChequeId: string | null;
  siguienteNumero: number | null;
}

export interface CuentaParaPagar {
  cuentaBancariaId: string;
  nombre: string;
  bancoNombre: string | null;
  numero: string;
  /** La moneda de la cuenta: `saldoCentavos` va en ella. */
  moneda: string;
  saldoCentavos: number;
  chequeras: ChequeraParaPagar[];
  /** Con `conTarjetas` el servidor suma las tarjetas de crédito; las demás son cuentas de siempre. */
  tipo?: 'monetaria' | 'ahorro' | 'tarjeta_de_credito';
  limiteDeCreditoCentavos?: number | null;
  saldoPorPagarCentavos?: number | null;
}

export interface MediosDePago {
  cuentas: CuentaParaPagar[];
}

/** Una nota de débito marcada para Cuentas por pagar con lo que le queda por aplicar. */
export interface NotaParaLigar {
  movimientoId: string;
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  fecha: string;
  numero: number | null;
  referencia: string | null;
  beneficiario: string | null;
  /** La moneda de la cuenta de la nota: `monto`, `aplicado` y `disponible` están en ella. */
  moneda: string;
  /** Quetzales por unidad de `moneda` con que Bancos registró la nota. */
  tipoDeCambio: string;
  monto: string;
  aplicado: string;
  disponible: string;
}

export interface LineaSolicitada {
  cargoId: string;
  monto: string;
}

/** Lo común a toda solicitud de pago. */
interface SolicitudBase {
  proveedorId: string;
  fecha?: string;
  referencia?: string | null;
  observaciones?: string | null;
  aplicaciones: LineaSolicitada[];
  diferencias?: LineaSolicitada[];
  /** Solo cuando la deuda y la cuenta son de monedas distintas: lo acordado (quetzales por unidad extranjera). */
  tipoDeCambio?: string;
  /** Acepta el tipo de un día anterior si el de la fecha no se publicó. */
  confirmarTipoAnterior?: boolean;
}

export type SolicitudDePago =
  | (SolicitudBase & {
      forma: 'cheque';
      chequeraId: string;
      chequeId?: string;
      noNegociable: boolean;
      /** «PARA ABONO EN CUENTA» (art. 521): apagado por omisión. */
      paraAbonoEnCuenta: boolean;
    })
  | (SolicitudBase & { forma: 'nota_de_debito'; cuentaBancariaId: string })
  | (SolicitudBase & { forma: 'tarjeta'; cuentaBancariaId: string })
  | (SolicitudBase & { forma: 'nota_ligada'; movimientoId: string })
  | (Omit<SolicitudBase, 'diferencias'> & {
      forma: 'cuenta_de_apertura';
      motivo: string;
      /** Solo informativo: el cheque en circulación de la carga inicial con que se pagó lo mismo (AP-5). */
      chequeDeAperturaReferidoId?: string;
    })
  /** El monto y la fecha son los del cheque: no se mandan. */
  | (Pick<SolicitudBase, 'proveedorId' | 'observaciones' | 'aplicaciones'> & {
      forma: 'cheque_de_apertura';
      movimientoId: string;
    });

/** Un cheque de la carga inicial para elegirlo (posfechado sin ligar, o en circulación para el campo informativo). */
export interface ChequeDeApertura {
  movimientoId: string;
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  fecha: string;
  numero: number | null;
  beneficiario: string | null;
  monto: string;
  /** El beneficiario coincide con el nombre del proveedor: la lista los trae primero. */
  delMismoNombre: boolean;
}

/** El pago registrado; `avisos` son los que no bloquean (los de Cuentas por pagar y los de Bancos). */
export interface PagoRegistrado {
  id: string;
  numero: string;
  contrasenas: ContrasenaDelPago[];
  proveedor: { id: string; nombre: string; nit: string | null };
  beneficiario: string;
  forma: FormaDePago;
  fecha: string;
  posfechado: boolean;
  /** En la moneda de los cargos. */
  monto: string;
  monedaDeLosCargos: string;
  /** La moneda de la cuenta de la que sale el dinero. */
  moneda: string;
  /** Lo que sale de la cuenta, en su moneda. */
  montoPagado: string;
  /** Quetzales por unidad de la moneda extranjera del pago (`1` si todo es en quetzales). */
  tipoDeCambio: string;
  /** La referencia del Banguat de la fecha; `null` en quetzales. */
  tipoDeReferencia: string | null;
  /** Lo que se liquidó en quetzales. */
  montoEnQuetzales: string;
  movimiento: { id: string; cuentaBancariaId: string; numero: number } | null;
  estado: EstadoDeUnPago;
  avisos: string[];
}

/** Pagar a un proveedor con el dinero guardado de las ventas; la clave evita el doble envío. */
export interface SolicitudConLoGuardado extends Omit<PagoEnEfectivoSolicitado, 'diferencias'> {
  /** Obligatorio con una fecha anterior a hoy. */
  motivo: string | null;
  claveDeIdempotencia: string;
}
