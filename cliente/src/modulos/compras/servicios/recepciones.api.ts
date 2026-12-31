import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { TipoDeLinea } from './ordenes.api';

export interface LoteDisponible {
  id: string;
  codigo: string;
  fechaDeVencimiento: string | null;
}

export interface LineaPorRecibir {
  lineaId: string;
  descripcion: string;
  unidadNombre: string | null;
  tipo: TipoDeLinea;
  cantidad: string;
  recibida: string;
  pendiente: string;
  entraABodega: boolean;
  manejaLotes: boolean;
  pideVencimiento: boolean;
  lotes: LoteDisponible[];
}

export interface PorRecibir {
  revision: number;
  proveedorNombre: string;
  lineas: LineaPorRecibir[];
  bodegas: { id: string; nombre: string }[];
}

export interface LineaAnotada {
  lineaDeOrdenId: string;
  cantidad: string;
  cantidadRechazada: string;
  loteId: string | null;
  loteNuevo: { codigo: string; fechaDeVencimiento: string | null; fechaDeFabricacion: null } | null;
}

export interface DatosDeRecepcion {
  revision: number;
  fecha: string;
  bodegaId: string | null;
  recibio: string | null;
  numeroDeVale: string | null;
  observaciones: string | null;
  claveDeIdempotencia: string;
  lineas: LineaAnotada[];
}

export interface Recepcion {
  id: string;
  fecha: string;
  estado: 'vigente' | 'anulada';
  recibio: string | null;
  numeroDeVale: string | null;
  observaciones: string | null;
  mismaPersona: boolean;
  documentoDeInventarioId: string | null;
  motivoDeAnulacion: string | null;
  lineas: {
    lineaDeOrdenId: string;
    descripcion: string;
    unidadNombre: string | null;
    cantidad: string;
    cantidadRechazada: string;
  }[];
}

/** Lo que llegó de las órdenes de compra. */
export class ApiRecepciones {
  private readonly ordenes = '/compras/ordenes';

  constructor(private readonly http: ClienteHttp = clienteHttp) {}

  porRecibir = (ordenId: string): Promise<PorRecibir> => this.http.obtener(`${this.ordenes}/${ordenId}/por-recibir`);
  deLaOrden = (ordenId: string): Promise<Recepcion[]> => this.http.obtener(`${this.ordenes}/${ordenId}/recepciones`);
  anotar = (ordenId: string, datos: DatosDeRecepcion): Promise<{ recepcion: Recepcion; avisos: string[] }> =>
    this.http.crear(`${this.ordenes}/${ordenId}/recepciones`, datos);
  anular = (id: string, motivo: string): Promise<Recepcion> =>
    this.http.crear(`/compras/recepciones/${id}/anular`, { motivo });
}

export const apiRecepciones = new ApiRecepciones();
