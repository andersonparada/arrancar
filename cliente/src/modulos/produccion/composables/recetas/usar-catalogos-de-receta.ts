import { ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { apiCatalogosDeReceta, type ArticuloParaReceta, type UnidadParaReceta } from '../../servicios/catalogos.api';
import { opcionesDeArticulos, unidadesDe } from './opciones-de-receta';

interface Catalogos {
  articulos: ArticuloParaReceta[];
  unidades: UnidadParaReceta[];
}

/** Los artículos y las unidades, y los empaques de cada artículo que se va eligiendo. */
export function usarCatalogosDeReceta() {
  const obtener = async (): Promise<Catalogos> => ({
    articulos: await apiCatalogosDeReceta.articulos(),
    unidades: await apiCatalogosDeReceta.unidades(),
  });
  const { datos, cargando, fallo } = usarCarga<Catalogos>(
    obtener,
    { articulos: [], unidades: [] },
    'No se pudieron traer los artículos.',
  );
  const conversiones = ref(new Map<string, { unidadId: string }[]>());

  async function traerEmpaques(articuloId: string): Promise<void> {
    if (conversiones.value.has(articuloId)) return;
    conversiones.value.set(articuloId, []);
    conversiones.value.set(articuloId, await apiCatalogosDeReceta.empaques(articuloId).catch(() => []));
  }

  const articulo = (id: string | null) => datos.value.articulos.find((a) => a.id === id);

  return {
    ...{ datos, cargando, fallo, traerEmpaques, articulo },
    nombreDe: (id: string): string => articulo(id)?.nombre ?? '',
    articulos: (elegido: string | null): OpcionDeRegistro[] => opcionesDeArticulos(datos.value.articulos, elegido),
    unidadesDe: (id: string | null): OpcionDeRegistro[] =>
      unidadesDe(articulo(id), datos.value.unidades, conversiones.value.get(id ?? '') ?? []),
  };
}

export type CatalogosDeReceta = ReturnType<typeof usarCatalogosDeReceta>;
