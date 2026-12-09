import { ClaseDeCicloNoAdmitida } from './errores-de-ciclos.js';

export type ClaseDeCiclo = 'anual' | 'formacion' | 'campana' | 'productivo';
export type ClaseDeCultivo = 'anual' | 'permanente' | 'semipermanente';
export type TratamientoDeSiembra = 'plantacion' | 'ciclo_productivo';

/** Lo que de un cultivo decide qué ciclos admite (`diseno-cultivos.md` §3.2 y §22.2). */
export interface CultivoParaSiembra {
  clase: ClaseDeCultivo;
  tratamientoDeSiembra: TratamientoDeSiembra | null;
}

/** Los usos de parcela de Parcelas que dejan sembrar cada clase de ciclo. */
const USOS_POR_CLASE: Readonly<Record<ClaseDeCiclo, readonly string[]>> = {
  anual: ['cultivo_anual'],
  formacion: ['cultivo_permanente'],
  campana: ['cultivo_permanente'],
  productivo: ['cultivo_permanente', 'cultivo_anual'],
};

/** Si el uso de la parcela admite esa clase de ciclo. */
export const usoAdmiteLaClase = (uso: string | null, clase: ClaseDeCiclo): boolean =>
  uso !== null && USOS_POR_CLASE[clase].includes(uso);

/** Las clases de ciclo que admite un cultivo: anual, o formación y campaña, o el ciclo productivo (vida corta). */
export function clasesDeCicloDelCultivo(cultivo: CultivoParaSiembra): readonly ClaseDeCiclo[] {
  if (cultivo.clase === 'anual') return ['anual'];
  return cultivo.tratamientoDeSiembra === 'ciclo_productivo' ? ['productivo'] : ['formacion', 'campana'];
}

/** @throws ClaseDeCicloNoAdmitida si el cultivo no admite esa clase de ciclo. */
export function exigirClaseAdmitida(clase: ClaseDeCiclo, cultivo: CultivoParaSiembra): void {
  if (clasesDeCicloDelCultivo(cultivo).includes(clase)) return;
  throw new ClaseDeCicloNoAdmitida(
    `El cultivo no admite ciclos de clase "${clase}": admite ${clasesDeCicloDelCultivo(cultivo).join(' o ')}.`,
  );
}
