import type { ClaseDeCiclo } from '../../dominio/reglas-de-clase.js';

/** Cultivo tal como lo ve el usuario en pantalla. */
export interface CultivoDto {
  id: string;
  nombre: string;
  clase: 'anual' | 'permanente' | 'semipermanente';
  nombreCientifico: string | null;
  tratamientoDeSiembra: 'plantacion' | 'ciclo_productivo' | null;
  diasDeCiclo: number | null;
  mesesDeFormacion: number | null;
  diasAPrimeraCosecha: number | null;
  vidaProductivaMeses: number | null;
  unidadDeRendimiento: string | null;
  rendimientoEsperado: string | null;
  activo: boolean;
  /** Las clases de ciclo que se pueden sembrar de este cultivo; las calcula el servidor. */
  clasesDeCiclo: readonly ClaseDeCiclo[];
}

/** Lo que se recibe para registrar o cambiar un cultivo, ya validado en su forma. */
export type SolicitudDeCultivo = Omit<CultivoDto, 'id' | 'clasesDeCiclo'>;
