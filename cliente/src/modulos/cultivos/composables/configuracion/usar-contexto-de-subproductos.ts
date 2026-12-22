import { computed, onMounted, ref } from 'vue';
import { apiConfiguracion, type VariableConfiguracion } from '@/modulos/core/servicios/configuracion.api';
import { CLAVE_SUBPRODUCTO_APARTE } from './reglas-de-subproducto-tras-cierre';

const efectivoDe = (variables: VariableConfiguracion[], clave: string): unknown =>
  variables.find((variable) => variable.clave === clave)?.efectivo;

/** Lo que el editor del subproducto con el ciclo cerrado necesita de su variable hermana: qué hace el subproducto suelto. */
export function usarContextoDeSubproductos() {
  const variables = ref<VariableConfiguracion[]>([]);
  onMounted(async () => {
    try {
      variables.value = await apiConfiguracion.listar();
    } catch {
      variables.value = [];
    }
  });
  return { subproductoAparte: computed(() => efectivoDe(variables.value, CLAVE_SUBPRODUCTO_APARTE)) };
}
