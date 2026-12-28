import type { ActividadDeJornada } from '../../servicios/jornadas.api';
import { pendientesDeLaManga, type AnimalParaPesar } from '../pesos/captura-de-manga';
import { esCria } from './crias';

/** Las categorías de las hembras que se pueden servir o palpar; las mulas no se reproducen. */
const CATEGORIAS_DE_HEMBRA: readonly string[] = [
  ...['ternera', 'destete_hembra', 'novilla', 'vaca'],
  ...['cordera', 'borrega', 'oveja', 'cabrita', 'cabra_de_reemplazo', 'cabra'],
  ...['potranca', 'yegua', 'burra'],
  ...['primeriza', 'cerda'],
];

/** Un animal del lote: lo mínimo para saber si le toca la actividad de la manga. */
export interface AnimalDelLoteDeLaManga extends AnimalParaPesar {
  categoria?: string;
}

/** Si al animal le toca la actividad: servicios y palpación, las hembras; destete, las crías; aretear, las crías sin arete. */
export function leTocaLaActividad(actividad: ActividadDeJornada, animal: AnimalDelLoteDeLaManga): boolean {
  const categoria = animal.categoria;
  if (!categoria) return true;
  switch (actividad) {
    case 'servicios':
    case 'palpacion':
      return CATEGORIAS_DE_HEMBRA.includes(categoria);
    case 'destete':
      return esCria(categoria);
    case 'aretear':
      return esCria(categoria) && !animal.arete;
    default:
      return true;
  }
}

/** Los animales del lote que le tocan a la actividad y todavía no tienen registro en la manga. */
export function pendientesSegunActividad<T extends AnimalDelLoteDeLaManga>(
  animales: T[],
  actividad: ActividadDeJornada,
  hechos: { animalId: string }[],
): T[] {
  return pendientesDeLaManga(animales, hechos).filter((animal) => leTocaLaActividad(actividad, animal));
}

/** Por qué no se puede elegir al animal en la actividad (aretear no reemplaza un arete), o `null` si se puede. */
export function motivoParaNoElegir(actividad: ActividadDeJornada | null, animal: AnimalParaPesar): string | null {
  if (actividad !== 'aretear' || !animal.arete) return null;
  return `${animal.nombre ?? 'Este animal'} ya tiene el arete ${animal.arete}. Aretear solo es para los animales sin arete; si hay que cambiarlo, hágalo en su ficha.`;
}

const TEXTOS_DE_PENDIENTES: Partial<Record<ActividadDeJornada, { titulo: string; vacio: string }>> = {
  servicios: { titulo: 'Hembras sin servicio', vacio: 'Ya se registró el servicio de todas las hembras del lote.' },
  palpacion: { titulo: 'Hembras sin palpar', vacio: 'Ya se palparon todas las hembras del lote.' },
  destete: { titulo: 'Crías sin destetar', vacio: 'Ya se destetaron todas las crías del lote.' },
  aretear: { titulo: 'Crías sin arete', vacio: 'Ya tienen arete todas las crías del lote.' },
};

/** El título del bloque de pendientes y lo que se dice cuando ya no falta nadie, según la actividad. */
export function textosDePendientes(actividad: ActividadDeJornada): { titulo: string; vacio: string } {
  return (
    TEXTOS_DE_PENDIENTES[actividad] ?? {
      titulo: 'Faltan por pesar',
      vacio: 'Ya se pesaron todos los animales del lote.',
    }
  );
}
