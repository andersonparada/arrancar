import type { EstadoDePartida, TipoDePartida } from '../../dominio/tipos-de-partida.js';

/** Una línea de la partida tal como la ve el usuario; el dinero viaja como texto. */
export interface LineaDePartidaDto {
  numero: number;
  cuentaId: string;
  cuentaCodigo: string;
  cuentaNombre: string;
  debe: string;
  haber: string;
  descripcion: string | null;
  /** Nulo si la línea es una lectura reservada y quien lee no tiene el permiso (P-14). */
  terceroId: string | null;
  /** El nombre de ese tercero, para saber de quién es cada línea; nulo si no lleva o está reservado. */
  terceroNombre: string | null;
  /** La referencia fija de la orden de una lectura reservada (por ejemplo `EMB-3F2A9C10`); nula en las demás. */
  referenciaReservada: string | null;
  localidadId: string | null;
  departamentoId: string | null;
}

/** Lo que muestra cada renglón de la lista de partidas. */
export interface PartidaResumenDto {
  id: string;
  numero: number | null;
  anioDeNumero: number | null;
  /** El correlativo del Diario por ejercicio, en orden de fecha; nulo hasta que se cierra el mes (P-3 b). */
  numeroDeDiario: number | null;
  tipo: TipoDePartida;
  estado: EstadoDePartida;
  fecha: string;
  ejercicio: number;
  mes: number;
  glosa: string;
  total: string;
  esConciliatoria: boolean;
  origenModulo: string | null;
  reversaDeId: string | null;
}

/** La partida completa, con sus líneas. */
export interface PartidaDto extends PartidaResumenDto {
  fechaDelHecho: string | null;
  origenDocumentoId: string | null;
  /** La partida que la reversó, si la reversaron. */
  reversadaPorId: string | null;
  referenciaDeRespaldo: string | null;
  tieneArchivoDeRespaldo: boolean;
  enviadaPor: string | null;
  aprobadaPor: string | null;
  aprobadaEn: string | null;
  anuladaEn: string | null;
  anuladaPor: string | null;
  motivoDeAnulacion: string | null;
  lineas: LineaDePartidaDto[];
}

export interface PaginaDePartidasDto {
  elementos: PartidaResumenDto[];
  total: number;
}

/** Una línea escrita en la pantalla: los montos viajan como texto con dos decimales. */
export interface SolicitudDeLinea {
  cuentaId: string;
  debe: string;
  haber: string;
  descripcion?: string | null;
  terceroId?: string | null;
  localidadId?: string | null;
  departamentoId?: string | null;
}

/** Lo que se recibe para escribir una partida manual o cambiar su borrador. */
export interface SolicitudDePartida {
  tipo: TipoDePartida;
  fecha: string;
  periodo13?: boolean;
  glosa: string;
  referenciaDeRespaldo?: string | null;
  lineas: SolicitudDeLinea[];
}

/** Lo que de verdad hace quien opera, según sus permisos (los revisa la capa http). */
export interface PermisosDePartida {
  /** Puede mover cuentas de control a mano. */
  enCuentasDeControl: boolean;
  /** Puede aprobar la partida que él mismo envió. */
  aprobarPropias: boolean;
}

/** Filtros de la lista; todos opcionales. */
export interface FiltroDePartidas {
  desde?: string;
  hasta?: string;
  tipo?: TipoDePartida;
  estado?: EstadoDePartida;
  cuentaId?: string;
  terceroId?: string;
  origenModulo?: string;
  /** La partida de un documento de otro módulo (con `origenModulo`). */
  origenDocumentoId?: string;
  texto?: string;
  pagina: number;
  limite: number;
}
