import { tituloDeAnimalEnRetiro } from '../sanidad/detalles-de-retiro';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { AnimalEnRetiro } from '../../servicios/aplicaciones.api';
import type { Animal } from '../../servicios/animales.api';
import type { HembraPendiente } from '../../servicios/reproduccion.api';
import { textoDeDias } from './textos-de-reproduccion';

/** Una fila de las listas de Pendientes: a quién se refiere, qué se dice de él y su ficha. */
export interface FilaDePendiente {
  animalId: string;
  /** La fila es un lote por cabezas y no un animal: `animalId` repite su id. */
  loteId?: string;
  rotulo: string;
  detalle: string;
  /** Solo en las hembras: cambia la acción (en cerdas, el parto es de camada). */
  especie?: string;
}

const DIA_EN_MILISEGUNDOS = 86_400_000;

/** Los días enteros entre dos fechas `AAAA-MM-DD` (positivo si `hasta` es posterior). */
export function diasEntreFechas(desde: string, hasta: string): number {
  const marca = (fecha: string): number => {
    const [anio, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
    return Date.UTC(anio, mes - 1, dia);
  };
  return Math.round((marca(hasta) - marca(desde)) / DIA_EN_MILISEGUNDOS);
}

/** La edad dicha para el campo: «12 días» o «3 meses» (meses de 30 días, solo para leer). */
export function textoDeEdad(dias: number): string {
  if (dias < 60) return `${dias} ${dias === 1 ? 'día' : 'días'}`;
  return `${Math.floor(dias / 30)} meses`;
}

/** Cómo se nombra una cría: su arete o nombre (o «Sin arete») y, si se sabe, de qué madre es. */
export function rotuloDeCria(
  cria: Pick<Animal, 'arete'> & { nombre?: string | null; madreArete?: string | null },
): string {
  const propio = cria.arete ?? cria.nombre ?? 'Sin arete';
  const nombre = cria.arete && cria.nombre ? ` · ${cria.nombre}` : '';
  const madre = cria.madreArete ? ` · hija de ${cria.madreArete}` : '';
  return `${propio}${nombre}${madre}`;
}

/** Las crías dadas, de la más grande a la más chica (las de fecha desconocida, al final). */
export function filasDeCrias(crias: Animal[], hoy: string): FilaDePendiente[] {
  const antiguedad = (cria: Animal): string => cria.fechaDeNacimiento ?? '9999-12-31';
  return [...crias]
    .sort((a, b) => antiguedad(a).localeCompare(antiguedad(b)))
    .map((cria) => ({
      animalId: cria.id,
      rotulo: rotuloDeCria(cria),
      detalle: cria.fechaDeNacimiento
        ? `${textoDeEdad(diasEntreFechas(cria.fechaDeNacimiento, hoy))}${cria.nacimientoEstimado ? ' (estimada)' : ''}`
        : 'Sin fecha de nacimiento',
    }));
}

/** Las crías a las que aún no se les pone arete, la más grande primero. */
export function criasSinArete(crias: Animal[], hoy: string): FilaDePendiente[] {
  return filasDeCrias(
    crias.filter((cria) => !cria.arete),
    hoy,
  );
}

const rotuloDeHembra = (hembra: HembraPendiente): string => hembra.arete ?? 'Sin arete';

/** Servidas a las que ya toca palpar. */
export function filasPorPalpar(hembras: HembraPendiente[]): FilaDePendiente[] {
  return hembras.map((hembra) => ({
    animalId: hembra.animalId,
    rotulo: rotuloDeHembra(hembra),
    especie: hembra.especie,
    detalle: `Tocaba palpar el ${formatearFecha(hembra.fechaIndicada)} (${textoDeDias(hembra.diasDeAtraso)})`,
  }));
}

/** Preñadas en lactancia a las que ya toca secar. */
export function filasPorSecar(hembras: HembraPendiente[]): FilaDePendiente[] {
  return hembras.map((hembra) => ({
    animalId: hembra.animalId,
    rotulo: rotuloDeHembra(hembra),
    detalle: `Tocaba secar el ${formatearFecha(hembra.fechaIndicada)} (${textoDeDias(hembra.diasDeAtraso)})`,
  }));
}

/** Preñadas con parto probable: ya pasó la fecha si los días de atraso son positivos. */
export function filasDeProximosPartos(hembras: HembraPendiente[]): FilaDePendiente[] {
  return hembras.map((hembra) => ({
    animalId: hembra.animalId,
    rotulo: rotuloDeHembra(hembra),
    especie: hembra.especie,
    detalle: `Parto probable el ${formatearFecha(hembra.fechaIndicada)} (${textoDeDias(hembra.diasDeAtraso)})${
      hembra.diasDeAtraso > 0 ? ': ya pasó la fecha' : ''
    }`,
  }));
}

/** Crías a las que el servidor dice que ya toca el destete (según los días de su especie). */
export function filasPorDestetar(crias: HembraPendiente[]): FilaDePendiente[] {
  return crias.map((cria) => ({
    animalId: cria.animalId,
    rotulo: rotuloDeCria(cria),
    detalle: `Tocaba destetar el ${formatearFecha(cria.fechaIndicada)} (${textoDeDias(cria.diasDeAtraso)})`,
  }));
}

const fechaDeSalida = (animal: AnimalEnRetiro): string =>
  [animal.retiroDeCarneHasta, animal.retiroDeLecheHasta, animal.retiroDeHuevosHasta].filter(Boolean).sort()[0] ??
  '9999-12-31';

const detalleDeRetiro = (animal: AnimalEnRetiro, finca: string | null): string =>
  [
    finca,
    animal.retiroDeCarneHasta ? `Carne: no vender hasta el ${formatearFecha(animal.retiroDeCarneHasta)}` : null,
    animal.retiroDeLecheHasta ? `Leche: no entregar hasta el ${formatearFecha(animal.retiroDeLecheHasta)}` : null,
    animal.retiroDeHuevosHasta ? `Huevos: no vender hasta el ${formatearFecha(animal.retiroDeHuevosHasta)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * Los animales en retiro, primero los que antes salen; el detalle dice qué no se vende o no se entrega y hasta cuándo,
 * y en qué finca está si `nombreDeFinca` la da.
 */
export function filasEnRetiro(
  animales: AnimalEnRetiro[],
  nombreDeFinca: (localidadId: string) => string | null = () => null,
): FilaDePendiente[] {
  return [...animales]
    .sort((a, b) => fechaDeSalida(a).localeCompare(fechaDeSalida(b)))
    .map((animal) => ({
      animalId: animal.animalId ?? animal.loteId ?? '',
      ...(animal.loteId ? { loteId: animal.loteId } : {}),
      rotulo: animal.loteId ? tituloDeAnimalEnRetiro(animal) : (animal.arete ?? 'Sin arete'),
      detalle: detalleDeRetiro(animal, nombreDeFinca(animal.localidadId)),
    }));
}
