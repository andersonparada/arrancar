import type { FiltroDeVentas, PaginacionDeVentas, PaginaDeVentasDto } from '../dto/lista-de-ventas.dto.js';
import type { DevolucionRevisada } from '../../dominio/devolucion-de-venta-directa.js';
import type { PagoPorAnular } from '../../dominio/anulacion-de-venta.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { LineaCalculada, ProductoParaVender } from '../../dominio/calculo-de-lineas.js';
import type { ClaseDeCaja } from '../../dominio/caja.js';
import type { MenusDelDia } from '../../dominio/precio-del-menu.js';
import type { MotivoAdmitido } from '../../dominio/motivo-y-fecha-de-venta.js';
import type { PropiedadesDeMedioDePago } from '../../dominio/medio-de-pago.js';
import type { CausaConcreta, DestinoGuardado, EstadoDeDescarga } from '../../dominio/descarga-de-venta.js';
import type { PagoCalculado } from '../../dominio/pagos-de-venta.js';
import type { VentaDto } from '../dto/venta.dto.js';

export interface LineaParaGuardar extends Omit<LineaCalculada, 'lotes' | 'lotePorRegistrar'> {
  id: string;
  lineaDeComboId: string | null;
  descuentoDadoPor: string | null;
  /** Quién dejó bajar el precio escrito; nulo si no bajó. */
  rebajaAutorizadaPor: string | null;
  estadoDeDescarga: EstadoDeDescarga;
  costoAlRegistrar: string | null;
  /** El documento de Inventarios con el que salió; nulo si no ha salido. */
  documentoDeInventarioId: string | null;
}

export interface PagoParaGuardar extends PagoCalculado {
  id: string;
}

/** El lote que se eligió para una línea, salga ya o quede por descargar. */
export interface LoteParaGuardar {
  lineaId: string;
  loteId: string;
  cantidad: string;
}

/** Una venta lista para guardarse, con sus líneas y sus pagos. */
export interface VentaParaGuardar {
  id: string;
  empresaId: string;
  claveDeIdempotencia: string;
  hashDelContenido: string;
  cajaId: string;
  turnoId: string | null;
  claseDeCaja: ClaseDeCaja;
  formaId: string;
  clase: 'formal' | 'control';
  estadoFiscal: 'no_aplica' | 'transcrito' | 'por_certificar';
  /** A nombre de quién saldrá la factura; solo en lo que se certifica desde la venta. */
  claseDeReceptor?: 'nit' | 'cui' | 'cf';
  nitReceptor?: string;
  nombreDelReceptor?: string;
  /** La factura transcrita de una venta formal. */
  certificacionId: string | null;
  /** El cargo que ya existe (lo creó el Libro de ventas); nulo si se crea después o no hay. */
  cargoId: string | null;
  /** Nulos en la formal: su número es el de la factura. */
  numeracionId: string | null;
  numero: number;
  anioDeNumero: number;
  numeroImpreso: string | null;
  vendidaEn: Date;
  fecha: string;
  condicion: 'contado' | 'credito' | 'mixto';
  entrega: 'entregada' | 'pendiente';
  /** Nula en un pedido todavía sin entregar. */
  entregadaEn: Date | null;
  /** El día en que se entregó; nulo en un pedido sin entregar. */
  fechaDeEntrega: string | null;
  clienteId: string | null;
  nombreDelCliente: string;
  subtotal: string;
  descuento: string;
  total: string;
  inscritaAlVender: boolean;
  regimenIva: string | null;
  regimenIsr: string | null;
  motivoDeControl: MotivoAdmitido | null;
  motivoDeControlTexto: string | null;
  fotoFiscal: Record<string, unknown>;
  vendidaPor: string;
  /** La salida de Inventarios de la venta; nula si nada salió. */
  documentoDeInventarioId: string | null;
  costoAlRegistrar: string | null;
  lineas: LineaParaGuardar[];
  /** Los lotes elegidos de lo entregado. */
  lotes: LoteParaGuardar[];
  pagos: PagoParaGuardar[];
}

