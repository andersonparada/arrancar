import type { TipoDeRegistro } from '../../dominio/tipos-de-activo.js';

export interface GrupoDeExistenciasDto {
  claseNombre: string;
  descripcion: string;
  marca: string | null;
  modelo: string | null;
  tipoDeRegistro: TipoDeRegistro;
  altaConjuntaId: string | null;
  unidadesTotales: number;
  enBodega: number;
  entregadas: number;
  enConstruccion: number;
  conUnidadesSinSerie: boolean;
  costo: string;
  valorEnLibros: string;
}

/** «Existencias de bienes de uso» (AFI): el «stock» por clase, descripción, marca y modelo. */
export interface ExistenciasDeBienesDeUsoDto {
  filas: GrupoDeExistenciasDto[];
  total: Pick<GrupoDeExistenciasDto, 'unidadesTotales' | 'enBodega' | 'entregadas' | 'enConstruccion'>;
}

export interface FilaDeBodegaDto {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  tipoDeRegistro: TipoDeRegistro;
  cantidad: number;
  enBodega: boolean;
  localidadNombre: string | null;
  responsable: string | null;
  /** Desde cuándo está en la bodega (o sin responsable): el último traslado o la disponibilidad. */
  desde: string;
  mesesEnBodega: number;
  ocioso: boolean;
  valorEnLibros: string;
  /** Pasa de `activos-fijos.bodega.meses_de_aviso`: el reporte lo resalta. */
  pasaDelAviso: boolean;
}

/** «En bodega o sin asignar» (AFI; NIIF sección 27): bienes en uso que nadie tiene a su cargo. */
export interface EnBodegaODesasignadosDto {
  mesesDeAviso: number;
  filas: FilaDeBodegaDto[];
}

export interface BienDeResponsivaDto {
  activoId: string;
  codigo: string;
  descripcion: string;
  numeroDeSerie: string | null;
  placa: string | null;
  cantidad: number;
  localidadNombre: string | null;
  departamentoNombre: string | null;
  fechaDeEntrega: string | null;
}

export interface ResponsivaDeUnResponsableDto {
  responsable: string;
  bienes: BienDeResponsivaDto[];
  totalDeUnidades: number;
}

/** «Responsiva por responsable» (AFI): lo que está a cargo de cada persona, con espacio para firmar. */
export interface ResponsivaPorResponsableDto {
  /** El nombre que la empresa le da a la responsiva (`activos-fijos.documentos.nombre_de_responsiva`). */
  titulo: string;
  fecha: string;
  responsables: ResponsivaDeUnResponsableDto[];
}
