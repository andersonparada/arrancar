import type { MetodoDePesaje } from '../../dominio/pesaje.js';
import type { ProyeccionALaMeta } from '../../dominio/ganancia-diaria.js';

/** Un pesaje tal como lo ve la lista. */
export interface PesajeDto {
  id: string;
  animalId: string;
  arete: string | null;
  fecha: string;
  pesoKg: string;
  metodo: MetodoDePesaje;
  condicionCorporal: string | null;
  jornadaId: string | null;
  esAlDestete: boolean;
}

/** Un pesaje del historial de un animal, con lo que ganó por día desde el pesaje anterior (nula si hay poca distancia). */
export interface PesajeConGananciaDto extends PesajeDto {
  gananciaDiariaKg: number | null;
}

/** Los pesajes de un animal, del más antiguo al más reciente, con su ganancia diaria reciente. */
export interface HistorialDePesosDto {
  pesajes: PesajeConGananciaDto[];
  gananciaRecienteKg: number | null;
}

/** Lo que se recibe para registrar un pesaje, ya validado en su forma. */
export interface SolicitudDePesaje {
  animalId: string;
  fecha: string;
  pesoKg: string;
  metodo: MetodoDePesaje;
  condicionCorporal: string | null;
  jornadaId: string | null;
  claveDeCaptura: string | null;
}

/** Lo que se corrige de un pesaje. */
export type SolicitudDeEdicionDePesaje = Pick<SolicitudDePesaje, 'fecha' | 'pesoKg' | 'metodo' | 'condicionCorporal'>;

/** La serie de una jornada: hasta 1,000 pesajes que se guardan todos o ninguno. */
export interface SolicitudDePesajesEnSerie {
  jornadaId: string | null;
  pesajes: Omit<SolicitudDePesaje, 'jornadaId'>[];
}

/** Lo que devuelve registrar un pesaje: el pesaje y si era el reintento de uno ya guardado. */
export interface PesajeRegistradoDto {
  pesaje: PesajeDto;
  repetido: boolean;
}

export interface FiltroDePesajes {
  animalId?: string;
  jornadaId?: string;
  desde?: string;
  hasta?: string;
}

/** Un pesaje de lote tal como lo ve la lista. */
export interface PesajeDeLoteDto {
  /** Solo al guardar: lo que conviene revisar de las cabezas pesadas. */
  aviso?: string;
  id: string;
  loteId: string;
  fecha: string;
  cabezasPesadas: number;
  pesoTotalKg: string;
  pesoPromedioKg: number;
  observaciones: string | null;
}

export interface PesajeDeLoteConGananciaDto extends PesajeDeLoteDto {
  gananciaDiariaKg: number | null;
}

/** Los pesajes de un lote con su avance contra las metas del plan de levante. */
export interface HistorialDePesosDeLoteDto {
  pesajes: PesajeDeLoteConGananciaDto[];
  gananciaRecienteKg: number | null;
  pesoMetaKg: string | null;
  gdpMetaKg: string | null;
  proyeccion: ProyeccionALaMeta | null;
}

/** Lo que se recibe para pesar un lote. */
export interface SolicitudDePesajeDeLote {
  fecha: string;
  cabezasPesadas: number;
  pesoTotalKg: string;
  observaciones: string | null;
}
