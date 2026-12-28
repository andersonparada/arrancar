import type { Especie } from '../especies';
import type { DatosDePesaje, MetodoDePesaje } from '../../servicios/pesajes.api';
import { pesoEscritoEnKilos, type UnidadDePeso } from '../animales/conversion-de-peso';

/** Lo mínimo de un animal para pesarlo: sirve tanto el del hato como el que viene dentro de un lote. */
export interface AnimalParaPesar {
  id: string;
  arete: string | null;
  diio?: string | null;
  nombre: string | null;
  /** Si se sabe: de ella dependen los textos de lo que se captura. */
  especie?: Especie;
}

/** Lo que el operador ve de cada pesada ya guardada en la manga. */
export interface PesadaCapturada {
  pesajeId: string;
  animalId: string;
  rotulo: string;
  pesoKg: number;
}

export const METODOS_DE_PESAJE: { valor: MetodoDePesaje; texto: string }[] = [
  { valor: 'bascula', texto: 'Báscula' },
  { valor: 'cinta', texto: 'Cinta' },
  { valor: 'estimado', texto: 'Estimado' },
];

const normalizar = (texto: string | null | undefined): string => (texto ?? '').trim().toLowerCase();

/** Cómo se nombra un animal en la manga: su arete y, si tiene, su nombre; sin arete, su DIIO o su nombre. */
export function rotuloDeAnimalEnManga(animal: AnimalParaPesar): string {
  const identificador = animal.arete ?? animal.diio ?? null;
  if (identificador && animal.nombre) return `${identificador} · ${animal.nombre}`;
  return identificador ?? animal.nombre ?? 'Sin arete';
}

/**
 * El animal que el operador quiso decir al escribir: el que tiene exactamente ese arete o DIIO; si no hay uno exacto,
 * el único que queda en la lista. Con varios posibles devuelve `null`: que toque el que corresponde.
 */
export function animalEscrito<T extends AnimalParaPesar>(candidatos: T[], texto: string): T | null {
  const buscado = normalizar(texto);
  if (!buscado) return null;
  const exacto = candidatos.filter(
    (animal) => normalizar(animal.arete) === buscado || normalizar(animal.diio) === buscado,
  );
  if (exacto.length === 1) return exacto[0] ?? null;
  return candidatos.length === 1 && exacto.length === 0 ? (candidatos[0] ?? null) : null;
}

/** Los animales que cumplen lo escrito (por arete, DIIO o nombre), para ofrecer sin traer nada del servidor. */
export function animalesQueCoinciden<T extends AnimalParaPesar>(animales: T[], texto: string, tope = 8): T[] {
  const buscado = normalizar(texto);
  if (!buscado) return [];
  return animales
    .filter((animal) => [animal.arete, animal.diio, animal.nombre].some((campo) => normalizar(campo).includes(buscado)))
    .slice(0, tope);
}

/** Los animales del lote que todavía no tienen registro en esta manga. */
export function pendientesDeLaManga<T extends AnimalParaPesar>(animales: T[], pesadas: { animalId: string }[]): T[] {
  const pesados = new Set(pesadas.map((pesada) => pesada.animalId));
  return animales.filter((animal) => !pesados.has(animal.id));
}

/** Los datos de una pesada lista para enviar, o `null` si el peso escrito no es un número mayor que cero. */
export function datosDePesadaDeManga(
  entrada: { animalId: string; peso: string; metodo: MetodoDePesaje },
  contexto: { fecha: string; jornadaId: string; unidad: UnidadDePeso; clave: string },
): DatosDePesaje | null {
  const kilos = pesoEscritoEnKilos(entrada.peso, contexto.unidad);
  if (kilos === null) return null;
  return {
    animalId: entrada.animalId,
    fecha: contexto.fecha,
    pesoKg: kilos.toFixed(2),
    metodo: entrada.metodo,
    condicionCorporal: null,
    jornadaId: contexto.jornadaId,
    claveDeCaptura: contexto.clave,
  };
}

/** Lo que falta para poder tocar «Siguiente», dicho como una instrucción; vacío si ya se puede. */
export function queFaltaParaPesar(animal: AnimalParaPesar | null, peso: string, unidad: UnidadDePeso): string {
  if (!animal) return 'Escriba el arete y elija el animal.';
  if (pesoEscritoEnKilos(peso, unidad) === null)
    return `Escriba el peso en ${unidad === 'lb' ? 'libras' : 'kilos'}, con hasta 2 decimales.`;
  return '';
}

/** Cuántos animales se pesaron y el peso promedio en kilos (`null` si no se pesó ninguno). */
export function resumenDeLaManga(pesadas: PesadaCapturada[]): { cabezas: number; promedioKg: number | null } {
  if (!pesadas.length) return { cabezas: 0, promedioKg: null };
  const total = pesadas.reduce((suma, pesada) => suma + pesada.pesoKg, 0);
  return { cabezas: pesadas.length, promedioKg: total / pesadas.length };
}

/** Una clave nueva para un intento de captura (el servidor la usa para no duplicar un reintento). */
export const claveNueva = (): string => crypto.randomUUID();

/** Lo que se le dice al operador antes de terminar la manga: cuántos pesó y, si era de un lote, cuántos faltan. */
export function textoParaTerminarLaManga(
  resumen: { cabezas: number; promedioKg: number | null },
  faltan: number | null,
  mostrar: (kilos: number) => string,
): string {
  const pesados = `Se pesaron ${resumen.cabezas} ${resumen.cabezas === 1 ? 'animal' : 'animales'}`;
  const promedio = resumen.promedioKg === null ? '' : ` (promedio ${mostrar(resumen.promedioKg)})`;
  const pendientes = faltan ? ` y faltan ${faltan} del lote.` : '.';
  return `${pesados}${promedio}${pendientes}`;
}
