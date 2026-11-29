import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { TipoDeDocumento } from './documentos.api';

/** Un DTE de la SAT; el dinero viaja como texto con dos decimales. */
export interface DteDelCuadre {
  id: string;
  autorizacionFel: string;
  tipoDte: string;
  serie: string;
  numero: string;
  fechaEmision: string;
  nombreReceptor: string;
  total: string;
  iva: string;
  estado: 'pendiente' | 'registrado' | 'descartado' | 'bloqueado';
  motivoDeDescarte: string | null;
  anuladoEnLaSatEl: string | null;
}

/** Un DTE junto con el documento del libro que lo registró. */
export interface DteConDocumento extends DteDelCuadre {
  documentoId: string;
  totalDelLibro: string;
  ivaDelLibro: string;
}

export interface AnuladoEnLaSat extends DteConDocumento {
  /** El mes ya se declaró: hay que rectificarlo. */
  rectificar: boolean;
}

/** Un documento vigente con FEL que la SAT no tiene en lo importado. */
export interface DocumentoSinDte {
  id: string;
  tipo: TipoDeDocumento;
  tipoDte: string | null;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  nombreReceptor: string;
  total: string;
  iva: string;
}

/** Las primeras filas de una lista del cuadre y cuántas hay en total. */
export interface SeccionDeCuadre<T> {
  filas: T[];
  total: number;
}

export interface CuadreConLaSat {
  /** `AAAA-MM-01`. */
  periodo: string;
  hayCarga: boolean;
  declarado: boolean;
  vencimientoDeLaDeclaracion: string;
  ultimaImportacion: string | null;
  importacionNoDefinitiva: boolean;
  sinRegistrar: SeccionDeCuadre<DteDelCuadre>;
  sinDte: SeccionDeCuadre<DocumentoSinDte>;
  anuladosEnLaSat: SeccionDeCuadre<AnuladoEnLaSat>;
  montosDistintos: SeccionDeCuadre<DteConDocumento>;
  cuadra: boolean;
  avisos: string[];
}

export class ApiCuadre {
  constructor(private readonly http: ClienteHttp) {}

  /** `periodo` es `AAAA-MM`. */
  obtener(periodo: string) {
    return this.http.obtener<CuadreConLaSat>(`/libro-de-ventas/cuadre/${periodo}`);
  }
}

export const apiCuadre = new ApiCuadre(clienteHttp);
