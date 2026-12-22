import { computed, ref, watch, type Ref } from 'vue';
import type { NivelEditable, VariableConfiguracion } from '../../servicios/configuracion.api';
import { heredadoDe } from './control-de-variable';

/** Cómo pasa un editor del valor guardado a lo que se escribe, y de vuelta (`null` si aún no se puede guardar). */
export interface ConversionDeEditor<E> {
  desde(valor: unknown): E;
  hacia(estado: E): unknown;
}

/**
 * Lo escrito en un editor propio. Empieza con lo guardado en el nivel, o con lo que se hereda (así cambiar un dato no
 * borra los demás); solo al cambiar algo pone un valor en el borrador, y vuelve a empezar al recargar la variable.
 */
export function usarEstadoDeEditor<E>(
  props: { variable: VariableConfiguracion; nivel: NivelEditable },
  borrador: Ref<unknown>,
  conversion: ConversionDeEditor<E>,
) {
  const inicial = () => conversion.desde(borrador.value ?? heredadoDe(props.variable, props.nivel));
  const estado = ref(inicial()) as Ref<E>;
  const tocado = ref(false);
  watch(
    () => props.variable,
    () => {
      estado.value = inicial();
      tocado.value = false;
    },
  );

  const cambiar = (nuevo: E) => {
    estado.value = nuevo;
    tocado.value = true;
    borrador.value = conversion.hacia(nuevo);
  };
  const incompleto = computed(() => tocado.value && conversion.hacia(estado.value) === null);

  return { estado, cambiar, incompleto };
}
