import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { LoteDelMostrador } from './mostrador.api';

export type EstadoPorDescargar = 'pendiente' | 'sin_descargar';

export interface LineaPorDescargar {
  lineaId: string;
  ventaId: string;
  numeroImpreso: string | null;
  fecha: string;
  /** La de la venta o la de entrega, la posterior: con ella sale del inventario. */
  fechaDeDescarga: string;
  cajaId: string;
  caja: string;
  productoId: string;
  descripcion: string;
  cantidad: string;
  dias: number;
  problema: 'caja_sin_bodega' | 'usuario_sin_bodega_de_la_caja' | null;
  bodega: { id: string; nombre: string } | null;
  unidad: string | null;
  disponible: string | null;
  manejaLotes: boolean;
  lotes: LoteDelMostrador[];
}

export interface PorDescargar {
  hoy: string;
  loteVencido: 'bloquear' | 'autorizar';
  lineas: LineaPorDescargar[];
  hayMas: boolean;
}

export interface PedidoDeLinea {
  lineaId: string;
  loteId: string | null;
  autorizacionDeLoteVencidoId: string | null;
  motivoDeLoteVencido: string | null;
}

export interface ResultadoDeLinea {
  lineaId: string;
  descargada: boolean;
  codigo: string | null;
  mensaje: string | null;
}

const RUTA = '/cuentas-por-cobrar/por-descargar';

export class ApiPorDescargar {
  constructor(private readonly http: ClienteHttp) {}

  listar(estado: EstadoPorDescargar) {
    return this.http.obtener<PorDescargar>(RUTA, { estado });
  }

  descargar(lineas: PedidoDeLinea[]) {
    return this.http.crear<ResultadoDeLinea[]>(RUTA, { lineas });
  }
}

export const apiPorDescargar = new ApiPorDescargar(clienteHttp);
