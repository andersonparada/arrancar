import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type RespaldoDeMargen = 'dictamen' | 'control';
export type TipoDeEmisor = 'profesional_independiente' | 'institucion';
export type EstadoDeMargen = 'vigente' | 'por_empezar' | 'vencido' | 'anulado';

export interface ArticuloDelMargen {
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  bodegaId: string | null;
  bodegaNombre: string | null;
  porcentaje: string;
  conversion: string | null;
}

/** El dictamen de un experto, o un porcentaje de control, con lo que vale. No se edita: se anula. */
export interface MargenDeMerma {
  id: string;
  respaldo: RespaldoDeMargen;
  emisor: string | null;
  tipoDeEmisor: TipoDeEmisor | null;
  profesion: string | null;
  colegiado: string | null;
  fechaDelDictamen: string | null;
  archivoId: string | null;
  valeDesde: string;
  valeHasta: string;
  finPuestoPorLaEmpresa: boolean;
  condiciones: string | null;
  estado: EstadoDeMargen;
  motivoDeAnulacion: string | null;
  articulos: ArticuloDelMargen[];
  avisos: string[];
}

export interface ArticuloSolicitado {
  articuloId: string;
  bodegaId: string | null;
  porcentaje: string;
  conversion: string | null;
}

export interface DatosDeMargen {
  respaldo: RespaldoDeMargen;
  emisor: string | null;
  tipoDeEmisor: TipoDeEmisor | null;
  profesion: string | null;
  colegiado: string | null;
  esIndependiente: boolean;
  fechaDelDictamen: string | null;
  archivoId: string | null;
  valeDesde: string;
  /** Nulo si el dictamen no trae fecha de fin: el servidor pone un año. */
  valeHasta: string | null;
  condiciones: string | null;
  articulos: ArticuloSolicitado[];
}

const RUTA = '/inventarios/mermas';

export class ApiMermas {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<MargenDeMerma[]>(RUTA);
  }

  /** Sube el PDF sin ligarlo todavía: se liga al registrar. */
  subirDictamen(archivo: File) {
    return this.http.subir<{ archivoId: string }>(`${RUTA}/dictamenes`, archivo);
  }

  registrar(datos: DatosDeMargen) {
    return this.http.crear<MargenDeMerma>(RUTA, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<MargenDeMerma>(`${RUTA}/${id}/anular`, { motivo });
  }

  abrirDictamen(id: string) {
    return this.http.descargar(`${RUTA}/${id}/dictamen`);
  }
}

export const apiMermas = new ApiMermas(clienteHttp);
