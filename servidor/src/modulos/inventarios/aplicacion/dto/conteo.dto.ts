import type { EstadoDeConteo } from '../../dominio/conteo.js';

/** Una línea de un conteo. Las cantidades van con 4 decimales, en la unidad base del artículo; no llevan costos. */
export interface LineaDeConteoDto {
  articuloId: string;
  articuloCodigo: string;
  /** El EAN/UPC del artículo, lo que más se escanea; nulo si no tiene. */
  articuloCodigoDeBarras: string | null;
  articuloNombre: string;
  loteId: string | null;
  loteCodigo: string | null;
  unidadBaseNombre: string;
  /** La existencia al abrir el conteo. */
  existenciaTeorica: string;
  /** La existencia de la bodega al cerrar el conteo; nula mientras está en curso. */
  existenciaAlCerrar: string | null;
  /** Nula mientras nadie la cuenta. */
  contado: string | null;
  /** Contado menos la existencia de cierre (o la teórica mientras está en curso); nula si no se contó. */
  diferencia: string | null;
  leidoPorCodigo: boolean;
  observacion: string | null;
}

/** Cuántos artículos hay, cuántos se contaron y cuántos difieren. */
export interface ResumenDeConteo {
  esperados: number;
  contados: number;
  pendientes: number;
  conDiferencia: number;
}

export interface ConteoDto {
  id: string;
  numero: number;
  fecha: string;
  bodegaId: string;
  bodegaNombre: string;
  categoriaId: string | null;
  categoriaNombre: string | null;
  congeladoEn: string;
  /** Si la bodega no admite movimientos mientras se cuenta (lo que se pactó al abrir). */
  bloqueaLaBodega: boolean;
  estado: EstadoDeConteo;
  participantes: string | null;
  observaciones: string | null;
  cerradoEn: string | null;
  motivoDeAnulacion: string | null;
  /** El ajuste por aprobar que nació al cerrarlo, si hubo diferencias. */
  ajusteId: string | null;
  ajusteNumero: number | null;
  resumen: ResumenDeConteo;
  lineas: LineaDeConteoDto[];
}

/** Lo que pide el acta imprimible: el conteo con lo que el papel debe decir de la bodega mientras se contó. */
export interface ActaDeConteoDto extends ConteoDto {
  /** «La bodega no admitió movimientos…» o «La bodega siguió en movimiento…» (§6.10). */
  notaDeLaBodega: string;
}

/** Lo que ve quien cuenta tras cada lectura: la línea y cómo va el conteo. */
export interface ResultadoDeConteoDeArticulo {
  linea: LineaDeConteoDto;
  resumen: ResumenDeConteo;
}

export interface FiltrosDeConteos {
  estado?: EstadoDeConteo;
  bodegaId?: string;
  desde?: string;
  hasta?: string;
}

export interface SolicitudDeConteo {
  bodegaId: string;
  categoriaId: string | null;
  /** Por omisión, hoy. */
  fecha: string | null;
  participantes: string | null;
  observaciones: string | null;
}

/** Lo que se contó de un artículo: se pide por `articuloId` o por `codigo` (el del artículo o el de barras). */
export interface SolicitudDeConteoDeArticulo {
  conteoId: string;
  articuloId: string | null;
  codigo: string | null;
  loteId: string | null;
  unidadId: string | null;
  contado: string;
  observacion: string | null;
}

export interface SolicitudDeCierreDeConteo {
  conteoId: string;
  /** Confirma que los artículos que nadie contó cuentan como cero. */
  confirmarNoContados: boolean;
  participantes: string | null;
}

export interface SolicitudDeAnulacionDeConteo {
  conteoId: string;
  motivo: string;
}
