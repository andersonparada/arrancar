import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarLigadura } from '../carga-inicial/usar-ligadura';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { apiPlantaciones, type Plantacion } from '../../servicios/plantaciones.api';
import { usarAccionesDePlantacion } from './usar-acciones-de-plantacion';

interface FichaCargada {
  plantacion: Plantacion | null;
  ciclos: Ciclo[];
}

/** La ficha de una plantación: sus datos y, si el usuario ve ciclos, los que cuelgan de ella (formación y campañas). */
export function usarFichaDePlantacion(plantacionId: string) {
  const veCiclos = usarSesion().puede('cultivos.ciclos.ver');
  const { datos, cargando, fallo, cargar } = usarCarga<FichaCargada>(
    async () => {
      const plantacion = await apiPlantaciones.obtener(plantacionId);
      const { localidadId, cultivoId } = plantacion;
      const delaLocalidad = veCiclos ? await apiCiclos.listar({ localidadId, cultivoId }) : [];
      return { plantacion, ciclos: delaLocalidad.filter((ciclo) => ciclo.plantacionId === plantacionId) };
    },
    { plantacion: null, ciclos: [] },
    'No se pudo cargar la plantación.',
  );

  const plantacion = computed(() => datos.value.plantacion);
  const ligadura = usarLigadura({ plantacionId, plantacion, recargar: cargar });
  const recargar = async () => void (await Promise.all([cargar(), ligadura?.refrescar()]));

  return {
    plantacion,
    ligadura,
    acciones: usarAccionesDePlantacion(plantacion, recargar),
    ciclos: computed(() => datos.value.ciclos),
    veCiclos,
    cargando,
    fallo,
  };
}
