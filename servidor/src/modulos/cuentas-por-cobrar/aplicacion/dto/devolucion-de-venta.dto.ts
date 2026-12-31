import type { CaminoDeDevolucion } from '../../dominio/camino-de-devolucion.js';
import type { CausaDeAnulacionDeFactura } from '../../dominio/anulacion-de-venta-con-factura.js';
import type { DestinoDelSobrante } from '../../dominio/dinero-de-una-devolucion.js';
import type { CausaDeUnArticulo, CAUSAS_DE_MERMA } from '../../dominio/descarga-de-venta.js';
import type { LineaPedida } from '../../dominio/devolucion-de-venta.js';
import type { DestinoDeLoHecho } from '../../dominio/insumos-de-devolucion.js';
import type { MedioDeBancos } from '../puertos/puertos-de-devoluciones.js';

/** La nota de crédito (o de abono) ya emitida en otro sistema para lo que se devuelve de una venta con factura. */
export interface NotaDeLaDevolucion {
  tipoDte: 'NCRE' | 'NABN';
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
  /** Lo que dice la nota: debe ser igual a lo que vuelve. */
  total: string;
  /** El IVA del DTE; sin dato, el calculado. */
  iva?: string | null | undefined;
}

/** Lo mismo que se dice de la merma de una venta anulada; sin causa, ninguna de las que la ley exceptúa. */
export interface PerdidaDeLoDevuelto {
  causa?: (typeof CAUSAS_DE_MERMA)[number] | undefined;
  causasPorArticulo?: CausaDeUnArticulo[] | undefined;
  soporteNumero?: string | null | undefined;
  soporteArchivoId?: string | null | undefined;
}

/** Lo que se pide al devolver parte (o todo) de una venta. */
export interface SolicitudDeDevolucionDeVenta {
  ventaId: string;
  claveDeIdempotencia: string;
  lineas: LineaPedida[];
  motivo: string;
  /** Qué hacer con lo que sobra después de bajar la deuda; sin elegir, solo sirve si hay una salida posible. */
  destino?: DestinoDelSobrante | null | undefined;
  /** El medio con que se entrega el dinero. */
  medioId?: string | null | undefined;
  referencia?: string | null | undefined;
  recibidoPor?: string | null | undefined;
  /** El cheque con que se pagó ya se cobró: sin eso, lo pagado con cheque solo queda a favor. */
  chequeConfirmado?: boolean | undefined;
  /** De una venta sin caja que se devuelve por Bancos: la chequera o la cuenta. */
  chequeraId?: string | undefined;
  cuentaBancariaId?: string | undefined;
  noNegociable?: boolean | undefined;
  /** Obligatoria si la venta tiene factura. */
  nota?: NotaDeLaDevolucion | null | undefined;
  autorizacionId?: string | null | undefined;
  /** Con certificador y vencido el plazo: la ficha de quien devuelve, para dejarle el saldo de una venta sin cliente. */
  clienteDelSaldoId?: string | null | undefined;
  /** Solo si algo hecho al momento «se preparó y se perdió»: cómo se declara esa pérdida. */
  perdida?: PerdidaDeLoDevuelto | null | undefined;
  /** La aceptación del responsable del turno, si el turno es de otra persona. */
  autorizacionDeAceptacionId?: string | null | undefined;
}

export interface DevolucionDeVentaDto {
  id: string;
  ventaId: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  clase: 'formal' | 'control';
  total: string;
  aLaDeuda: string;
  entregado: string;
  aFavor: string;
  referencia: string | null;
  recibidoPor: string | null;
  motivo: string;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** La fecha de emisión de la nota; `null` sin factura. */
  fechaDeLaNota: string | null;
  lineas: Array<{
    lineaDeVentaId: string;
    descripcion: string;
    cantidad: string;
    monto: string;
    /** Qué pasó con lo hecho al momento; nulo en lo demás. */
    destinoDeReceta: DestinoDeLoHecho | null;
  }>;
  avisos?: string[];
  /** Sin nota de crédito: la factura sigue igual en el libro. */
  porRegularizar?: true;
  /** Su nota la emitió el certificador: la devolución no se anula. */
  notaDelCertificador?: true;
}

