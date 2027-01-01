import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { ArchivoDescargado } from '@/modulos/core/servicios/cliente-http';

export type EstadoDeOrden = 'borrador' | 'por_autorizar' | 'vigente' | 'cerrada' | 'anulada';
export type TipoDeLinea = 'bien' | 'servicio';
export type DestinoDelCosto = 'gasto' | 'inventario' | 'activo_fijo';

export interface LineaPedida {
  /** Solo al corregir: la línea que ya estaba, para que conserve lo recibido. */
  id?: string;
  tipo: TipoDeLinea;
  destinoDelCosto: DestinoDelCosto;
  conceptoId: string;
  descripcion: string;
  articuloId: string | null;
  unidadId: string | null;
  cantidad: string;
  precioUnitario: string | null;
  montoEstimado: string | null;
  precioConIva: boolean;
  exento: boolean;
  combustible: { combustibleId: string; galones: string } | null;
}

export interface DatosDeOrden {
  proveedorId: string;
  fecha: string;
  fechaEsperada: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  moneda: string;
  tipoDeCambioPactado: string | null;
  condiciones: string | null;
  observaciones: string | null;
  lineas: LineaPedida[];
}

export interface LineaDeOrden extends LineaPedida {
  id: string;
  recibida: string;
  /** Lo que cobran las facturas ligadas, menos las notas de crédito. */
  facturada: string;
  /** Lo que todavía se espera: ni recibido ni cerrado. */
  pendiente: string;
  numero: number;
  total: string | null;
  unidadNombre: string | null;
  cantidadCerrada: string;
}

export interface AvanceDeOrden {
  lineas: number;
  completas: number;
  /** Solo en órdenes de una sola cosa. */
  recibida: string | null;
  pedida: string | null;
  unidadNombre: string | null;
}

export interface OrdenResumen {
  /** Nulo mientras no haya llegado nada. */
  avance: AvanceDeOrden | null;
  id: string;
  numero: number | null;
  anioDeNumero: number | null;
  estado: EstadoDeOrden;
  version: number;
  proveedorId: string;
  proveedorNombre: string;
  fecha: string;
  fechaEsperada: string | null;
  moneda: string;
  productos: string;
  totalConIva: string | null;
}

export interface Desenlace {
  en: string;
  motivo: string;
}

export interface AccionesDeOrden {
  corregir: boolean;
  enviar: boolean;
  compartir: boolean;
  cerrar: boolean;
  anular: boolean;
  eliminar: boolean;
  recibir: boolean;
}

export interface Orden extends OrdenResumen, Omit<DatosDeOrden, 'lineas' | 'proveedorId' | 'fecha' | 'moneda'> {
  proveedorNit: string | null;
  acciones: AccionesDeOrden;
  revision: number;
  cierre: Desenlace | null;
  anulacion: Desenlace | null;
  lineas: LineaDeOrden[];
}

export interface Nombrado {
  id: string;
  nombre: string;
}

export interface ConceptoPedible extends Nombrado {
  tipoPorOmision: TipoDeLinea;
  esInventario: boolean;
  esActivoFijo: boolean;
}

export interface ProductoPedible extends Nombrado {
  unidadBaseId: string;
  unidades: Nombrado[];
}

export interface OpcionesDeOrden {
  proveedores: Nombrado[];
  conceptos: ConceptoPedible[];
  productos: ProductoPedible[];
  conBodega: boolean;
  localidades: Nombrado[];
  departamentos: Nombrado[];
  localidadObligatoria: boolean;
  monedas: string[];
  combustibles: Nombrado[];
}

export interface PedidoAnterior {
  descripcion: string;
  conceptoId: string;
  tipo: TipoDeLinea;
  destinoDelCosto: DestinoDelCosto;
  articuloId: string | null;
  unidadId: string | null;
  unidadNombre: string | null;
  cantidad: string;
  precioUnitario: string | null;
  precioConIva: boolean;
  moneda: string;
  fecha: string;
}

export interface Destinatario {
  origen: 'tercero' | 'contacto';
  origenId: string;
  nombre: string;
  direccion: string;
}

export interface EnvioDeOrden {
  texto: string;
  whatsapp: { nombre: string; numero: string }[];
  destinatarios: Destinatario[];
  correoConfigurado: boolean;
  reemplazaVersion: number | null;
}

export interface Desistimiento {
  motivo: string;
  revision: number;
}

/** Órdenes de compra del servidor. */
export class ApiOrdenes {
  private readonly ruta = '/compras/ordenes';

  constructor(private readonly http: ClienteHttp = clienteHttp) {}

  listar = (): Promise<OrdenResumen[]> => this.http.obtener(this.ruta);
  obtener = (id: string): Promise<Orden> => this.http.obtener(`${this.ruta}/${id}`);
  crear = (datos: DatosDeOrden): Promise<Orden> => this.http.crear(this.ruta, datos);
  corregir = (id: string, datos: DatosDeOrden & { revision: number }): Promise<Orden> =>
    this.http.reemplazar(`${this.ruta}/${id}`, datos);
  // Cerrar, anular y eliminar dicen la revisión que se vio: lo que otro cambió no se pisa.
  eliminar = (id: string, revision: number): Promise<void> => this.http.eliminar(`${this.ruta}/${id}`, { revision });
  enviar = (id: string, revision: number): Promise<Orden> => this.http.crear(`${this.ruta}/${id}/enviar`, { revision });
  cerrar = (id: string, datos: Desistimiento): Promise<Orden> => this.http.crear(`${this.ruta}/${id}/cerrar`, datos);
  cerrarLinea = (id: string, lineaId: string, datos: Desistimiento): Promise<Orden> =>
    this.http.crear(`${this.ruta}/${id}/lineas/${lineaId}/cerrar`, datos);
  anular = (id: string, datos: Desistimiento): Promise<Orden> => this.http.crear(`${this.ruta}/${id}/anular`, datos);
  opciones = (): Promise<OpcionesDeOrden> => this.http.obtener(`${this.ruta}/opciones`);
  anteriores = (proveedorId: string): Promise<PedidoAnterior[]> =>
    this.http.obtener(`${this.ruta}/anteriores`, { proveedorId });
  presupuesto = (id: string): Promise<{ avisos: string[] }> => this.http.obtener(`${this.ruta}/${id}/presupuesto`);
  pdf = (id: string): Promise<ArchivoDescargado> => this.http.descargar(`${this.ruta}/${id}/pdf`);
  envio = (id: string): Promise<EnvioDeOrden> => this.http.obtener(`${this.ruta}/${id}/envio`);
  enviarCorreo = (id: string, destinatarios: Pick<Destinatario, 'origen' | 'origenId'>[]): Promise<void> =>
    this.http.crear(`${this.ruta}/${id}/correo`, { destinatarios });
}

export const apiOrdenes = new ApiOrdenes();