/** Lo que se sabe de una venta ya guardada para decidir si un reintento es el mismo. */
export interface VentaConClave {
  id: string;
  hashDelContenido: string;
}

/** Lo de la empresa que la venta copia al venderse; el régimen es nulo si la empresa no tiene historial fiscal. */
export interface FotoFiscalDeLaEmpresa {
  nit: string | null;
  nombre: string;
  regimenIva: string | null;
  regimenIsr: string | null;
}

/** Lo que hace falta de una venta para anularla; la fila queda bloqueada hasta el fin de la transacción. */
export interface VentaParaAnular {
  id: string;
  clase: 'formal' | 'control';
  estadoFiscal: string;
  certificacionId: string | null;
  estado: 'vigente' | 'anulada';
  condicion: 'contado' | 'credito' | 'mixto';
  clienteId: string | null;
  cargoId: string | null;
  cajaId: string;
  claseDeCaja: ClaseDeCaja;
  fecha: string;
  total: string;
  vendidaPor: string;
  /** «CV-000123» o, en una formal, la serie y el número de su factura. */
  numeroImpreso: string | null;
  documentoDeInventarioId: string | null;
  /** Las líneas que se descargaron después de la venta, cada una con su propia salida. */
  salidasPosteriores: { lineaId: string; documentoId: string }[];
  /** Cuántas líneas salieron del kardex y cuántas están por descargar. */
  descargas: { hechas: number; pendientes: number };
  /** Las líneas hechas al momento cuyos ingredientes ya salieron. */
  hechasAlMomento?: string[];
  /** El estado del turno de la venta; nulo en la caja directa. */
  estadoDelTurno: 'abierto' | 'cerrado' | null;
  /** Se tomó como pedido (sigue pendiente o se entregó después). */
  esPedido: boolean;
  fechaDeEntrega: string | null;
  regimenIva: string | null;
  regimenIsr: string | null;
}

export interface DatosDeAnulacion {
  anuladoPor: string;
  motivo: string;
  fechaDeAnulacion: string;
  autorizacionId: string;
  /** Qué pasó con la mercadería (VCJ-4j); nulos sin mercadería. */
  destinoDeLaMercaderia: DestinoGuardado | null;
  causaDelDestino: CausaConcreta | null;
  /** Solo en la venta directa: lo que se anota de la devolución en sus pagos. */
  devolucionDirecta: DevolucionRevisada | null;
}

/** Guarda las ventas. La seguridad por empresa y por alcance de la caja (RLS) limita lo que se ve. */
export interface RepositorioDeVentas {
  /** La venta de esa caja y vendedor con esa clave, si ya existe. */
  buscarPorClave(clave: {
    cajaId: string;
    vendidaPor: string;
    claveDeIdempotencia: string;
  }): Promise<VentaConClave | null>;
  /** @returns `false` si otra venta ya tenía la clave (el reintento a la vez): no se guardó nada. */
  agregar(venta: VentaParaGuardar): Promise<boolean>;
  bloquearParaAnular(ventaId: string): Promise<VentaParaAnular | null>;
  /** Los pagos vigentes con el estado del turno donde entraron. */
  pagosPorAnular(ventaId: string): Promise<PagoPorAnular[]>;
  /** Anula la venta. Sus pagos dejan de contar, salvo los de un turno cerrado, cuyo cierre no se toca. */
  anular(ventaId: string, datos: DatosDeAnulacion): Promise<void>;
  /** Cierra las descargas de una venta anulada: lo hecho queda `revertida` si volvió; lo pendiente, `no_aplica`. */
  cerrarDescargas(ventaId: string): Promise<void>;
  /** Si la venta ya forma parte de una regularización vigente. */
  estaRegularizada(ventaId: string): Promise<boolean>;
  /** Si la cubre la factura del día: a diferencia de las demás ligadas, admite devoluciones (D1-i). */
  montoEnFacturaDelDia(ventaId: string): Promise<number | null>;
  /** «A-123»: la factura del libro ligada con la venta; nulo si no tiene. */
  facturaQueLaCubre(ventaId: string): Promise<string | null>;
  estaRechazadaPorLaSat(ventaId: string): Promise<boolean>;
}

