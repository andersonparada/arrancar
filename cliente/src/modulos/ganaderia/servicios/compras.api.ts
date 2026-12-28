import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Especie } from '../composables/especies';
import type { Proposito, Sexo } from './animales.api';
import type { DocumentoDeRespaldo } from './documentos-de-respaldo.api';

export type EstadoDeRegistro = 'vigente' | 'anulado';

/** Un aviso del servidor que no impidió guardar (factura especial, guía faltante, DIIO ya usado…). */
export interface AvisoDeSalida {
  codigo: string;
  mensaje: string;
}

/**
 * Una compra de ganado tal como la manda el servidor. Sin el permiso de ver precios, el servidor quita `precioTotal`,
 * `precioIncluyeIva` y `moneda`.
 */
export interface Compra {
  id: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  localidadId: string;
  proveedorId: string | null;
  proveedor: string;
  cabezas: number;
  /** Fue de cabezas de lotes y no de animales con arete. */
  porLotes: boolean;
  pesoTotalKg: string | null;
  precioTotal?: string | null;
  moneda?: string | null;
  precioIncluyeIva?: boolean | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  estado: EstadoDeRegistro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
  lineasDelLibro: number;
}

export interface LineaDeCompra {
  id: string;
  lineaDeDocumentoId: string;
  documentoDeCompraId: string;
}

export interface AnimalDeCompra {
  id: string;
  arete: string | null;
  categoria: string;
  estado: string;
}

export interface LineaDeLoteComprada {
  loteId: string;
  categoria: string;
  cabezas: number;
  pesoTotalKg: string | null;
}

export interface FichaDeCompra extends Compra {
  lineasDeLote?: (LineaDeLoteComprada & { loteCodigo: string })[];
  animales: AnimalDeCompra[];
  lineas: LineaDeCompra[];
  documentos: DocumentoDeRespaldo[];
}

/** Una línea vigente del Libro de compras que ninguna compra de ganado tiene ligada. */
export interface LineaDelLibro {
  lineaDeDocumentoId: string;
  documentoDeCompraId: string;
  numeroDeLinea: number;
  descripcion: string | null;
  total: string;
  proveedorId: string;
  proveedor: string;
  serie: string | null;
  numeroDelDocumento: string;
  fechaDeEmision: string;
}

/** Un animal que entra por la compra: la finca, la fecha, el origen y la propiedad los pone la compra. */
export interface AnimalComprado {
  arete: string | null;
  nombre: string | null;
  especie: Especie;
  sexo: Sexo;
  proposito: Proposito;
  castrado: boolean;
  razaId: string | null;
  categoria: string | null;
  parcelaId: string | null;
}

export interface DatosDeCompra {
  fecha: string;
  localidadId: string;
  proveedorId: string | null;
  proveedor: string | null;
  pesoTotalKg: string | null;
  precioTotal: string | null;
  moneda: string | null;
  precioIncluyeIva: boolean | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  observaciones: string | null;
  animales: AnimalComprado[];
  /** Cabezas que entran a lotes por cabezas; una compra lleva esto o animales, no los dos. */
  lineasDeLote?: LineaDeLoteComprada[];
  /** Obligatoria con cabezas: repetirla no las cuenta dos veces. */
  claveDeCaptura?: string;
}

export interface FiltrosDeCompras {
  localidadId?: string;
  estado?: EstadoDeRegistro;
  desde?: string;
  hasta?: string;
  /** Las que hay que comprobar en la contabilidad: vigentes, sin factura ligada y de días anteriores. */
  sinFactura?: boolean;
}

export interface FiltrosDeLineasDelLibro {
  terceroId?: string;
  texto?: string;
  desde?: string;
  hasta?: string;
}

const RUTA = '/ganaderia/compras';

export class ApiCompras {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeCompras = {}) {
    return this.http.obtener<Compra[]>(RUTA, { ...filtros });
  }

  obtener(id: string) {
    return this.http.obtener<FichaDeCompra>(`${RUTA}/${id}`);
  }

  registrar(datos: DatosDeCompra) {
    return this.http.crear<{ compra: FichaDeCompra; avisos: AvisoDeSalida[] }>(RUTA, { ...datos, lineasDelLibro: [] });
  }

  lineasDelLibro(filtros: FiltrosDeLineasDelLibro = {}) {
    return this.http.obtener<LineaDelLibro[]>(`${RUTA}/lineas-del-libro`, { ...filtros });
  }

  ligarLineas(id: string, lineas: Pick<LineaDelLibro, 'lineaDeDocumentoId' | 'documentoDeCompraId'>[]) {
    return this.http.crear<FichaDeCompra>(`${RUTA}/${id}/lineas`, { lineas });
  }

  quitarLinea(id: string, lineaId: string) {
    return this.http.eliminar<FichaDeCompra>(`${RUTA}/${id}/lineas/${lineaId}`);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<FichaDeCompra>(`${RUTA}/${id}/anulacion`, { motivo });
  }
}

export const apiCompras = new ApiCompras(clienteHttp);
