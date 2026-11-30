import type { HojaDeSuperficie } from '../../dominio/superficie-por-localidad-y-uso.js';
import type { ContratoParaVigencia } from '../../dominio/vigencia-de-contrato.js';
import type { FilaDeHistorialDeUsoDto, FilaDeParcelaIncompletaDto, PagadorDelIusiDto } from '../dto/reportes.dto.js';

/** El valor de una serie tal como está guardado (el reporte le suma la antigüedad). */
export interface ValorGuardadoParaReporte {
  vigenteDesde: string;
  origen: string;
  valorTerreno: string | null;
  valorConstrucciones: string | null;
  valorCultivosPermanentes: string | null;
  valorTotal: string;
  categoriaIusi: string | null;
  documento: string | null;
}

/** Un inmueble activo con el valor vigente de cada fuente. */
export interface InmuebleParaReporte {
  inmuebleId: string;
  nombre: string;
  situacionRegistral: 'inscrito' | 'posesorio';
  registro: 'general' | 'segundo' | null;
  numeroDeFinca: string | null;
  folio: string | null;
  libro: string | null;
  titularidad: 'propia' | 'copropiedad' | 'de_tercero';
  matriculaFiscal: string | null;
  codigoCatastral: string | null;
  localidadNombre: string | null;
  matricula: ValorGuardadoParaReporte | null;
  catastro: ValorGuardadoParaReporte | null;
}

/** Un contrato no anulado sobre parcelas de un inmueble, con lo que hace falta para saber si rige en una fecha. */
export interface PagadorDelIusiGuardado extends PagadorDelIusiDto, ContratoParaVigencia {
  inmuebleId: string;
}

export interface FiltroDeSuperficieLeido {
  fecha: string;
  localidadId?: string;
  uso?: string;
}

export interface FiltroDeHistorialLeido {
  desde?: string;
  hasta?: string;
  localidadId?: string;
  uso?: string;
}

export interface FiltroDeInmueblesLeido {
  /** La fecha en que rigen los valores. */
  fecha: string;
  titularidad?: string;
  localidadId?: string;
}

/**
 * Lecturas de los reportes sobre parcelas. Todas se hacen dentro de la transacción del operador: la seguridad por
 * empresa y por localidad ya limita lo que ve.
 */
export interface LecturasDeReportesDeParcelas {
  /** Las parcelas activas sin subparcelas activas, con su medición vigente y su uso a la fecha. */
  hojasDeSuperficie(filtro: FiltroDeSuperficieLeido): Promise<HojaDeSuperficie[]>;
  /**
   * Los códigos de las parcelas activas con medición vigente a la fecha que tienen subparcelas hoja activas sin
   * medición a esa fecha (el reporte de superficie cuenta solo las hojas).
   */
  madresConHijasSinMedicion(filtro: Pick<FiltroDeSuperficieLeido, 'fecha' | 'localidadId'>): Promise<string[]>;
  /** Los períodos de uso que se traslapan con el intervalo pedido, por parcela y fecha. */
  historialDeUsos(filtro: FiltroDeHistorialLeido): Promise<FilaDeHistorialDeUsoDto[]>;
  /** Las parcelas activas sin inmueble ligado o sin medición vigente. */
  parcelasIncompletas(localidadId: string | undefined): Promise<FilaDeParcelaIncompletaDto[]>;
  /** Si el operador solo ve las localidades que se le asignaron. */
  alcanceLimitado(): Promise<boolean>;
}

/** Lecturas de los reportes sobre inmuebles y contratos. */
export interface LecturasDeReportesDeTenencia {
  /** Los m² que cubre cada contrato: lo que dice por parcela o, si no dice, la superficie total de la parcela. */
  superficiesDeContratos(contratoIds: string[]): Promise<Map<string, string>>;
  inmueblesConValores(filtro: FiltroDeInmueblesLeido): Promise<InmuebleParaReporte[]>;
  /** Los contratos no anulados sobre parcelas de inmuebles, para saber quién paga el IUSI. */
  pagadoresDelIusi(): Promise<PagadorDelIusiGuardado[]>;
}
