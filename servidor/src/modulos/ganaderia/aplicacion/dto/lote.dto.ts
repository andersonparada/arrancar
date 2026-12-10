import type { Especie } from '../../dominio/especies.js';
import type { EstadoDeLote, FinalidadDeLote } from '../../dominio/finalidades-de-lote.js';

/** Lote tal como lo ve la lista: sus datos, su finca y cuántas cabezas tiene hoy. */
export interface LoteDto {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  localidadNombre: string;
  especie: Especie;
  finalidad: FinalidadDeLote;
  fechaDeInicio: string;
  pesoMetaKg: string | null;
  gdpMetaKg: string | null;
  fechaObjetivo: string | null;
  estado: EstadoDeLote;
  fechaDeCierre: string | null;
  observaciones: string | null;
  /** Los animales vigentes en el lote. */
  cabezas: number;
}

/** Un animal que está en el lote, para su ficha. */
export interface AnimalDelLoteDto {
  id: string;
  arete: string | null;
  nombre: string | null;
  categoria: string;
  /** Desde cuándo está en el lote. */
  desde: string;
}

export interface FichaDeLoteDto extends LoteDto {
  animales: AnimalDelLoteDto[];
}

/** Lo que se recibe para registrar un lote, ya validado en su forma. */
export type SolicitudDeLote = Omit<LoteDto, 'id' | 'localidadNombre' | 'estado' | 'fechaDeCierre' | 'cabezas'>;

/** Lo que se corrige de un lote: ni la finca ni la especie cambian. */
export type SolicitudDeEdicionDeLote = Omit<SolicitudDeLote, 'localidadId' | 'especie'>;

/** Qué animales entran a un lote (o salen de él) y desde qué día. */
export interface SolicitudDeAnimalesEnLote {
  animalIds: string[];
  fecha: string;
}

/** Con qué fecha se cierra el lote. */
export interface SolicitudDeCierreDeLote {
  fecha: string;
}
