import type { TipoDeRegistro } from './tipos-de-reportes';

/** Lo que responden los reportes de ubicación, revisión y bienes de uso (espejo de los DTO del servidor). */

export interface FilaDeUbicacion {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  tipoDeRegistro: TipoDeRegistro;
  cantidad: number;
  numeroDeSerie: string | null;
  placa: string | null;
  localidadNombre: string | null;
  departamentoNombre: string | null;
  responsable: string | null;
  enBodega: boolean;
}

export interface ActivosPorUbicacion {
  filas: FilaDeUbicacion[];
  totalDeUnidades: number;
}

export interface FilaDeRevision {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  fechaDeAdquisicion: string;
  fechaDeInicioDeUso: string | null;
  costo: string;
  valorEnLibros: string;
  mesesDeAntiguedad: number;
}

export interface RevisionDeActivos {
  corte: string;
  filas: FilaDeRevision[];
}

export interface GrupoDeExistencias {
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

export interface ExistenciasDeBienesDeUso {
  filas: GrupoDeExistencias[];
  total: Pick<GrupoDeExistencias, 'unidadesTotales' | 'enBodega' | 'entregadas' | 'enConstruccion'>;
}

export interface FilaDeBodega {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  tipoDeRegistro: TipoDeRegistro;
  cantidad: number;
  enBodega: boolean;
  localidadNombre: string | null;
  responsable: string | null;
  desde: string;
  mesesEnBodega: number;
  ocioso: boolean;
  valorEnLibros: string;
  pasaDelAviso: boolean;
}

export interface EnBodegaODesasignados {
  mesesDeAviso: number;
  filas: FilaDeBodega[];
}

export interface BienDeResponsiva {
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

export interface ResponsivaDeUnResponsable {
  responsable: string;
  bienes: BienDeResponsiva[];
  totalDeUnidades: number;
}

export interface ResponsivaPorResponsable {
  /** El nombre que la empresa le da a la responsiva. */
  titulo: string;
  fecha: string;
  responsables: ResponsivaDeUnResponsable[];
}
