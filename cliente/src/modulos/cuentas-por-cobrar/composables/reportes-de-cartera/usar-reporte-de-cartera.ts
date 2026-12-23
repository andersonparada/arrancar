import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import {
  consultaDeCartera,
  definicionDeCartera,
  erroresDeCartera,
  filtrosInicialesDeCartera,
  type FiltrosDeCartera,
} from './definiciones-de-cartera';
import { usarPeticionDeCartera } from './usar-peticion-de-cartera';
import { usarReferenciasDeCartera } from './usar-referencias-de-cartera';

/** Los filtros escritos; los errores solo se muestran después de intentar. */
function usarFiltrosDeCartera(clave: Ref<string>) {
  const definicion = computed(() => definicionDeCartera(clave.value));
  const filtros = reactive<FiltrosDeCartera>(filtrosInicialesDeCartera(new Date()));
  const intentado = ref(false);
  const errores = computed(() => (definicion.value ? erroresDeCartera(definicion.value, filtros) : {}));
  return {
    definicion,
    filtros,
    intentado,
    hayErrores: computed(() => Object.keys(errores.value).length > 0),
    visibles: computed(() => (intentado.value ? errores.value : {})),
  };
}

/**
 * Un reporte de cartera: al abrirlo se arma solo si los filtros iniciales alcanzan (el estado de cuenta espera al
 * cliente, salvo que venga en la dirección) y los errores de los filtros se ven después de intentar.
 */
export function usarReporteDeCartera(clave: Ref<string>, clienteInicial: Ref<string>) {
  const { definicion, filtros, intentado, hayErrores, visibles: errores } = usarFiltrosDeCartera(clave);
  const referencias = usarReferenciasDeCartera(definicion);
  const peticion = usarPeticionDeCartera();

  async function generar(): Promise<void> {
    intentado.value = true;
    const actual = definicion.value;
    if (actual && !hayErrores.value) await peticion.pedir(actual.clave, consultaDeCartera(actual, filtros));
  }

  function empezar(): void {
    Object.assign(filtros, filtrosInicialesDeCartera(new Date()), { clienteId: clienteInicial.value });
    peticion.olvidar();
    intentado.value = false;
    if (!hayErrores.value) void generar();
  }

  onMounted(empezar);
  watch(clave, empezar);

  return { definicion, filtros, errores, referencias, estado: peticion.estado, generar, exportar: peticion.exportar };
}
