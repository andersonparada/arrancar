import type { FleteDeLaNotaDto } from './notas.dto.js';
import type { CausaDeResto } from '../../../core/contratos/inventarios-restos.contratos.js';
import type { CausaDeRestoPropuesta, CausaDeRestoSuelta } from '../../dominio/resto.js';

export interface SolicitudDeResto {
  lineaId: string;
  causa: CausaDeResto;
  /** Dinero como texto, positivo. */
  monto: string;
  motivo: string;
  /** La línea de la nota de crédito que cubre el resto (causa `nota_de_credito`). */
  lineaCompensadaId?: string | null;
}

export interface RestoDescartadoDto {
  restoId: string;
  lineaId: string;
  avisos: string[];
}

export interface RestoDevueltoDto {
  restoId: string;
  lineaId: string;
}

/** Una línea de la factura que la nota de crédito puede cubrir. */
export interface LineaCompensableDto {
  lineaId: string;
  documento: string;
  numeroDeLinea: number;
  descripcion: string | null;
  pendiente: string;
  /** El menor entre lo pendiente de la factura y de la nota. */
  propuesta: string;
}

/** Qué se puede hacer con una línea de la bandeja. */
export interface OpcionesDeLaLineaDto {
  lineaId: string;
  /** La factura (la de la nota, o la propia línea) tiene entradas: hay qué devolver o rebajar. */
  conEntradas: boolean;
  /** La factura de la nota está en el saldo inicial: se puede aplicar a sus renglones (INV-5e). */
  facturaEnSaldos: boolean;
  /** Los fletes de la factura que la nota puede rebajar (INV-5e). */
  fletes: FleteDeLaNotaDto[];
  /** Solo en una nota de crédito. */
  compensables: LineaCompensableDto[];
  /** Nulo si la línea no tiene un resto que descartar sin nota. */
  resto: { causas: CausaDeRestoSuelta[]; propuesta: CausaDeRestoPropuesta; monto: string } | null;
}
