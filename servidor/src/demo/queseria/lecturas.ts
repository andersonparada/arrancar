/** Lo que la comprobación y la hoja leen de Producción, por las mismas rutas que las pantallas. */
import type { ClienteDeDemo } from '../cliente.js';
import { lotesAnotados } from '../lotes-anotados.js';
import type { CodigoDeProducto } from './datos.js';

export interface TinaAnotada {
  fecha: string;
  /** Lo que costó cada producto, como texto. */
  costos: Record<CodigoDeProducto, string>;
}

export async function articulosDeLaQueseria(duena: ClienteDeDemo): Promise<Map<string, string>> {
  const lista = await duena.get<{ id: string; codigo: string }[]>('/api/inventarios/articulos');
  return new Map(lista.map(({ id, codigo }) => [id, codigo]));
}

export const tinasAnotadas = (duena: ClienteDeDemo): Promise<TinaAnotada[]> =>
  lotesAnotados(duena) as Promise<TinaAnotada[]>;
