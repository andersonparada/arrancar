import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { DatosDeProduccionEsperada, ProduccionEsperada } from '../../servicios/producciones-esperadas.api';
import type { ProductoDeCultivo } from '../../servicios/productos-de-cultivo.api';
import { numeroDeCantidad } from '../aplicaciones/calculos-de-aplicacion';

/** Un coproducto del ciclo con lo que se espera de él, mientras se escribe. */
export interface FilaDeProduccion {
  articuloId: string;
  nombre: string;
  /** La unidad base del artículo: la cantidad se escribe en ella. */
  unidad: string;
  /** Vacío: todavía no se anota. */
  cantidad: string;
}

const FORMA_DE_CANTIDAD = /^\d{1,10}(\.\d{1,4})?$/;

/** Los coproductos del cultivo que el ciclo da: los que no cuentan en la producción y son de su destino o de ninguno. */
export function coproductosDelCiclo(productos: ProductoDeCultivo[], destinoId: string | null): ProductoDeCultivo[] {
  const vistos = new Set<string>();
  return productos
    .filter(({ papel, cuentaEnProduccion }) => papel === 'coproducto' && !cuentaEnProduccion)
    .filter((producto) => producto.destinoId === null || producto.destinoId === destinoId)
    .filter((producto) => !vistos.has(producto.articuloId) && !!vistos.add(producto.articuloId));
}

/** Los textos de la cantidad guardada: sin ceros de más al final. */
const comoSeEscribe = (cantidad: string): string => String(Number(cantidad));

/**
 * Una fila por coproducto, por nombre, con lo ya guardado. Lo guardado de un artículo que ya no es coproducto del ciclo
 * también se ve, para poder quitarlo.
 */
export function filasDeProduccion(
  coproductos: ProductoDeCultivo[],
  guardadas: ProduccionEsperada[],
): FilaDeProduccion[] {
  const cantidadDe = new Map(guardadas.map(({ articuloId, cantidad }) => [articuloId, cantidad]));
  const delCultivo = coproductos.map(({ articuloId, articuloNombre, unidadBaseNombre }) => ({
    articuloId,
    nombre: articuloNombre,
    unidad: unidadBaseNombre,
  }));
  const sobrantes = guardadas
    .filter(({ articuloId }) => !delCultivo.some((fila) => fila.articuloId === articuloId))
    .map(({ articuloId, articuloNombre, unidadBaseNombre }) => ({
      articuloId,
      nombre: articuloNombre,
      unidad: unidadBaseNombre,
    }));
  return [...delCultivo, ...sobrantes]
    .map((fila) => ({
      ...fila,
      cantidad: cantidadDe.has(fila.articuloId) ? comoSeEscribe(cantidadDe.get(fila.articuloId)!) : '',
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Lo que se manda: solo las filas con cantidad (la lista completa reemplaza a la guardada). */
export const datosDeProducciones = (filas: FilaDeProduccion[]): DatosDeProduccionEsperada[] =>
  filas
    .filter(({ cantidad }) => cantidad.trim())
    .map(({ articuloId, cantidad }) => ({ articuloId, cantidad: sinMiles(cantidad.trim()) }));

/** Lo que falta para poder guardar, en palabras del operador; `null` si ya se puede. */
export function faltaParaGuardar(filas: FilaDeProduccion[]): string | null {
  const mala = filas.find(
    ({ cantidad }) =>
      cantidad.trim() && (!FORMA_DE_CANTIDAD.test(cantidad.trim()) || numeroDeCantidad(cantidad) === null),
  );
  return mala
    ? `${mala.nombre}: escriba una cantidad mayor que cero, con hasta cuatro decimales, o déjela vacía.`
    : null;
}

/** Si lo escrito es distinto de lo guardado: sin cambios no hay nada que guardar. */
export function hayCambios(filas: FilaDeProduccion[], guardadas: ProduccionEsperada[]): boolean {
  const antes = new Map(guardadas.map(({ articuloId, cantidad }) => [articuloId, Number(cantidad)]));
  const ahora = datosDeProducciones(filas);
  return (
    ahora.length !== antes.size || ahora.some(({ articuloId, cantidad }) => antes.get(articuloId) !== Number(cantidad))
  );
}

/**
 * La ayuda bajo el título. La cantidad es el total del ciclo en la unidad base del artículo (con ella se reparte el
 * costo conjunto), no un rendimiento por manzana; con `bloquear` la empresa no deja cosechar sin ella.
 */
export const ayudaDeProduccionEsperada = (sinProduccionEsperada: string): string =>
  'Escriba el total que espera cosechar de cada producto en todo el ciclo, en la unidad con que está en Inventarios ' +
  `(se indica en cada campo), en el estado en que se vende.${sinProduccionEsperada === 'bloquear' ? ' Su empresa lo exige para cosechar.' : ''}`;

/** La ayuda de un campo: el total del ciclo y su unidad, sin ejemplos fijos. */
export const ayudaDeFila = ({ unidad }: Pick<FilaDeProduccion, 'unidad'>): string =>
  `Total del ciclo, en ${unidad} (la unidad con que está en Inventarios).`;
