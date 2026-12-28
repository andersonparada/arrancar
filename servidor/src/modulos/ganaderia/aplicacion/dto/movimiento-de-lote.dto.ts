import type { MortalidadDeLote } from '../../dominio/mortalidad-de-lote.js';
import type { EntradaAMano, TipoDeMovimiento } from '../../dominio/movimiento-de-lote.js';
import type { CausaDeBaja, EstadoDeRegistro, TipoDeBaja } from '../../dominio/tipos-de-salida.js';

export interface BajaDelMovimiento {
  tipo: TipoDeBaja;
  causa: CausaDeBaja | null;
}

/** Una línea del libro de cabezas de un lote. */
export interface MovimientoDeLoteDto {
  id: string;
  loteId: string;
  localidadId: string;
  fecha: string;
  tipo: TipoDeMovimiento;
  categoria: string;
  cabezas: number;
  pesoTotalKg: string | null;
  detalle: string | null;
  compraId: string | null;
  bajaId: string | null;
  /** Cómo salieron las cabezas de una baja (venta, muerte, robo…) y, en la muerte, de qué. */
  baja: BajaDelMovimiento | null;
  trasladoId: string | null;
  /** La camada de la que son esas cabezas (nacimiento o destete): se anula en la ficha de la cerda. */
  partoId: string | null;
  /** La cerda de esa camada; nula si está en una finca que el operador no ve. */
  madreId: string | null;
  parId: string | null;
  retiroDeCarneHasta: string | null;
  retiroDeHuevosHasta: string | null;
  estado: EstadoDeRegistro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

/** El libro de un lote y lo que tiene hoy por categoría. */
export interface LibroDeLoteDto {
  movimientos: MovimientoDeLoteDto[];
  saldos: { categoria: string; cabezas: number }[];
  mortalidad: MortalidadDeLote;
  /** Solo de los lechones; nula si el lote no ha tenido. */
  mortalidadDeLactancia: MortalidadDeLote | null;
}

export interface SolicitudDeEntrada {
  tipo: EntradaAMano;
  fecha: string;
  categoria: string;
  cabezas: number;
  pesoTotalKg: string | null;
  detalle: string | null;
  claveDeCaptura: string;
  /** Solo lo pone el conteo (la ruta no lo admite): el sobrante que se anota. */
  conteoId?: string;
}

/** Las muertes y los descartes del día de un lote; la categoría se omite cuando solo hay una. */
export interface SolicitudDeMuertes {
  fecha: string;
  categoria: string | null;
  muertes: number;
  descartes: number;
  causa: CausaDeBaja | null;
  detalleDeCausa: string | null;
  claveDeCaptura: string;
}

/** Pasar cabezas a otro lote de la misma finca, o a otra categoría del mismo. */
export interface SolicitudDePaso {
  loteDestinoId: string;
  fecha: string;
  categoria: string;
  categoriaDestino: string | null;
  cabezas: number;
  claveDeCaptura: string;
}
