import { computed, ref, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { modulosCliente } from '../../../indice';
import type { VariableConfiguracion } from '../../servicios/configuracion.api';
import { agruparPorModulo, filtrarVariables, moduloDelEnlace, nombresDeModulos } from './agrupacion-de-configuracion';

/**
 * Lo que la pantalla muestra: la búsqueda, el módulo elegido (va en `?modulo=` para poder enlazarlo) y las
 * variables ya agrupadas. Con texto se busca en todos los módulos; el selector muestra cuántas coinciden en cada uno.
 */
export function usarVistaDeConfiguracion(variables: Ref<VariableConfiguracion[]>) {
  const ruta = useRoute();
  const enrutador = useRouter();
  const busqueda = ref('');
  const nombres = nombresDeModulos(modulosCliente);

  const coincidencias = computed(() => agruparPorModulo(filtrarVariables(variables.value, busqueda.value), nombres));
  const modulos = computed(() => agruparPorModulo(variables.value, nombres));
  const moduloActual = computed(() => moduloDelEnlace(modulos.value, ruta.query.modulo));
  const visibles = computed(() =>
    moduloActual.value ? coincidencias.value.filter((m) => m.clave === moduloActual.value) : coincidencias.value,
  );

  const elegirModulo = (clave: string | null) =>
    enrutador.replace({ query: { ...ruta.query, modulo: clave ?? undefined } });
  const verTodos = () => {
    busqueda.value = '';
    return elegirModulo(null);
  };

  return { busqueda, modulos, coincidencias, visibles, moduloActual, elegirModulo, verTodos };
}
