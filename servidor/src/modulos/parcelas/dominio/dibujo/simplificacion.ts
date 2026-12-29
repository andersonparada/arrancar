/** Douglas-Peucker sobre un anillo: quita los vértices que no se separan de la línea más que la tolerancia. */
import { distancia, distanciaAlSegmento, type AnilloPlano } from './plano.js';
import type { Punto } from './proyeccion.js';

interface Marcado {
  puntos: Punto[];
  tolerancia: number;
  conservar: Set<number>;
}

function marcar({ puntos, tolerancia, conservar }: Marcado, tramo: [number, number]): void {
  const pendientes = [tramo];
  while (pendientes.length > 0) {
    const [desde, hasta] = pendientes.pop() as [number, number];
    let mayor = tolerancia;
    let elegido = -1;
    for (let i = desde + 1; i < hasta; i++) {
      const d = distanciaAlSegmento(puntos[i] as Punto, puntos[desde] as Punto, puntos[hasta] as Punto);
      if (d > mayor) [mayor, elegido] = [d, i];
    }
    if (elegido < 0) continue;
    conservar.add(elegido);
    pendientes.push([desde, elegido], [elegido, hasta]);
  }
}

/**
 * Toma uno de cada tantos hasta caber en el tope, en una sola pasada. Douglas-Peucker crece con el cuadrado de los
 * vértices en el peor caso: antes de llamarlo en una consulta se acota con esto.
 */
export function unoDeCadaTantos<T>(lista: T[], tope: number): T[] {
  const cada = Math.ceil(lista.length / tope);
  return cada <= 1 ? lista : lista.filter((_, i) => i % cada === 0);
}

/**
 * Devuelve los índices que se conservan, en orden. El anillo se parte por su vértice más lejano del primero; si quedaran
 * menos de 3 vértices se devuelve entero.
 */
export function indicesSimplificados(anillo: AnilloPlano, tolerancia: number): number[] {
  const todos = anillo.map((_, i) => i);
  if (anillo.length <= 3) return todos;
  const primero = anillo[0] as Punto;
  const lejano = todos.reduce((a, b) =>
    distancia(primero, anillo[b] as Punto) > distancia(primero, anillo[a] as Punto) ? b : a,
  );
  const puntos = [...anillo, primero];
  const conservar = new Set([0, lejano]);
  marcar({ puntos, tolerancia, conservar }, [0, lejano]);
  marcar({ puntos, tolerancia, conservar }, [lejano, anillo.length]);
  const elegidos = todos.filter((i) => conservar.has(i));
  return elegidos.length >= 3 ? elegidos : todos;
}
