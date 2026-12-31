import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { CausaDeMerma, CausaDeUnArticulo, IngredienteAlMomento } from './tipos-de-mercaderia';
import type { CausaDeAnulacionDeFactura } from './tipos-de-venta-con-factura';

/** Qué pasó con lo que se hace al momento y se devuelve. */
export type DestinoDeLoHecho = 'no_preparado' | 'perdido' | 'consumido';

/** Cómo se declara lo que «se preparó y se perdió». */
export interface PerdidaDeLoDevuelto {
  causa: CausaDeMerma;
  causasPorArticulo?: CausaDeUnArticulo[];
  soporteNumero: string | null;
  soporteArchivoId: string | null;
}

export type DestinoDelSobrante = 'entregar' | 'a_favor';

export interface LineaParaDevolver {
  lineaId: string;
  lineaDeComboId: string | null;
  descripcion: string;
  tipo: string;
  vendida: string;
  devuelta: string;
  porDevolver: string;
  total: string;
  devuelto: string;
  porDescargar: boolean;
  /** Se hace al momento: hay que decir qué pasó y no se elige lote. */
  seHaceAlVender?: boolean;
  ingredientes?: IngredienteAlMomento[];
  salidas: { movimientoDeSalidaId: string; lote: string | null; porDevolver: string }[];
}

export interface MedioParaEntregar {
  id: string;
  nombre: string;
  esEfectivo: boolean;
  esCheque: boolean;
}

export interface CuentaDeBancos {
  id: string;
  nombre: string;
}

/** Por dónde se devuelve de una venta que certificó el certificador; lo decide el servidor. */
export type CaminoDeDevolucion = 'nota_del_certificador' | 'anular_y_facturar' | 'extemporanea';

export interface DevolverConCertificador {
  camino: CaminoDeDevolucion;
  tipoDeNota: 'NCRE' | 'NABN';
  /** Lo que conviene saber antes de pedir la nota. */
  avisos: string[];
  puedeEntregarDinero: boolean;
  /** Para dejar saldo a favor hay que escoger una ficha. */
  sinCliente: boolean;
  /** La ficha de la venta no tiene NIT ni DPI. */
  fichaSinIdentificacion?: boolean;
  /** La nota ya salió: se devuelve exactamente esto. */
  porCompletar: {
    porQueFalta: string | null;
    lineas: DevolucionPedidaDeVenta['lineas'];
  } | null;
  /** La nota se pidió y el certificador no ha contestado. */
  esperando: boolean;
}

export interface DatosParaDevolver {
  ventaId: string;
  clase: 'formal' | 'control';
  numeroImpreso: string | null;
  fecha: string;
  nombreDelCliente: string;
  total: string;
  deudaDeLaVenta: string;
  retenido: string;
  maximoPorDevolver: string;
  /** De eso, lo pagado con saldo de una devolución fuera de plazo: solo vuelve como saldo a favor. */
  soloAFavor?: string;
  lineas: LineaParaDevolver[];
  destinosPosibles: DestinoDelSobrante[];
  pagadaConCheque: boolean;
  plazoVencido: boolean;
  montoSinAutorizacion: string;
  certificador?: DevolverConCertificador;
  entrega: {
    deTurno: boolean;
    turno: { id: string; responsableId: string; responsable: string } | null;
    medios: MedioParaEntregar[];
    mediosDelPago: string[];
    bancos: { cuentas: CuentaDeBancos[]; chequeras: CuentaDeBancos[] } | null;
  };
}

export interface NotaPedida {
  tipoDte: 'NCRE' | 'NABN';
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
  total: string;
  iva: string | null;
}

export interface DevolucionPedidaDeVenta {
  claveDeIdempotencia: string;
  lineas: {
    lineaId: string;
    cantidad: string;
    lotes?: { movimientoDeSalidaId: string; cantidad: string }[];
    destinoDeReceta?: DestinoDeLoHecho;
  }[];
  perdida?: PerdidaDeLoDevuelto;
  motivo: string;
  destino: DestinoDelSobrante | null;
  medioId: string | null;
  referencia: string | null;
  recibidoPor: string | null;
  chequeConfirmado?: boolean;
  chequeraId?: string;
  cuentaBancariaId?: string;
  noNegociable?: boolean;
  nota: NotaPedida | null;
  /** A nombre de quién queda el saldo de una venta con certificador y sin cliente. */
  clienteDelSaldoId?: string;
  autorizacionId?: string | null;
  autorizacionDeAceptacionId?: string | null;
}

export interface DevolucionDeVenta {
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
  fechaDeLaNota: string | null;
  lineas: {
    lineaDeVentaId: string;
    descripcion: string;
    cantidad: string;
    monto: string;
    destinoDeReceta?: DestinoDeLoHecho | null;
  }[];
  avisos?: string[];
  /** La factura no se pudo anular ni rebajar: el libro y el IVA no bajaron. */
  porRegularizar?: boolean;
  /** Su nota de crédito existe en la SAT: no se puede anular aquí. */
  notaDelCertificador?: boolean;
}

export interface ResultadoConCertificador {
  estado: 'pedida' | 'registrada' | 'por_regularizar';
  devolucion: DevolucionDeVenta | null;
  avisos: string[];
}

export interface AnulacionDeDevolucionPedida {
  motivo: string;
  autorizacionId?: string;
  causa?: CausaDeAnulacionDeFactura | null;
  fechaDeAnulacionSat?: string | null;
}

const RUTA = '/cuentas-por-cobrar';

export class ApiDevolucionesDeVenta {
  constructor(private readonly http: ClienteHttp) {}

  /** Qué se puede devolver de la venta, con qué se entrega y sus límites. */
  datos(ventaId: string) {
    return this.http.obtener<DatosParaDevolver>(`${RUTA}/ventas/${ventaId}/devolucion`);
  }

  registrar(ventaId: string, devolucion: DevolucionPedidaDeVenta) {
    return this.http.crear<DevolucionDeVenta>(`${RUTA}/ventas/${ventaId}/devoluciones`, devolucion);
  }

  /** Con certificador la nota la pide el sistema; también termina la que quedó por completar. */
  registrarConCertificador(ventaId: string, { nota: _nota, ...devolucion }: DevolucionPedidaDeVenta) {
    const ruta = `${RUTA}/ventas/${ventaId}/devolucion-con-certificador`;
    return this.http.crear<ResultadoConCertificador>(ruta, devolucion);
  }

  deLaVenta(ventaId: string) {
    return this.http.obtener<DevolucionDeVenta[]>(`${RUTA}/ventas/${ventaId}/devoluciones`);
  }

  obtener(devolucionId: string) {
    return this.http.obtener<DevolucionDeVenta>(`${RUTA}/devoluciones-de-venta/${devolucionId}`);
  }

  anular(devolucionId: string, anulacion: AnulacionDeDevolucionPedida) {
    return this.http.crear<DevolucionDeVenta>(`${RUTA}/devoluciones-de-venta/${devolucionId}/anular`, anulacion);
  }
}

export const apiDevolucionesDeVenta = new ApiDevolucionesDeVenta(clienteHttp);
