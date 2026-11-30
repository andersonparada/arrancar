import type { ClaseDeDeterioro, EstadoDeDeterioro } from '../../dominio/deterioro.js';

/** Lo que pide quien registra un deterioro o una reversión (§6.12). */
export interface SolicitudDeDeterioro {
  articuloId: string;
  /** El último día de un mes abierto. */
  fecha: string;
  /** Cantidad evaluada, en la unidad base del artículo, con 4 decimales. */
  cantidadEvaluada: string;
  /** VNR por unidad base, con hasta 6 decimales. */
  valorNetoRealizableUnitario: string;
  /** Sin monto, se registra lo que propone el cálculo (y su clase); con monto, la clase es obligatoria. */
  monto: string | null;
  clase: ClaseDeDeterioro | null;
  motivo: string;
}

export interface SolicitudDeAnulacionDeDeterioro {
  deterioroId: string;
  motivo: string;
}

export interface FiltrosDeDeterioros {
  articuloId?: string;
  estado?: EstadoDeDeterioro;
  desde?: string;
  hasta?: string;
}

export interface DeterioroDto {
  id: string;
  numero: number;
  fecha: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  clase: ClaseDeDeterioro;
  /** Dinero como texto, positivo; nulo sin `costos.ver`. */
  monto: string | null;
  /** Nula sin alcance a todas las bodegas: es la existencia de la empresa. */
  cantidadEvaluada: string | null;
  /** Nulo sin `costos.ver`. */
  valorNetoRealizableUnitario: string | null;
  motivo: string;
  estado: EstadoDeDeterioro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  /** Solo en la respuesta de registrar y de anular: lo que queda estimado del artículo. */
  estimacionVigente?: string;
}
