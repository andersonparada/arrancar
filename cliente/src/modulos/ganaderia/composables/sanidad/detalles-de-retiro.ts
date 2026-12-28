import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { textoDeCabezas } from '../cabezas/lotes-por-cabezas';
import type { AnimalEnRetiro } from '../../servicios/aplicaciones.api';

export const OPCIONES_DE_CLASE_DE_RETIRO = [
  { valor: null, texto: 'Leche y carne' },
  { valor: 'carne' as const, texto: 'Solo carne' },
  { valor: 'leche' as const, texto: 'Solo leche' },
];

/** Cómo se llama el animal en la lista «En retiro». */
export const tituloDeAnimalEnRetiro = (animal: AnimalEnRetiro): string => {
  if (animal.loteId) return `Lote ${animal.loteCodigo} (${textoDeCabezas(animal.cabezas ?? 0)})`;
  return animal.arete ? `Arete ${animal.arete}` : 'Animal sin arete';
};

/** A dónde lleva la tarjeta: a la ficha del lote o a la del animal. */
export const fichaDeLoRetirado = (animal: AnimalEnRetiro) =>
  animal.loteId
    ? { permiso: 'ganaderia.lotes.ver', destino: { name: 'ganaderia.lotes.ficha', params: { loteId: animal.loteId } } }
    : {
        permiso: 'ganaderia.animales.ver',
        destino: { name: 'ganaderia.animales.ficha', params: { animalId: animal.animalId ?? '' } },
      };

/** Las clases de retiro que tiene el animal, para la insignia de su tarjeta. */
export function clasesDeRetiro(animal: AnimalEnRetiro): string {
  const clases = [
    animal.retiroDeCarneHasta ? 'Carne' : null,
    animal.retiroDeLecheHasta ? 'Leche' : null,
    animal.retiroDeHuevosHasta ? 'Huevos' : null,
  ];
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
    ...(animal.retiroDeHuevosHasta
      ? [{ etiqueta: 'Huevos: no vender hasta el (inclusive)', valor: formatearFecha(animal.retiroDeHuevosHasta) }]
      : []),
  ];
}
