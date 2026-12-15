import { computed, ref, watch, type Ref } from 'vue';
import { apiConceptos, type ResultadoDePruebaDeFormula, type UsosDeFormula } from '../../servicios/conceptos.api';
import {
  camposDePrueba,
  problemaAntesDeProbar,
  solicitudDePrueba,
  valoresVigentes,
  type ValoresDePrueba,
} from './edicion-de-formula';

const SIN_USOS: UsosDeFormula = { variables: [], parametros: [], conceptos: [] };

/** Lo que la pantalla muestra de la prueba: los datos pedidos, lo escrito, el resultado y el error. */
function usarEstadoDeLaPrueba() {
  const usos = ref<UsosDeFormula>(SIN_USOS);
  const valores = ref<ValoresDePrueba>({});
  const resultado = ref<ResultadoDePruebaDeFormula | null>(null);
  const error = ref<string | null>(null);
  const probando = ref(false);
  const campos = computed(() => camposDePrueba(usos.value));
  return { usos, valores, resultado, error, probando, campos };
}

type EstadoDeLaPrueba = ReturnType<typeof usarEstadoDeLaPrueba>;

/** Manda la prueba al servidor y deja en el estado su respuesta o el error que dio. */
async function enviarPrueba(texto: string, estado: EstadoDeLaPrueba): Promise<void> {
  estado.probando.value = true;
  try {
    const respuesta = await apiConceptos.probarFormula(
      solicitudDePrueba(texto, estado.campos.value, estado.valores.value),
    );
    estado.usos.value = respuesta.usos;
    estado.valores.value = valoresVigentes(estado.valores.value, camposDePrueba(respuesta.usos));
    estado.resultado.value = respuesta;
  } catch (fallo) {
    estado.resultado.value = null;
    estado.error.value = fallo instanceof Error ? fallo.message : 'No se pudo probar la fórmula.';
  } finally {
    estado.probando.value = false;
  }
}

/**
 * «Probar» la fórmula con datos de ejemplo (nunca de un trabajador real). La primera prueba averigua qué datos usa la
 * fórmula; la pantalla los pide y la siguiente da el resultado. Cambiar la fórmula borra el resultado anterior.
 */
export function usarPruebaDeFormula(formulaTexto: Ref<string>) {
  const estado = usarEstadoDeLaPrueba();

  watch(formulaTexto, () => {
    estado.resultado.value = null;
    estado.error.value = null;
  });

  async function probar(): Promise<void> {
    const texto = formulaTexto.value.trim();
    estado.error.value = problemaAntesDeProbar(texto, estado.campos.value, estado.valores.value);
    if (estado.error.value === null) await enviarPrueba(texto, estado);
  }

  return { ...estado, probar };
}
