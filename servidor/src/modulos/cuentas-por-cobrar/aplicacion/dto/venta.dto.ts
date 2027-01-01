import type { CausaDeAnulacionDeFactura } from '../../dominio/anulacion-de-venta-con-factura.js';
import type { DevolucionPedida } from '../../dominio/devolucion-de-venta-directa.js';
import type { MotivoDeVencido } from '../../dominio/lotes-vencidos.js';
import type { CausaConcreta, DestinoGuardado, MercaderiaDeAnulacion } from '../../dominio/descarga-de-venta.js';
import type { LineaPedida } from '../../dominio/calculo-de-lineas.js';
import type { MotivoAdmitido } from '../../dominio/motivo-y-fecha-de-venta.js';
import type { PagoPedido } from '../../dominio/pagos-de-venta.js';
import type { AnticipoPedido } from '../../dominio/cobros/anticipos.js';
import type { CondicionDeVenta, EntregaDeVenta } from '../../dominio/condicion-de-venta.js';
import type { FacturaElectronicaDto } from '../../dominio/factura-electronica.js';
import type { ReciboDeCobroDto } from './cobro.dto.js';
import type { FacturaLigadaDto } from './liga.dto.js';

/** Lo que se recibe para registrar una venta de control, ya validado en su forma. */
export interface SolicitudDeVenta {
  cajaId: string;
  formaId: string;
  /** Lo genera quien abre la venta; sirve para que un reintento no la duplique (§4.7). */
  claveDeIdempotencia: string;
  /** Nulo: «Cliente de mostrador». */
  clienteId: string | null;
  lineas: LineaPedida[];
  pagos: PagoPedido[];
  motivoDeControl: MotivoAdmitido | null;
  motivoDeControlTexto: string | null;
  /** Nulo: hoy. Otra fecha exige `ventas.retrofechar` y su motivo. */
  fecha: string | null;
  motivoDeRetrofecha: string | null;
  /** La autorización de un encargado para un descuento sobre el tope sin permiso (`descuento`). */
  autorizacionDeDescuentoId: string | null;
  /** La autorización de una segunda persona para retrofechar a un año anterior (`retrofechar_a_anio_cerrado`). */
  autorizacionDeRetrofechaId: string | null;
  /** La autorización de una segunda persona para una venta de la caja directa sobre el tope (`cobro_directo_sobre_tope`). */
  autorizacionDeCobroDirectoId: string | null;
  /** Con `inventario.lote_vencido = autorizar`: la segunda persona y para qué sale el lote vencido. */
  autorizacionDeLoteVencidoId?: string | null;
  motivoDeLoteVencido?: MotivoDeVencido | null;
  /** La explicación, obligatoria con el motivo «otro». */
  motivoDeLoteVencidoTexto?: string | null;
  /** Sin decir nada, `contado`. */
  condicion?: CondicionDeVenta;
  /** `pendiente` es un pedido: no descarga, no es ingreso y no crea cargo hasta entregarse. */
  entrega?: EntregaDeVenta;
  /** Solo un pedido con pago: qué se anticipa. */
  anticipo?: AnticipoPedido | null;
  /** La autorización de una segunda persona para pasar el límite de crédito (`exceder_limite`). */
  autorizacionDeLimiteId?: string | null;
}

/** Lo que se recibe para entregar un pedido. */
export interface SolicitudDeEntrega {
  ventaId: string;
  /** Lo que se cobra al entregar. */
  pagos: PagoPedido[];
  motivoDeControl: MotivoAdmitido | null;
  motivoDeControlTexto: string | null;
  /** Los lotes que se entregan de cada línea que maneja lotes, con su cantidad si salen de varios. */
  lotes: { lineaId: string; loteId: string; cantidad?: string | undefined }[];
  /** «El lote no está en la lista»: las líneas cuyo lote se elegirá al descargar. */
  lotesPorRegistrar?: string[];
  autorizacionDeLimiteId: string | null;
  autorizacionDeLoteVencidoId?: string | null;
  motivoDeLoteVencido?: MotivoDeVencido | null;
  motivoDeLoteVencidoTexto?: string | null;
  /** La autorización de una segunda persona para cobrar al entregar sobre el tope en la venta directa. */
  autorizacionDeCobroDirectoId?: string | null;
}

/** Lo que se recibe para anular una venta. */
export interface SolicitudDeAnulacion {
  ventaId: string;
  motivo: string;
  /** Obligatoria en una venta con factura; una de control no la lleva. */
  causa?: CausaDeAnulacionDeFactura | null | undefined;
  /** Con la causa `fel_anulada_en_la_sat`: el día en que la SAT la anuló. */
  fechaDeAnulacionSat?: string | null | undefined;
  /** La autorización de una segunda persona (`anular_venta`), o la autoaprobada de un negocio de una sola persona. */
  autorizacionId: string;
  /** «¿Volvió la mercadería?»; obligatoria si la venta lleva mercadería (§11.2). */
  mercaderia?: MercaderiaDeAnulacion | null;
  /**
   * La referencia de lo devuelto sin ser efectivo y quién recibió el dinero; en la venta sin caja, además con qué se
   * regresó cada pago (`partes`).
   */
  devolucion?: (DevolucionPedida & { referencia?: string | null | undefined }) | null;
  /** La aceptación de quien responde por el turno de donde sale la devolución (`aceptar_devolucion`). */
  autorizacionDeDevolucionId?: string | null;
}

