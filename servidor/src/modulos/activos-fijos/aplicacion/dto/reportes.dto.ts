import type { TipoDeRegistro } from '../../dominio/tipos-de-activo.js';

/** Las cifras de los dos libros de un activo o de un total, con dos decimales. */
export interface SumasDeLibrosDto {
  costo: string;
  depreciacionAcumuladaContable: string;
  valorEnLibros: string;
  baseFiscal: string;
  depreciacionAcumuladaFiscal: string;
  valorFiscalPorDepreciar: string;
}

export interface FilaDeRegistroDto extends SumasDeLibrosDto {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  estado: string;
  fechaDeAdquisicion: string;
  fechaDeInicioDeUso: string | null;
  documentoDeOrigen: string | null;
  proveedor: string | null;
  localidadNombre: string | null;
  departamentoNombre: string | null;
  responsable: string | null;
}

export interface TotalDeClaseDeRegistroDto extends SumasDeLibrosDto {
  clase: string;
}

/** «Registro de activos fijos» (auxiliar): el que cuadra con el mayor al mes de corte. */
export interface RegistroDeActivosDto {
  corte: string;
  filas: FilaDeRegistroDto[];
  totalesPorClase: TotalDeClaseDeRegistroDto[];
  total: SumasDeLibrosDto;
}

export interface FilaDelCuadroDto {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  valorEnLibros: string;
  valorFiscalPorDepreciar: string;
  diferenciaTemporaria: string;
}

/** Lo que el cuadro dice del ISR sobre las utilidades: solo cifras, el reporte no calcula el impuesto (A2). */
export interface IsrDelCuadroDto {
  /** La depreciación fiscal del año hasta el corte, deducible por omisión (V-4), con la de los bienes ociosos incluida. */
  depreciacionFiscalDelAnio: string;
  /** De la cuota fiscal del año, la de los bienes ociosos: riesgo de no deducibilidad (art. 25), solo informativa. */
  cuotaFiscalDeBienesOciosos: string;
  /** El activo neto contable al cierre de diciembre del año anterior; `null` si ese mes no está cerrado. */
  activoNetoContableDelAnioAnterior: string | null;
  cierreDelAnioAnterior: string;
}

/** «Cuadro fiscal y contable»: valor en libros contra valor fiscal por depreciar, por activo. */
export interface CuadroFiscalYContableDto {
  corte: string;
  anio: number;
  filas: FilaDelCuadroDto[];
  total: Pick<FilaDelCuadroDto, 'valorEnLibros' | 'valorFiscalPorDepreciar' | 'diferenciaTemporaria'>;
  isr: IsrDelCuadroDto | null;
}

export interface FilaDeUbicacionDto {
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

/** «Activos por localidad y responsable»: la lista para firmar responsivas y para el inventario. */
export interface ActivosPorUbicacionDto {
  filas: FilaDeUbicacionDto[];
  totalDeUnidades: number;
}

export interface FilaDeRevisionDto {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  fechaDeAdquisicion: string;
  fechaDeInicioDeUso: string | null;
  costo: string;
  valorEnLibros: string;
  /** Meses desde que se adquirió (obras) o desde que se puso en uso (totalmente depreciados) hasta el corte. */
  mesesDeAntiguedad: number;
}

/** «Activos totalmente depreciados en uso» y «Obras en construcción»: para revisar vidas útiles y obras viejas. */
export interface RevisionDeActivosDto {
  corte: string;
  filas: FilaDeRevisionDto[];
}
