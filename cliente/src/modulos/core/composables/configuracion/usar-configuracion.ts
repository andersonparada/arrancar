import { ref, watch } from 'vue';
import { apiConfiguracion, type VariableConfiguracion } from '../../servicios/configuracion.api';
import { usarCarga } from '../usar-carga';
import { usarCambiosDeConfiguracion } from './usar-cambios-de-configuracion';
import { borradoresDe } from './valores-de-configuracion';

/** Las variables de la cuenta y la empresa activa: cambiarlas o volver a heredar el valor. */
export function usarConfiguracion() {
  const { datos: variables, cargar } = usarCarga(
    () => apiConfiguracion.listar(),
    [] as VariableConfiguracion[],
    'No se pudo cargar la configuración.',
  );
  const borradores = ref<Record<string, unknown>>({});
  watch(variables, (lista) => (borradores.value = borradoresDe(lista)));
  const { guardando, guardar, restablecer } = usarCambiosDeConfiguracion(borradores, cargar);

  return { variables, borradores, guardando, guardar, restablecer };
}
