import type { EstadoDeInventario } from '../../dominio/inventario.js';
import type { EstadoFisico, ResultadoDeConteo } from '../../dominio/linea-de-inventario.js';
import type { PropuestaDeInventario } from '../../dominio/propuestas-de-inventario.js';

/** Cuántos activos hay en cada resultado del conteo. */
export interface ConteoDeInventarioDto {
  esperados: number;
  pendientes: number;
  encontrados: number;
  noEncontrados: number;
  enOtraUbicacion: number;
  sobrantes: number;
}

/** El inventario sin sus renglones, para las listas. */
export interface InventarioResumenDto {
  id: string;
  numero: number;
  anioDeNumero: number;
  localidadId: string | null;
  /** `null` = toda la empresa. */
  localidadNombre: string | null;
  fechaDeInicio: string;
  estado: EstadoDeInventario;
  participantes: string;
  observaciones: string | null;
  cerradoEn: string | null;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  conteo: ConteoDeInventarioDto;
}

/** Un activo de la lista del inventario con su conteo. */
export interface LineaDeInventarioDto {
  activoId: string;
  codigo: string;
  descripcion: string;
  resultado: ResultadoDeConteo;
  localidadEncontradaId: string | null;
  localidadEncontradaNombre: string | null;
  estadoFisico: EstadoFisico | null;
  observacion: string | null;
  contadoEn: string | null;
  leidoPorQr: boolean;
  cantidadEsperada: number;
  cantidadEncontrada: number | null;
}

/** Lo que apareció sin estar en la lista. */
export interface SobranteDeInventarioDto {
  id: string;
  descripcion: string;
  codigoLeido: string | null;
  regularizadoConActivoId: string | null;
}

/** El inventario completo: renglones, sobrantes y, si está cerrado, lo que propone hacer. */
export interface InventarioDto extends InventarioResumenDto {
  lineas: LineaDeInventarioDto[];
  sobrantes: SobranteDeInventarioDto[];
  /** Solo en un inventario cerrado; lo ya hecho (bajas, traslados) deja de aparecer. */
  propuestas: PropuestaDeInventario[];
}

/** Lo que se pide al abrir un inventario. */
export interface SolicitudDeInventario {
  /** `null` o ausente = toda la empresa. */
  localidadId?: string | null;
  /** Por omisión, hoy. */
  fechaDeInicio?: string;
  participantes: string;
  observaciones?: string | null;
}

/** Lo que se pide al contar un activo: su id (del QR) o su código, y lo hallado. */
export interface SolicitudDeConteo {
  inventarioId: string;
  activoId?: string;
  codigo?: string;
  /** Por omisión, `encontrado`. */
  resultado?: Exclude<ResultadoDeConteo, 'pendiente'>;
  cantidadEncontrada?: number | null;
  localidadEncontradaId?: string | null;
  estadoFisico?: EstadoFisico | null;
  observacion?: string | null;
  leidoPorQr?: boolean;
  /** Para el sobrante, cuando el activo no es de la lista: cómo describirlo. */
  descripcion?: string | null;
}

/** Lo que pasó al contar: la línea contada o un sobrante nuevo (con un aviso si el activo es de otra localidad). */
export type ResultadoDelConteoDto =
  | { tipo: 'linea'; linea: LineaDeInventarioDto; conteo: ConteoDeInventarioDto }
  | { tipo: 'sobrante'; sobrante: SobranteDeInventarioDto; aviso: string; conteo: ConteoDeInventarioDto };

/** Lo que se pide al registrar un sobrante a mano. */
export interface SolicitudDeSobrante {
  inventarioId: string;
  descripcion: string;
  codigoLeido?: string | null;
}
