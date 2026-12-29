import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiRecetas, type Preparados, type Receta } from '../../servicios/recetas.api';
import { usarAccionesDeReceta } from './usar-acciones-de-receta';
import { usarPublicacion } from './usar-publicacion';

export function usarFichaDeReceta(recetaId: string) {
  const { datos: registro, cargando } = usarCarga<Receta | null>(
    () => apiRecetas.obtener(recetaId),
    null,
    'No se pudo traer la receta.',
  );
  const { datos: preparados } = usarCarga<Preparados | null>(
    () => apiRecetas.preparados(recetaId),
    null,
    'No se pudo traer lo preparado y vendido.',
  );
  return {
    registro,
    cargando,
    preparados,
    acciones: usarAccionesDeReceta(registro),
    publicacion: usarPublicacion(registro),
  };
}
