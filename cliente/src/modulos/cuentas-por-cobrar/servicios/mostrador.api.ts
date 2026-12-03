import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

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
}

export interface MedioDelMostrador {
  id: string;
  nombre: string;
  claveDeSistema: string | null;
  esEfectivo: boolean;
  pideReferencia: boolean;
  activo: boolean;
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

  medios() {
    return this.http.obtener<MedioDelMostrador[]>(`${RUTA}/medios-de-pago`);
  }
}

export const apiMostrador = new ApiMostrador(clienteHttp);
