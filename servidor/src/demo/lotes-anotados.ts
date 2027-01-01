/** Los lotes anotados con lo que costó cada producto, por las mismas rutas que las pantallas. */
import type { ClienteDeDemo } from './cliente.js';

export interface LoteAnotado {
  fecha: string;
  /** Lo que costó cada producto, como texto, por el código de su artículo. */
  costos: Record<string, string>;
}

interface Orden {
  id: string;
  fecha: string;
}

interface Ficha {
  productos: { articuloId: string; costo: string }[];
}

export async function lotesAnotados(cliente: ClienteDeDemo): Promise<LoteAnotado[]> {
  const articulos = await cliente.get<{ id: string; codigo: string }[]>('/api/inventarios/articulos');
  const codigos = new Map(articulos.map(({ id, codigo }) => [id, codigo]));
  const ordenes = await cliente.get<Orden[]>('/api/produccion/ordenes?estado=terminada');
  const lotes: LoteAnotado[] = [];
  for (const { id, fecha } of ordenes) {
    const { productos } = await cliente.get<Ficha>(`/api/produccion/ordenes/${id}`);
    lotes.push({ fecha, costos: Object.fromEntries(productos.map((p) => [codigos.get(p.articuloId)!, p.costo])) });
  }
  return lotes.sort((a, b) => a.fecha.localeCompare(b.fecha));
}
