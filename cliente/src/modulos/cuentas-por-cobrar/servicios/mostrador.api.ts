import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { ClienteDeCaja } from './tipos-de-pagos-en-caja';

export interface CajaDelMostrador {
  id: string;
  nombre: string;
  clase: 'con_turno' | 'directa';
  activa: boolean;
  /** Nulo o ausente: la caja no es de una localidad en particular. */
  localidadId?: string | null;
}

export interface TurnoAbierto {
  id: string;
  cajaId: string;
  numero: number;
  responsable: string;
  estado: 'abierto' | 'cerrado';
}

export interface FormaDelMostrador {
  id: string;
  nombre: string;
  activa: boolean;
  clase: 'control' | 'formal';
  /** La venta con ella pide factura electrónica. */
  certificador?: boolean;
  /** Factura cambiaria: no sirve para cobrar de contado. */
  soloAlCredito?: boolean;
  admiteCredito: boolean;
  tituloDelComprobante: string;
  plantilla: 'ticket_58' | 'ticket_80' | 'media_carta';
  aplicaATodasLasCajas: boolean;
  aplicaATodosLosUsuarios: boolean;
  cajas: { cajaId: string; predeterminada: boolean }[];
  usuarios: string[];
}

export interface ProductoDelMostrador {
  id: string;
  nombre: string;
  codigo: string | null;
  tipo: 'articulo' | 'platillo' | 'servicio' | 'combo' | 'bien_sin_existencia';
  precio: string;
  categoriaDeVenta: string | null;
  activo: boolean;
  articuloId: string | null;
  descarga: 'existencia' | 'receta' | 'ninguna';
  /** Nulo: sin concepto de ingreso, y con factura no se puede anotar en el Libro de ventas. */
  conceptoDeIngresoId?: string | null;
  claseFiscal?: 'gravada' | 'exenta';
  /** Su precio se pacta en cada venta: `precio` es el menor sin autorización y no se muestra al vender. */
  precioAlVender?: boolean;
  fueraDeBodega?: boolean;
  /** Solo en el mostrador: el menú del día del que sale su precio. */
  menuId?: string;
  /** Solo un combo trae componentes; la cantidad es por cada combo. */
  componentes: { productoId: string; cantidad: string }[];
}

/** Un lote con existencia en la bodega de la caja. */
export interface LoteDelMostrador {
  id: string;
  codigo: string;
  fechaDeVencimiento: string | null;
  disponible: string;
}

/** Lo que hay de un artículo, en su unidad base; el servidor nunca manda costos aquí. */
export interface ArticuloDelMostrador {
  articuloId: string;
  unidad: string;
  disponible: string;
  /** Lo que ya se le restó por pérdidas de producción que esperan aprobación. */
  apartado?: string;
  manejaLotes: boolean;
  /** Su unidad es de peso o de volumen: se puede vender por monto. */
  porPesoOVolumen?: boolean;
  lotes: LoteDelMostrador[];
}

export interface ExistenciasDelMostrador {
  cajaId: string;
  controlaExistencias: boolean;
  /** Lo pone el cliente, de los módulos activos: solo con Cultivos los avisos hablan de cosechas y siembras. */
  conCultivos?: boolean;
  /** La fecha de hoy de la empresa y con cuántos días un lote está «por vencer». */
  hoy: string;
  diasDeAviso: number;
  sinExistencia: 'bloquear' | 'descarga_pendiente';
  /** Con `autorizar`, un lote vencido puede salir con la autorización de otra persona. */
  loteVencido?: 'bloquear' | 'autorizar';
  problema: 'caja_sin_bodega' | 'usuario_sin_bodega_de_la_caja' | null;
  bodega: { id: string; nombre: string } | null;
  articulos: ArticuloDelMostrador[];
}

export interface MedioDelMostrador {
  id: string;
  nombre: string;
  claveDeSistema: string | null;
  esEfectivo: boolean;
  pideReferencia: boolean;
  activo: boolean;
}

/** Lo que hoy ofrece cada menú: el precio que se cobrará y cuánto queda del cupo. */
export interface MenuDelMostrador {
  id: string;
  nombre: string;
  renglones: { productoId: string; precio: string; cupo: number | null; queda: number | null }[];
}

export interface RenglonConOpciones {
  renglonId: string;
  nombre: string;
  /** Porciones por cada unidad vendida. */
  veces: number;
  seElige: boolean;
  sePuedeQuitar: boolean;
  articulos: { articuloId: string; nombre: string }[];
}

/** Lo que se pregunta de un producto que se hace al momento. */
export interface OpcionesDeProducto {
  productoId: string;
  renglones: RenglonConOpciones[];
}

/** Todo lo que el mostrador necesita para vender, con solo el permiso de registrar ventas. */
export interface CatalogoServido {
  cajas: CajaDelMostrador[];
  turnosAbiertos: TurnoAbierto[];
  formas: FormaDelMostrador[];
  productos: ProductoDelMostrador[];
  /** Solo si algo que se hace al momento deja elegir o quitar. */
  opciones?: OpcionesDeProducto[];
  medios: MedioDelMostrador[];
  /** La empresa está inscrita: cada venta de control declara su motivo. */
  pideMotivoDeControl: boolean;
  /** La empresa es del régimen general: lo gravado lleva IVA incluido en su precio. */
  preciosConIva?: boolean;
  /** Las que el usuario ve, por nombre: dónde pudo emitirse una factura. */
  localidades?: { id: string; nombre: string }[];
}

/** El crédito de un cliente; `limite` y `disponible` nulos si no tiene límite. */
export interface CreditoDelCliente {
  saldo: string;
  limite: string | null;
  disponible: string | null;
  diasDeCredito: number | null;
  saldoAFavor: string;
}

const RUTA = '/cuentas-por-cobrar';

/** Lo que el mostrador lee del catálogo: cajas, turno, formas, productos y medios de pago. */
export class ApiMostrador {
  constructor(private readonly http: ClienteHttp) {}

  catalogo() {
    return this.http.obtener<CatalogoServido>(`${RUTA}/mostrador`);
  }

  formas() {
    return this.http.obtener<FormaDelMostrador[]>(`${RUTA}/formas`);
  }

  menu() {
    return this.http.obtener<MenuDelMostrador[]>(`${RUTA}/mostrador/menu`);
  }

  /** Lo que hay en la bodega de la caja; es un aviso para quien vende, la venta lo vuelve a revisar. */
  existencias(cajaId: string) {
    return this.http.obtener<ExistenciasDelMostrador>(`${RUTA}/mostrador/${cajaId}/existencias`);
  }

  /** Busca clientes por nombre o NIT para ponerlos en la venta. */
  buscarClientes(buscar: string) {
    return this.http.obtener<ClienteDeCaja[]>(`${RUTA}/mostrador/clientes`, { buscar });
  }

  creditoDelCliente(clienteId: string) {
    return this.http.obtener<CreditoDelCliente>(`${RUTA}/mostrador/clientes/${clienteId}/credito`);
  }
}

export const apiMostrador = new ApiMostrador(clienteHttp);
