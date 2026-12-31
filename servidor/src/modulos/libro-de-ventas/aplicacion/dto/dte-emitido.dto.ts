import type { ClaseFiscal, TipoDeLinea } from '../../dominio/calculo-de-lineas.js';
import type { BorradorDelDte } from '../../dominio/bandeja/dte-emitido.js';
import type { EstadoDeDte, EstadoDeDteEnLaSat, MotivoDeBloqueo } from '../../dominio/bandeja/estado-de-dte.js';
import type { TipoDeIdentificacion } from '../../dominio/receptor.js';
import type { TipoDte } from '../../dominio/tipos-de-documento.js';

/** Lo que el usuario completó de una fila; `null` es «sin completar» (se usa la propuesta). */
export type BorradorDeDteDto = BorradorDelDte;

/** Lo que se usaría si el usuario no cambia nada: se calcula al mostrar y no se guarda hasta que el usuario lo acepta. */
export interface PropuestaDeDteDto {
  /** El cliente del NIT del receptor, si existe y está activo; `null`: cliente nuevo (o consumidor final). */
  clienteId: string | null;
  /** El concepto de la última línea registrada con ese cliente o, si no hay, el primero activo. */
  conceptoDeIngresoId: string | null;
  tipoDeLinea: TipoDeLinea | null;
  /** `gravada` si el DTE trae IVA; si no, `exenta`. */
  claseFiscal: ClaseFiscal;
  /** La localidad cuyo código de establecimiento de la SAT es el del DTE. */
  localidadId: string | null;
}

/** Una fila de la bandeja: los datos del DTE, dónde está y lo que falta completar. Montos como texto. */
export interface DteEmitidoDto {
  id: string;
  autorizacionFel: string;
  tipoDte: TipoDte;
  serie: string;
  numero: string;
  fechaEmision: string;
  nitEmisor: string;
  codigoDeEstablecimiento: number | null;
  tipoDeIdentificacion: TipoDeIdentificacion;
  nitReceptor: string;
  nombreReceptor: string;
  total: string;
  iva: string;
  otrosImpuestos: string;
  otrosImpuestosDetalle: Record<string, string>;
  moneda: string;
  estadoSat: EstadoDeDteEnLaSat;
  anuladoEnLaSatEl: string | null;
  loteId: string;
  estado: EstadoDeDte;
  documentoId: string | null;
  motivoDeDescarte: string | null;
  descartadoEn: string | null;
  motivoDeBloqueo: MotivoDeBloqueo | null;
  /** Solo un descartado, y no el que la SAT rechazó y ya fue sustituido. */
  restaurable: boolean;
  borrador: BorradorDeDteDto;
  /** Solo en las filas pendientes. */
  propuesta: PropuestaDeDteDto | null;
}

export interface PaginaDeDteEmitidosDto {
  elementos: DteEmitidoDto[];
  total: number;
  pagina: number;
  limite: number;
}

/** Una fila registrada: su documento y los avisos del registro; o el error que la dejó pendiente. */
export type ResultadoDeRegistroDeDte =
  | { id: string; documentoId: string; avisos: string[] }
  | { id: string; error: { codigo: string; mensaje: string; detalles?: unknown } };

export interface ResultadosDeRegistroDeDteDto {
  resultados: ResultadoDeRegistroDeDte[];
}
