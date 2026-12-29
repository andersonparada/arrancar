import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiRecetas, type Receta } from '../../servicios/recetas.api';
import { usarAccionesDeReceta } from './usar-acciones-de-receta';
import { usarPublicacion } from './usar-publicacion';

export function usarFichaDeReceta(recetaId: string) {
  const { datos: registro, cargando } = usarCarga<Receta | null>(
    () => apiRecetas.obtener(recetaId),
    null,
    'No se pudo traer la receta.',
  );
  return { registro, cargando, acciones: usarAccionesDeReceta(registro), publicacion: usarPublicacion(registro) };
}
