import type { RespaldoDeMargen, TipoDeEmisor } from '../../dominio/margen-de-merma.js';

export interface ArticuloDelMargenDto {
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  bodegaId: string | null;
  bodegaNombre: string | null;
  /** Con 3 decimales, sobre lo vendido. */
  porcentaje: string;
  conversion: string | null;
}

/** Cómo está el porcentaje hoy: lo dice la fecha de la empresa. */
export type EstadoDeMargen = 'vigente' | 'por_empezar' | 'vencido' | 'anulado';

export interface MargenDeMermaDto {
  id: string;
  respaldo: RespaldoDeMargen;
  emisor: string | null;
  tipoDeEmisor: TipoDeEmisor | null;
  profesion: string | null;
  colegiado: string | null;
  esIndependiente: boolean;
  fechaDelDictamen: string | null;
  /** Para abrirlo, o para registrar otro porcentaje con el mismo dictamen. */
  archivoId: string | null;
  valeDesde: string;
  valeHasta: string;
  finPuestoPorLaEmpresa: boolean;
  condiciones: string | null;
  estado: EstadoDeMargen;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  articulos: ArticuloDelMargenDto[];
  /** Lo que conviene saber de lo recién registrado. */
  avisos: string[];
}
