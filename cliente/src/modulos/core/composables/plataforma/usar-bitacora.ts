import { ref, watch } from 'vue';
import { apiPlataforma, type EntradaBitacora, type TipoDeEntradaBitacora } from '../../servicios/plataforma.api';
import { usarCarga } from '../usar-carga';
import { detalleDeLaEntrada } from './entrada-de-bitacora';

/** Las entradas recientes de lo que hace soporte, todas o las de un filtro. */
export function usarBitacora() {
  const filtro = ref<TipoDeEntradaBitacora | ''>('');
  const { datos: entradas, cargar } = usarCarga<EntradaBitacora[]>(
    () => apiPlataforma.bitacora(filtro.value || undefined),
    [],
    'No se pudo cargar la bitácora.',
  );
  watch(filtro, cargar);
  return { entradas, filtro, detalleDeLaEntrada };
}