export interface LineaDeVentaDto {
  id: string;
  orden: number;
  /** La línea del combo a la que pertenece, si es un componente. */
  lineaDeComboId: string | null;
  productoId: string;
  descripcion: string;
  tipo: string;
  descarga: string;
  cantidad: string;
  precioUnitario: string;
  /** El precio normal ese día si al vender se escribió otro; nulo si no. */
  precioDeReferencia: string | null;
  /** El precio se pactó en la venta; el menor sin autorización no se muestra. */
  precioPactado: boolean;
  /** Se pidió por monto: cantidad por precio no da justo el total. */
  porMonto: boolean;
  /** El símbolo de su unidad, solo si se vendió por peso o volumen. */
  unidad?: string;
  descuento: string;
  total: string;
  claseFiscal: string;
  /** `pendiente`: se vendió sin existencia y está por descargar. */
  estadoDeDescarga: string;
}

export interface PagoDeVentaDto {
  id: string;
  medioId: string;
  medio: string;
  monto: string;
  recibido: string | null;
  vuelto: string | null;
  referencia: string | null;
  bancoDelCheque: string | null;
  vigente: boolean;
  /** El turno donde entró; nulo en la venta directa. */
  turno: NumeroDeTurnoDto | null;
  /** Devuelto desde otro turno al anular la venta: cuándo, en cuál y con qué referencia. */
  devuelto: { fecha: string; turnoId: string; turno: NumeroDeTurnoDto; referencia: string | null } | null;
  /** Solo en la venta directa anulada: con qué se devolvió y quién recibió el dinero. */
  referenciaDeDevolucion: string | null;
  recibioLaDevolucion: string | null;
  /** El cheque de este pago fue rechazado: no cuenta como pagado ni se devuelve al anular. */
  chequeRechazado: boolean;
}

/** Un turno como lo nombra la pantalla: «15/2026». */
export interface NumeroDeTurnoDto {
  numero: number;
  anioDeNumero: number;
}

/** El ajuste o la salida especial que reemplazó la salida de una venta anulada; nunca lleva costos. */
export interface DocumentoDeInventarioDeVentaDto {
  documentoId: string;
  clase: 'ajuste' | 'salida_especial';
  /** El del ajuste, si lo hay; si no, el de la salida especial. */
  numero: number;
  estado: 'vigente' | 'anulado';
  ajusteId: string | null;
  requiereFactura: boolean;
}

export interface FacturaDeVentaDto {
  tipoDte: string;
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
  /** `sin_verificar`: transcrita, todavía sin comparar con la SAT. */
  verificacion: string;
  estadoSat: 'vigente' | 'anulado' | 'rechazado';
  /** En la ficha: su mes ya estaba cerrado en Contabilidad al registrarla y la partida quedó aquí. */
  partidaEn?: string | null;
}

/** Una venta tal como la ve el usuario; el dinero viaja como texto. */
export interface VentaDto {
  id: string;
  cajaId: string;
  turnoId: string | null;
  formaId: string;
  clase: 'formal' | 'control';
  numero: number;
  anioDeNumero: number;
  /** «CV-000123», tal como se imprime; nunca lleva la palabra «serie» (§25.6). */
  numeroImpreso: string | null;
  vendidaEn: string;
  fecha: string;
  entrega: 'entregada' | 'pendiente';
  clienteId: string | null;
  nombreDelCliente: string;
  condicion: 'contado' | 'credito' | 'mixto';
  subtotal: string;
  descuento: string;
  total: string;
  /** Lo devuelto y todavía vigente, y lo que queda de la venta. */
  devuelto?: string;
  neto?: string;
  motivoDeControl: string | null;
  motivoDeControlTexto: string | null;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** Nulo: vigente o anulada sin mercadería. */
  destinoDeLaMercaderia: DestinoGuardado | null;
  causaDelDestino: CausaConcreta | null;
  /** Vacía si quien mira no ve la bodega. */
  documentosDeInventario: DocumentoDeInventarioDeVentaDto[];
  vendidaPor: string;
  /** El nombre de la persona que vendió, para el comprobante; el id interno no se muestra. */
  vendidaPorNombre: string;
  /** Si la empresa estaba inscrita cuando se tomó; decide si la entrega vuelve a pedir el motivo de control. */
  inscritaAlVender?: boolean;
  /** Solo al abrir un pedido pendiente: la entrega exigirá elegir el motivo de control. */
  pideMotivoAlEntregar?: boolean;
  lineas: LineaDeVentaDto[];
  pagos: PagoDeVentaDto[];
  /** La factura de una venta formal; nulo en las de control. */
  factura?: FacturaDeVentaDto | null;
  /** La factura del Libro de ventas con la que se ligó la venta anotada sin factura; nulo si no tiene. */
  facturaLigada?: FacturaLigadaDto | null;
  /** Solo en la ficha: si admite «Registrar su factura», desde qué día se entregó; nulo si no. */
  suFactura?: { entregadaEl: string } | null;
  /** Solo en la ficha de una venta con certificador. */
  facturaElectronica?: FacturaElectronicaDto;
  /** Certificada, con Factura electrónica apagada: solo se baja su XML. */
  soloQuedaElXml?: true;
  /** Solo mientras su factura con certificador no ha salido. */
  pendienteDeCertificar?: true;
  /** Lo que quien registra, entrega o anula debe saber (mercadería, límite de crédito, anticipo). */
  avisos?: string[];
  /** Al registrar, entregar o pedirlos: los recibos de pago que nacieron de la venta. */
  recibos?: ReciboDeCobroDto[];
}
