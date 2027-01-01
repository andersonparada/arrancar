/** Lo que la comprobación y la hoja leen de Producción, por las mismas rutas que las pantallas. */
import type { ClienteDeDemo } from '../cliente.js';
import type { CodigoDeProducto } from './datos.js';

export interface TinaAnotada {
  fecha: string;
  /** Lo que costó cada producto, como texto. */
  costos: Record<CodigoDeProducto, string>;
}

interface Orden {
  id: string;
  fecha: string;
  estado: string;
}

interface Ficha {
  productos: { articuloId: string; costo: string }[];
}

export async function articulosDeLaQueseria(duena: ClienteDeDemo): Promise<Map<string, string>> {
  const lista = await duena.get<{ id: string; codigo: string }[]>('/api/inventarios/articulos');
  return new Map(lista.map(({ id, codigo }) => [id, codigo]));
}

export async function tinasAnotadas(duena: ClienteDeDemo): Promise<TinaAnotada[]> {
  const codigos = await articulosDeLaQueseria(duena);
  const ordenes = await duena.get<Orden[]>('/api/produccion/ordenes?estado=terminada');
  const tinas: TinaAnotada[] = [];
  for (const { id, fecha } of ordenes) {
    const { productos } = await duena.get<Ficha>(`/api/produccion/ordenes/${id}`);
    const costos = Object.fromEntries(productos.map((p) => [codigos.get(p.articuloId)!, p.costo]));
    tinas.push({ fecha, costos: costos as TinaAnotada['costos'] });
  }
  return tinas.sort((a, b) => a.fecha.localeCompare(b.fecha));
}
