import { normalizarTexto } from '@/modulos/core/utilidades/busqueda-de-opciones';

/** Letras del cultivo que caben en el código, dejando lugar al año y a un número si se repite (20 en total). */
const LETRAS_DEL_CULTIVO = 12;

/**
 * La base del código que se propone: el cultivo y el año de la siembra (`MAIZ-2027`), porque es también el código del
 * lote de su cosecha. Vacía mientras no se elija el cultivo.
 */
export function baseDelCodigoDeCiclo(cultivoNombre: string | null, fechaDeSiembra: string): string {
  const cultivo = normalizarTexto(cultivoNombre ?? '')
    .replace(/[^a-z0-9]/g, '')
    .slice(0, LETRAS_DEL_CULTIVO)
    .toUpperCase();
  const anio = /^(\d{4})-/.exec(fechaDeSiembra)?.[1];
  return cultivo && anio ? `${cultivo}-${anio}` : cultivo;
}
