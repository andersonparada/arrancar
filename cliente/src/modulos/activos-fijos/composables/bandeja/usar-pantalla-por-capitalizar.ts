import { computed, ref } from 'vue';
import { usarPorCompletar } from '../salidas/usar-por-completar';
import { usarBandeja } from './usar-bandeja';
import { usarCapitalizacion } from './usar-capitalizacion';
import { usarDescartadas } from './usar-descartadas';
import { usarDescartes } from './usar-descartes';

export type PestanaDeBandeja = 'por-capitalizar' | 'descartadas';

/** Todo lo que se hace desde «Por capitalizar»; al terminar cualquier acción la bandeja se vuelve a traer. */
export function usarPantallaPorCapitalizar() {
  const bandeja = usarBandeja();
  const completar = usarPorCompletar();
  const recargar = async () => void (await Promise.all([bandeja.cargar(), completar.cargar()]));
  const pestana = ref<PestanaDeBandeja>('por-capitalizar');
  return {
    pestana,
    bandeja,
    completar,
    descartes: usarDescartes(recargar),
    descartadas: usarDescartadas(
      computed(() => pestana.value === 'descartadas'),
      recargar,
    ),
    capitalizacion: usarCapitalizacion(recargar),
  };
}
