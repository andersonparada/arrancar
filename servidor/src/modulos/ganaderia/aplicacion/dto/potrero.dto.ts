import type { DatosDePotrero } from '../../dominio/potrero.js';

/** Lo que Parcelas dice de la parcela y Ganadería de su uso como potrero (las dos partes de una fila). */
export interface FilaDePotrero extends DatosDePotrero {
  parcelaId: string;
  codigo: string;
  nombre: string;
  activo: boolean;
  localidadId: string;
  localidadNombre: string;
  superficieUtilM2: string | null;
}

/** Potrero tal como lo ve el usuario: sus datos, y los animales que tiene hoy con la carga que le pesan. */
export interface PotreroDto extends FilaDePotrero {
  cabezas: number;
  unidadesAnimal: number;
  /** UA por hectárea de superficie útil; nula si la parcela no la tiene medida. */
  cargaUaPorHa: number | null;
  /** Con uso Pastoreo vigente hoy, con animales o con datos de potrero: la lista muestra estas primero (MOD-VIS-2). */
  dePastoreo: boolean;
}

/** Lo que se recibe para guardar los datos ganaderos de una parcela, ya validado en su forma. */
export type SolicitudDePotrero = DatosDePotrero;

/** Cuántos animales y cuántas unidades animal había en una parcela en una fecha. */
export interface AnimalesEnParcelaDto {
  cabezas: number;
  unidadesAnimal: number;
}
