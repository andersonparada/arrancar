/** Lo que las consultas de los reportes de ventas y caja entregan; el dinero en centavos. */
export type ClaseDeVentaLeida = 'formal' | 'control';

export interface VentaLeida {
  id: string;
  fecha: string;
  fechaDeEntrega: string | null;
  fechaDeAnulacion: string | null;
  numero: string;
  clase: ClaseDeVentaLeida;
  forma: string;
  caja: string;
  vendedor: string | null;
  cliente: string;
  totalCentavos: number;
  motivoDeControl: string | null;
  regularizada: boolean;
  /** «A-123»: la factura del libro ligada con la venta; nula si no tiene. */
  factura?: string | null;
  /** Lo devuelto de la venta y todavía vigente, de cualquier fecha. */
  devueltoCentavos?: number;
}

export interface DevolucionLeida {
  fecha: string;
  fechaDeAnulacion: string | null;
  numero: string;
  motivo: string;
  totalCentavos: number;
  aLaDeudaCentavos: number;
  entregadoCentavos: number;
  aFavorCentavos: number;
  venta: VentaLeida;
}

export interface PrecioEscritoLeido {
  cliente: string;
  /** Lo que queda de la línea después de las devoluciones vigentes. */
  cantidad: string;
  /** La referencia es el menor precio sin autorización de un producto cuyo precio se pacta. */
  pactado?: boolean;
  /** El normal o ese menor; cero: no había con qué comparar. */
  precioNormalCentavos: number;
  precioCentavos: number;
  /** Lo cobrado menos lo que daba el precio normal: negativa si se rebajó. */
  diferenciaCentavos: number;
  autorizadaPor: string | null;
}

export interface LineaLeida {
  ventaId: string;
  fecha: string;
  /** Nula si la venta sigue vigente. */
  fechaDeAnulacion: string | null;
  numero: string;
  clase: ClaseDeVentaLeida;
  caja: string;
  producto: string;
  tipo: string;
  estadoDeDescarga: string;
  cantidad: string;
  totalCentavos: number;
  /** Lo que es ingreso: sin el IVA en una línea gravada del régimen general; si no, el total. */
  ingresoSinIvaCentavos: number;
  descuentoCentavos: number;
  descuentoDadoPor: string | null;
  /** Solo en una línea cuyo precio se escribió al vender. */
  precioEscrito?: PrecioEscritoLeido | null;
  /** El del kardex; nulo si no ha salido de Inventarios o quien pide no ve su bodega. */
  costoCentavos: number | null;
  vendedor: string | null;
  /** El artículo de inventario y el régimen de IVA con que se vendió; los leen los reportes de otros módulos. */
  articuloId?: string | null;
  regimenIva?: string | null;
  /** Solo en una devolución: cuánto de ella el cliente ya había consumido (no regresa a la bodega). */
  consumida?: string;
}

/** Un lote vencido que salió con autorización, como quedó en la auditoría de la venta. */
export interface VencidoLeido {
  /** La de la salida: la de la venta o, si se entregó después, la de la entrega. */
  fecha: string;
  numero: string;
  clase: ClaseDeVentaLeida;
  caja: string;
  producto: string;
  lote: string;
  cantidad: string;
  unidad: string;
  motivo: string;
  vendedor: string | null;
  autorizadoPor: string | null;
}

export interface VentaAnuladaLeida {
  fechaDeAnulacion: string;
  fecha: string;
  numero: string;
  clase: ClaseDeVentaLeida;
  caja: string;
  cliente: string;
  totalCentavos: number;
  motivo: string;
  anuladaPor: string | null;
  autorizadaPor: string | null;
  autoaprobada: boolean | null;
  destinoDeLaMercaderia: string | null;
}

export interface PedidoLeido {
  fecha: string;
  numero: string;
  clase: ClaseDeVentaLeida;
  cliente: string;
  caja: string;
  vendedor: string | null;
  totalCentavos: number;
  pagadoCentavos: number;
}

export interface DocumentoPorVentaAnuladaLeido {
  numeroDeVenta: string;
  fechaDeAnulacionDeLaVenta: string;
  documento: string;
  clase: string;
  fechaDeAnulacion: string;
  motivo: string | null;
  anuladoPor: string | null;
  seRegistroOtro: boolean;
}

export interface CierreLeido {
  caja: string;
  turno: string;
  fecha: string;
  responsable: string | null;
  cerradoEn: string;
  fondoInicialCentavos: number;
  esperadoCentavos: number;
  contadoCentavos: number;
  diferenciaCentavos: number;
  diferenciaDeChequesCentavos: number;
  motivo: string | null;
  partidas: { origen: string; medio: string; montoCentavos: number }[];
}

export interface MovimientoLeido {
  fecha: string;
  numero: string;
  caja: string;
  tipo: string;
  concepto: string | null;
  descripcion: string | null;
  medio: string;
  montoCentavos: number;
  confirmacion: string;
  estado: string;
  registradoPor: string | null;
}

export interface CobroAnuladoLeido {
  fechaDeAnulacion: string;
  fecha: string;
  numero: string;
  cliente: string;
  forma: string;
  montoCentavos: number;
  motivo: string;
  registradoPor: string | null;
  anuladoPor: string | null;
  autorizadoPor: string | null;
}

export interface AbonoFueraDeOrdenLeido {
  fecha: string;
  recibo: string;
  cliente: string;
  documento: string;
  emisionDelDocumento: string;
  documentoMasViejo: string;
  emisionDelMasViejo: string;
  montoCentavos: number;
  registradoPor: string | null;
}

export interface ContinuidadLeida {
  numeracion: string;
  prefijo: string;
  anio: number;
  primero: number;
  ultimo: number;
  emitidos: number;
  vigentes: number;
  anulados: number;
  faltantes: number;
  numerosFaltantes: number[];
  /** El número que se fijó para empezar ese año, si se fijó uno. */
  numeroInicial: number | null;
  /** El prefijo de la numeración a la que sustituyó y el de la que la sustituyó. */
  reemplazaA: string | null;
  reemplazadaPor: string | null;
}

/** Un documento de control que el auditor va a preguntar: por su fecha o por cuándo se registró. */
export interface DocumentoPorRevisarLeido {
  numeracion: string;
  numero: string;
  fecha: string;
  registradoEl: string;
  fechaAnteriorAlPrevio: boolean;
  despuesDelCierre: boolean;
}
