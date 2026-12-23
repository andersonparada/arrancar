import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { ClienteDeCaja } from './tipos-de-pagos-en-caja';

export interface CajaDelMostrador {
  id: string;
  nombre: string;
  clase: 'con_turno' | 'directa';
  activa: boolean;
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
  clase: 'control';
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
  manejaLotes: boolean;
  lotes: LoteDelMostrador[];
}

export interface ExistenciasDelMostrador {
  cajaId: string;
  controlaExistencias: boolean;
  /** La fecha de hoy de la empresa y con cuántos días un lote está «por vencer». */
  hoy: string;
  diasDeAviso: number;
  sinExistencia: 'bloquear' | 'descarga_pendiente';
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

  cajas() {
    return this.http.obtener<CajaDelMostrador[]>(`${RUTA}/cajas`);
  }

  turnosAbiertos(cajaId: string) {
    return this.http.obtener<TurnoAbierto[]>(`${RUTA}/turnos`, { cajaId, estado: 'abierto' });
  }

  formas() {
    return this.http.obtener<FormaDelMostrador[]>(`${RUTA}/formas`);
  }

  productos() {
    return this.http.obtener<ProductoDelMostrador[]>(`${RUTA}/productos`);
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

  medios() {
    return this.http.obtener<MedioDelMostrador[]>(`${RUTA}/medios-de-pago`);
  }
}

export const apiMostrador = new ApiMostrador(clienteHttp);
