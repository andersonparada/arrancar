import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { AnimalEnRetiro } from '../../servicios/aplicaciones.api';

export const OPCIONES_DE_CLASE_DE_RETIRO = [
  { valor: null, texto: 'Leche y carne' },
  { valor: 'carne' as const, texto: 'Solo carne' },
  { valor: 'leche' as const, texto: 'Solo leche' },
];

/** Cómo se llama el animal en la lista «En retiro». */
export const tituloDeAnimalEnRetiro = (animal: AnimalEnRetiro): string =>
  animal.arete ? `Arete ${animal.arete}` : 'Animal sin arete';

/** Las clases de retiro que tiene el animal, para la insignia de su tarjeta. */
export function clasesDeRetiro(animal: AnimalEnRetiro): string {
  const clases = [animal.retiroDeCarneHasta ? 'Carne' : null, animal.retiroDeLecheHasta ? 'Leche' : null];
  return clases.filter(Boolean).join(' y ');
}

/** Lo que muestra la tarjeta: la finca y hasta cuándo dura cada retiro. */
export function detallesDeRetiro(animal: AnimalEnRetiro, finca: string): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Finca', valor: finca },
    ...(animal.retiroDeCarneHasta
      ? [{ etiqueta: 'Carne: no vender hasta el (inclusive)', valor: formatearFecha(animal.retiroDeCarneHasta) }]
      : []),
    ...(animal.retiroDeLecheHasta
      ? [{ etiqueta: 'Leche: no entregar hasta el (inclusive)', valor: formatearFecha(animal.retiroDeLecheHasta) }]
      : []),
  ];
}
