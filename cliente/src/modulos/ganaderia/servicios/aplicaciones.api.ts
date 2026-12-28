import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type ViaDeAplicacion = 'subcutanea' | 'intramuscular' | 'oral' | 'topica' | 'intramamaria' | 'otra';
export type UnidadDeDosisDeAplicacion = 'ml' | 'cc' | 'g' | 'mg' | 'dosis' | 'tableta' | 'otra';

/** Una aplicación sanitaria tal como la manda el servidor. */
export interface Aplicacion {
  id: string;
  animalId: string;
  arete: string | null;
  /** En las de cabezas de un lote: a cuántas se aplicó. */
  cabezas?: number | null;
  fecha: string;
  productoId: string;
  productoNombre: string;
  motivo: string | null;
  dosis: string | null;
  unidadDeDosis: UnidadDeDosisDeAplicacion | null;
  via: ViaDeAplicacion | null;
  aplicadoPor: string | null;
  retiroDeLecheHasta: string | null;
  retiroDeCarneHasta: string | null;
  /** Solo en la de un lote de aves. */
  retiroDeHuevosHasta?: string | null;
  jornadaId: string | null;
  /** Si descargó inventario, se anula en vez de eliminarse. */
  documentoDeInventarioId: string | null;
  estado: 'vigente' | 'anulada';
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

/** Lo que sale de Inventarios con la aplicación: de qué bodega y cuánto (unidad base del artículo). */
export interface DatosDeDescarga {
  bodegaId: string;
  cantidad: string;
  /** El lote de inventario, obligatorio si el artículo maneja lotes. */
  loteId?: string;
}

/** Lo que se manda para una aplicación; sin días de retiro, el servidor usa los del producto. */
export interface DatosDeAplicacion {
  animalId: string;
  fecha: string;
  productoId: string;
  motivo: string | null;
  dosis: string | null;
  unidadDeDosis: UnidadDeDosisDeAplicacion | null;
  via: ViaDeAplicacion | null;
  aplicadoPor: string | null;
  diasDeRetiroDeLeche: number | null;
  diasDeRetiroDeCarne: number | null;
  /** Identifica el intento: reenviarlo tras una caída de la señal no duplica la aplicación. */
  claveDeCaptura: string | null;
  /** Sin ella la aplicación solo se registra; con ella descuenta del inventario en la misma operación. */
  descarga: DatosDeDescarga | null;
}

export interface AplicacionRegistrada {
  aplicacion: Aplicacion;
  repetido: boolean;
}

/** Un animal que sigue en retiro, con lo que más dura de cada clase. */
export interface AnimalEnRetiro {
  /** Nulo en los lotes por cabezas, que traen su código y cuántas hay. */
  animalId: string | null;
  arete: string | null;
  loteId?: string;
  loteCodigo?: string;
  cabezas?: number;
  localidadId: string;
  retiroDeLecheHasta: string | null;
  retiroDeCarneHasta: string | null;
  retiroDeHuevosHasta?: string | null;
}

export interface SanidadDelAnimal {
  aplicaciones: Aplicacion[];
  retiroDeLecheHasta: string | null;
  retiroDeCarneHasta: string | null;
  enRetiroDeLeche: boolean;
  enRetiroDeCarne: boolean;
}

export interface FiltrosDeEnRetiro {
  clase?: 'leche' | 'carne';
  localidadId?: string;
}

const RUTA = '/ganaderia/aplicaciones';

export class ApiAplicaciones {
  constructor(private readonly http: ClienteHttp) {}

  listarDeLaJornada(jornadaId: string) {
    return this.http.obtener<Aplicacion[]>(RUTA, { jornadaId });
  }

  listarDelLote(loteId: string) {
    return this.http.obtener<Aplicacion[]>(RUTA, { loteId });
  }

  sanidadDelAnimal(animalId: string) {
    return this.http.obtener<SanidadDelAnimal>(`/ganaderia/animales/${animalId}/sanidad`);
  }

  enRetiro(filtros: FiltrosDeEnRetiro = {}) {
    return this.http.obtener<AnimalEnRetiro[]>(`${RUTA}/en-retiro`, { ...filtros });
  }

  registrar(datos: DatosDeAplicacion & { jornadaId: string | null }) {
    return this.http.crear<AplicacionRegistrada>(RUTA, datos);
  }

  /** Todas o ninguna: una serie con una fila mala no guarda nada. */
  registrarEnSerie(jornadaId: string | null, aplicaciones: DatosDeAplicacion[]) {
    return this.http.crear<{ aplicaciones: AplicacionRegistrada[] }>(`${RUTA}/serie`, { jornadaId, aplicaciones });
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Aplicacion>(`${RUTA}/${id}/anulacion`, { motivo });
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiAplicaciones = new ApiAplicaciones(clienteHttp);
