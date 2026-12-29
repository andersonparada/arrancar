/** Avisos que no bloquean (§3 del diseño). Los de la madre y las vecinas salen con el plano. */
import type { PropiedadesDeDibujo } from './dibujo.js';
import { distancia, origenDe } from './plano.js';

const CIERRE_PARA_AVISAR_M = 10;
const LEJOS_DEL_PUNTO_M = 5_000;

export interface ReferenciasDelDibujo {
  latitud: string | null;
  longitud: string | null;
  /** Superficie del título que abarca la parcela, en m². */
  tituloM2: string | null;
  manzanaM2: number;
}

type Dibujado = Pick<PropiedadesDeDibujo, 'areaCalculadaM2' | 'margenM2' | 'errorDeCierreM' | 'geometriaDelPlano'>;

function difiereDelTitulo({ areaCalculadaM2, margenM2 }: Dibujado, tituloM2: string | null): boolean {
  if (tituloM2 === null) return false;
  // Sin margen (archivo o tabla) se tolera el 1 %.
  const tolerancia = margenM2 === null ? Number(tituloM2) * 0.01 : Number(margenM2);
  return Math.abs(Number(areaCalculadaM2) - Number(tituloM2)) > tolerancia;
}

function lejosDelPunto({ geometriaDelPlano }: Dibujado, { latitud, longitud }: ReferenciasDelDibujo): boolean {
  const primero = geometriaDelPlano.coordinates[0]?.[0]?.[0];
  if (!primero || latitud === null || longitud === null) return false;
  return distancia(origenDe(primero), origenDe([Number(longitud), Number(latitud)])) > LEJOS_DEL_PUNTO_M;
}

export function avisosDelDibujo(dibujo: Dibujado, referencias: ReferenciasDelDibujo): string[] {
  const avisos: [boolean, string][] = [
    [difiereDelTitulo(dibujo, referencias.tituloM2), 'La forma difiere del título más que el margen de la medida.'],
    [Number(dibujo.areaCalculadaM2) < referencias.manzanaM2 / 2, 'Mide menos de media manzana: el margen pesa mucho.'],
    [
      Number(dibujo.errorDeCierreM ?? 0) > CIERRE_PARA_AVISAR_M,
      `Al volver a la primera esquina quedó a ${dibujo.errorDeCierreM} m.`,
    ],
    [lejosDelPunto(dibujo, referencias), 'Queda a más de 5 km del punto de la parcela.'],
  ];
  return avisos.filter(([hay]) => hay).map(([, texto]) => texto);
}
