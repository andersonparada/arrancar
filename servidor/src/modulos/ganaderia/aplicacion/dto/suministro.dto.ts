import type { EstadoDeSuministro } from '../../dominio/suministro.js';

/** Un suministro de alimento tal como lo ven la lista y la ficha. */
export interface SuministroDto {
  id: string;
  loteId: string;
  loteCodigo: string;
  fecha: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  bodegaId: string;
  cantidad: string;
  kilos: string | null;
  observaciones: string | null;
  documentoDeInventarioId: string;
  estado: EstadoDeSuministro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

/** Lo que se recibe para dar alimento a un lote, ya validado en su forma. */
export interface SolicitudDeSuministro {
  fecha: string;
  articuloId: string;
  bodegaId: string;
  cantidad: string;
  kilos: string | null;
  conceptoDeGastoId: string | null;
  /** El lote de Inventarios del que sale, obligatorio si el artículo maneja lotes. */
  loteId?: string | null;
  observaciones: string | null;
}

export interface SolicitudDeAnulacionDeSuministro {
  motivo: string;
}

export interface FiltroDeSuministros {
  loteId?: string;
  articuloId?: string;
  desde?: string;
  hasta?: string;
}
