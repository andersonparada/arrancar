import type { Aplicacion, DatosDeAplicacion } from '../../servicios/aplicaciones.api';
import type { ProductoParaAplicar } from '../../servicios/catalogos.api';
import { claveNueva, rotuloDeAnimalEnManga, type AnimalParaPesar } from '../pesos/captura-de-manga';
import { datosDeAplicacion, textoDeRetiroDeAplicacion, type EdicionDeAplicacion } from './edicion-de-aplicacion';

/** Lo que el operador ve de cada aplicación ya guardada en la manga. */
export interface AplicadaCapturada {
  aplicacionId: string;
  animalId: string;
  rotulo: string;
  productoNombre: string;
  retiroDeLecheHasta: string | null;
  retiroDeCarneHasta: string | null;
  /** Descargó inventario: no se deshace con «Deshacer», se anula en la ficha. */
  conDescarga: boolean;
}

/** Una aplicación del servidor, como la muestra la lista de la manga. */
export const aplicadaDeLaAplicacion = (aplicacion: Aplicacion, rotulo?: string): AplicadaCapturada => ({
  aplicacionId: aplicacion.id,
  animalId: aplicacion.animalId,
  rotulo: rotulo ?? rotuloDeAnimalEnManga({ id: aplicacion.animalId, arete: aplicacion.arete, nombre: null }),
  productoNombre: aplicacion.productoNombre,
  retiroDeLecheHasta: aplicacion.retiroDeLecheHasta,
  retiroDeCarneHasta: aplicacion.retiroDeCarneHasta,
  conDescarga: aplicacion.documentoDeInventarioId !== null,
});

/** Los animales del lote que todavía no recibieron una aplicación en esta manga. */
export function pendientesDeSanidad<T extends AnimalParaPesar>(animales: T[], aplicadas: AplicadaCapturada[]): T[] {
  const atendidos = new Set(aplicadas.map((aplicada) => aplicada.animalId));
  return animales.filter((animal) => !atendidos.has(animal.id));
}

/** Los pendientes sin los que el operador dejó fuera (vaca preñada, enferma o que no está en la manga). */
export function sinExcluidos<T extends AnimalParaPesar>(pendientes: T[], excluidos: string[]): T[] {
  return pendientes.filter((animal) => !excluidos.includes(animal.id));
}

/** Los excluidos que todavía son pendientes: si alguien ya recibió su aplicación, deja de contar como excluido. */
export const excluidosVigentes = (pendientes: AnimalParaPesar[], excluidos: string[]): string[] =>
  excluidos.filter((id) => pendientes.some((animal) => animal.id === id));

/**
 * Cambia «Aplicación N de la serie» del servidor por el animal de esa fila, para que el operador sepa a quién quitar.
 * Sin ese encabezado devuelve el mensaje tal cual.
 */
export function nombrarAnimalEnError(mensaje: string, animales: AnimalParaPesar[]): string {
  return mensaje.replace(/Aplicación (\d+) de la serie/, (original, numero: string) => {
    const animal = animales[Number(numero) - 1];
    return animal ? `Animal ${rotuloDeAnimalEnManga(animal)}` : original;
  });
}

/**
 * Los datos de la serie «a todo el lote»: una aplicación por animal pendiente, cada una con su propia clave de captura.
 * `null` si lo escrito aún no sirve.
 */
export function datosDeLaSerie(
  edicion: EdicionDeAplicacion,
  pendientes: AnimalParaPesar[],
  nuevaClave: (animalId: string) => string = claveNueva,
): DatosDeAplicacion[] | null {
  const filas = pendientes.map((animal) => datosDeAplicacion(edicion, animal.id, nuevaClave(animal.id)));
  return filas.every((fila) => fila !== null) ? (filas as DatosDeAplicacion[]) : null;
}

const textoDeAnimales = (cabezas: number): string => `${cabezas} ${cabezas === 1 ? 'animal' : 'animales'}`;

const textoDeDosisPorAnimal = (edicion: EdicionDeAplicacion): string =>
  edicion.dosis.trim() ? ` (${edicion.dosis.trim()} ${edicion.unidadDeDosis ?? ''} por animal)` : '';

/** El mensaje para confirmar «aplicar a todo el lote»: qué, a cuántos, y qué retiro trae. */
export function resumenParaAplicarALote(
  contexto: {
    producto: ProductoParaAplicar;
    edicion: EdicionDeAplicacion;
    nombreDelLote: string | null;
    /** Cuántos pendientes se dejan fuera. */
    dejadosFuera?: number;
    /** Lo que sale de Inventarios, ya dicho en una frase; vacío si la aplicación no descuenta. */
    descuento?: string;
  },
  cabezas: number,
): string {
  const { producto, edicion, nombreDelLote, dejadosFuera = 0, descuento = '' } = contexto;
  const destino = nombreDelLote ? `del lote ${nombreDelLote}` : 'de la manga';
  const fuera = dejadosFuera ? ` Se dejan fuera ${dejadosFuera} (los que usted desmarcó).` : '';
  const retiro = [textoDeRetiroDeAplicacion(edicion, producto), descuento].filter(Boolean).join(' ');
  return `Se aplicará ${producto.nombre}${textoDeDosisPorAnimal(edicion)} a ${textoDeAnimales(cabezas)} ${destino} que faltan.${fuera} ${retiro} Se guardan todas o ninguna.`;
}

/** Lo que se le dice al operador antes de terminar la manga de sanidad. */
export function textoParaTerminarSanidad(aplicadas: number, faltan: number | null): string {
  const hechas = `Se aplicó a ${aplicadas} ${aplicadas === 1 ? 'animal' : 'animales'}`;
  return faltan ? `${hechas} y faltan ${faltan} del lote.` : `${hechas}.`;
}

/** La fecha de retiro más lejana entre las aplicadas, para decir hasta cuándo no se vende ni se ordeña. */
export function retiroMasLargo(aplicadas: AplicadaCapturada[], clase: 'leche' | 'carne'): string | null {
  const fechas = aplicadas
    .map((aplicada) => (clase === 'leche' ? aplicada.retiroDeLecheHasta : aplicada.retiroDeCarneHasta))
    .filter((fecha): fecha is string => fecha !== null);
  return fechas.length ? fechas.reduce((mayor, fecha) => (fecha > mayor ? fecha : mayor)) : null;
}
