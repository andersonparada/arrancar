import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Baja } from './bajas.api';
import type { AvisoDeSalida, EstadoDeRegistro } from './compras.api';
import type { DocumentoDeRespaldo } from './documentos-de-respaldo.api';

export type ModuloDeDocumentoDeVenta = 'libro-de-ventas' | 'cuentas-por-cobrar';

/**
 * Una venta de ganado tal como la manda el servidor. Sin el permiso de ver precios, el servidor quita `precioPorKg`,
 * `precioTotal` y `moneda`.
 */
export interface Venta {
  id: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  localidadId: string;
  clienteId: string | null;
  cliente: string;
  cabezas: number;
  /** Fue de cabezas de lotes y no de animales con arete. */
  porLotes: boolean;
  /** Solo si la venta tiene documento y se pudo leer. */
  documentoLigado?: DocumentoLigado;
  pesoTotalKg: string | null;
  precioPorKg?: string | null;
  precioTotal?: string | null;
  moneda?: string | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  moduloDelDocumento: ModuloDeDocumentoDeVenta | null;
  documentoDeVentaId: string | null;
  ligadaEn: string | null;
  documentoAnulado: boolean;
  estado: EstadoDeRegistro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
  /** El servidor dice si está vigente y sin documento que valga (desde el día siguiente a la venta). */
  sinDocumento: boolean;
  diasSinDocumento: number | null;
  /** Pasó el plazo para ligar el documento. */
  enRojo: boolean;
}

/** El documento ligado y en qué no coincide con la venta; los montos son nulos sin permiso de verlos. */
export interface DocumentoLigado {
  numero: string;
  /** La factura de una venta de Ventas y cobros, si la tiene y su número es otro. */
  factura?: string | null;
  fecha: string;
  cliente: string;
  total: string | null;
  moneda: string | null;
  otroComprador: boolean;
  otroMonto: boolean;
}

export interface FichaDeVenta extends Venta {
  bajas: Baja[];
  documentos: DocumentoDeRespaldo[];
}

/** Quien vende, consume o dona ganado en retiro de carne dice por qué (10 a 300 letras). */
export interface ForzadoDeRetiro {
  motivo: string;
}

export interface DatosDeVenta {
  fecha: string;
  animalIds: string[];
  clienteId: string | null;
  cliente: string | null;
  pesoTotalKg: string | null;
  precioPorKg: string | null;
  precioTotal: string | null;
  moneda: string | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  observaciones: string | null;
  forzarRetiro: ForzadoDeRetiro | null;
  /** Cabezas de lotes por cabezas; una venta lleva esto o animales, no los dos. */
  lineasDeLote?: { loteId: string; categoria: string; cabezas: number }[];
  claveDeCaptura?: string;
}

/** Cómo se encuentra el documento: por la autorización FEL o por el número de la venta de control y su fecha. */
export interface DatosDeLigaDeVenta {
  modulo: ModuloDeDocumentoDeVenta;
  referencia: string;
  fecha: string | null;
}

/** Un documento que se puede elegir para ligar; sin permiso de ver las ventas, `total` y `moneda` llegan nulos. */
export interface DocumentoParaLigar {
  referencia: string;
  numero: string;
  fecha: string;
  cliente: string;
  delCliente: boolean;
  total: string | null;
  moneda: string | null;
}

export interface FiltrosDeVentas {
  localidadId?: string;
  estado?: EstadoDeRegistro;
  desde?: string;
  hasta?: string;
  sinDocumento?: boolean;
}

const RUTA = '/ganaderia/ventas';

export class ApiVentas {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeVentas = {}) {
    return this.http.obtener<Venta[]>(RUTA, { ...filtros });
  }

  obtener(id: string) {
    return this.http.obtener<FichaDeVenta>(`${RUTA}/${id}`);
  }

  registrar(datos: DatosDeVenta) {
    return this.http.crear<{ venta: FichaDeVenta; avisos: AvisoDeSalida[] }>(RUTA, datos);
  }

  documentosParaLigar(id: string, modulo: ModuloDeDocumentoDeVenta) {
    return this.http.obtener<{ documentos: DocumentoParaLigar[] }>(`${RUTA}/${id}/documentos-para-ligar`, { modulo });
  }

  ligar(id: string, datos: DatosDeLigaDeVenta) {
    return this.http.crear<FichaDeVenta>(`${RUTA}/${id}/documento`, datos);
  }

  desligar(id: string) {
    return this.http.eliminar<FichaDeVenta>(`${RUTA}/${id}/documento`);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<FichaDeVenta>(`${RUTA}/${id}/anulacion`, { motivo });
  }
}

export const apiVentas = new ApiVentas(clienteHttp);