/** La venta completa para mostrarla y para auditar cómo estaba. */
export interface ConsultasDeVentas {
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(ventaId: string): Promise<VentaDto>;
}

/** La lista para encontrar una venta; la seguridad por alcance limita las cajas que se ven. */
export interface ListaDeVentas {
  listar(filtro: FiltroDeVentas, paginacion: PaginacionDeVentas): Promise<PaginaDeVentasDto>;
}

/** Qué usa la empresa de Ventas y cobros (§24.3). */
export interface FuncionesDeLaEmpresa {
  caja: boolean;
  credito: boolean;
  cartera: boolean;
  controlDeExistencias: boolean;
}

export interface ClienteParaVender {
  nombre: string;
  /** Sin NIT ni CUI, o con «CF»: su factura sale a consumidor final. */
  consumidorFinal?: boolean;
}

/** Lo que una venta lee de otras partes del módulo y de otros módulos (siempre con la seguridad de la transacción). */
export interface ConsultasParaVender {
  /** La fila de funciones de la empresa; nula si no se ve (se falla cerrado). */
  funciones(): Promise<FuncionesDeLaEmpresa | null>;
  /** Si el módulo Inventarios está contratado por la cuenta (aunque la función esté apagada). */
  inventariosContratados(cuentaId: string): Promise<boolean>;
  /** Si Recetas y producción está contratado por la cuenta. */
  produccionContratada(cuentaId: string): Promise<boolean>;
  /** Si el módulo Bancos está contratado por la cuenta (§24.8-E: con Bancos, la caja directa solo recibe efectivo). */
  bancosContratados(cuentaId: string): Promise<boolean>;
  /** `cuentas-por-cobrar.cobros.tope_directo` de la empresa, en centavos: sobre ese monto se pide una segunda persona. */
  topeDeCobroDirectoEnCentavos(destino: { cuentaId: string; empresaId: string }): Promise<number>;
  /** `cuentas-por-cobrar.pedidos.habilitados`: si la empresa toma pedidos nuevos. */
  pedidosHabilitados(destino: { cuentaId: string; empresaId: string }): Promise<boolean>;
  /** El id del turno abierto de la caja, con la fila bloqueada para que nadie lo cierre mientras se vende. */
  turnoAbierto(cajaId: string): Promise<string | null>;
  /** Los productos pedidos con sus componentes; los que no existen no vienen. */
  productos(ids: readonly string[]): Promise<ProductoParaVender[]>;
  /** De esos menús, los activos de esa fecha, con el precio del día de cada producto. */
  menus(ids: readonly string[], fecha: string): Promise<MenusDelDia>;
  mediosDePago(ids: readonly string[]): Promise<PropiedadesDeMedioDePago[]>;
  /** §3.9: la empresa tiene NIT de contribuyente o historial fiscal. */
  estaInscrita(empresaId: string): Promise<boolean>;
  /** §3.6: NIT, nombre y régimen de IVA e ISR de la empresa en el mes de la venta, para copiarlos a ella. */
  fotoFiscalDeLaEmpresa(empresaId: string, fecha: string): Promise<FotoFiscalDeLaEmpresa>;
  cliente(clienteId: string): Promise<ClienteParaVender | null>;
}

/** La numeración de control elegida para vender. */
export interface NumeracionElegida {
  id: string;
  prefijo: string;
}

/** Elige la numeración de las ventas de una forma en una caja y la bloquea para compartir (§25.4). */
export interface NumeracionesParaVender {
  /** La de la caja o, si no hay, la general de la forma; activa, con `for share`. Nula si no hay ninguna. */
  elegir(destino: { formaId: string; cajaId: string }): Promise<NumeracionElegida | null>;
}

/** Los avisos de la venta a los demás módulos (Ganadería marca el documento de su venta de ganado como anulado). */
export interface AvisosDeVenta {
  avisarPorAnular(operador: Operador, ventaId: string): Promise<void>;
}