/** Lo que la pantalla necesita para armar la devolución de una venta. */
export interface DatosParaDevolverDto {
  ventaId: string;
  clase: 'formal' | 'control';
  numeroImpreso: string | null;
  fecha: string;
  nombreDelCliente: string;
  total: string;
  /** Lo que todavía se debe de esta venta: la devolución lo baja primero. */
  deudaDeLaVenta: string;
  /** Lo que el cliente retuvo de la venta: no entró en dinero. */
  retenido: string;
  /** Lo más que se puede devolver: la deuda más lo que el cliente pagó y no se le ha devuelto. */
  maximoPorDevolver: string;
  /** De eso, lo pagado con saldo de una devolución fuera de plazo: solo puede volver como saldo a favor. */
  soloAFavor: string;
  lineas: Array<{
    lineaId: string;
    lineaDeComboId: string | null;
    descripcion: string;
    tipo: string;
    vendida: string;
    devuelta: string;
    porDevolver: string;
    /** Se hace al momento: hay que decir qué pasó, y no se elige lote. */
    seHaceAlVender: boolean;
    /** Lo que llevó, para decir la causa de cada cosa si se perdió. */
    ingredientes?: { articuloId: string; nombre: string }[] | undefined;
    total: string;
    devuelto: string;
    /** Se vendió sin existencia y está por descargar: no vuelve hasta descargarla. */
    porDescargar: boolean;
    salidas: Array<{ movimientoDeSalidaId: string; lote: string | null; porDevolver: string }>;
  }>;
  destinosPosibles: DestinoDelSobrante[];
  pagadaConCheque: boolean;
  plazoVencido: boolean;
  montoSinAutorizacion: string;
  entrega: ComoSeEntregaDto;
  /** Solo si la venta la facturó el certificador. */
  certificador?: DevolverConCertificadorDto;
}

export interface DevolverConCertificadorDto {
  camino: CaminoDeDevolucion;
  tipoDeNota: 'NCRE' | 'NABN';
  /** Lo que conviene saber antes de pedirla (plazo de la rebaja del IVA, nota de abono). */
  avisos: string[];
  /** Fuera de plazo: si quien devuelve puede entregar dinero. */
  puedeEntregarDinero: boolean;
  /** La venta no tiene cliente: para dejar saldo a favor hay que escoger una ficha. */
  sinCliente: boolean;
  /** La ficha de la venta no tiene NIT ni DPI: se avisa si queda saldo a su nombre. */
  fichaSinIdentificacion: boolean;
  /** La nota ya salió y falta el dinero o la mercadería: se devuelve exactamente esto. */
  porCompletar: {
    porQueFalta: string | null;
    lineas: LineaPedida[];
  } | null;
  /** La nota se pidió y el certificador no ha contestado. */
  esperando: boolean;
}

export interface DevolucionCertificadaDto {
  estado: 'pedida' | 'registrada' | 'por_regularizar';
  devolucion: DevolucionDeVentaDto | null;
  avisos: string[];
}

/** Con qué y de dónde sale el dinero que se entregue. */
export interface ComoSeEntregaDto {
  /** Sale del turno abierto hoy de la caja que vendió; no, del dinero guardado o del banco. */
  deTurno: boolean;
  /** El turno abierto hoy, si el dinero sale de él; nulo si no lo hay. */
  turno: { id: string; responsableId: string; responsable: string } | null;
  medios: Array<{ id: string; nombre: string; esEfectivo: boolean; esCheque: boolean }>;
  /** Los medios con que se pagó la venta. */
  mediosDelPago: string[];
  /** Las cuentas y chequeras, solo si lo que no es efectivo saldría por Bancos. */
  bancos: { cuentas: MedioDeBancos[]; chequeras: MedioDeBancos[] } | null;
}

export interface SolicitudDeAnulacionDeDevolucion {
  devolucionId: string;
  motivo: string;
  autorizacionId?: string | undefined;
  /** Solo si la venta tiene factura: qué pasó con la nota. */
  causa?: CausaDeAnulacionDeFactura | null | undefined;
  /** `AAAA-MM-DD`, el día en que la SAT anuló la nota. */
  fechaDeAnulacionSat?: string | null | undefined;
}
