import { computed, ref, watch, type Ref } from 'vue';
import type { FoliosDelLibro } from '../servicios/impresiones.api';
import type { Periodo } from '../servicios/periodos.api';
import {
  ajustarAlLibro,
  ejercicioVigente,
  ejerciciosDisponibles,
  formularioDeImpresionInicial,
  opcionesDeMeses,
  problemaDelRango,
  tieneRangoFijo,
  type FormularioDeImpresion,
} from './edicion-de-impresion';

/** Lo que se escribe para pedir un libro, y lo que se ofrece según los períodos y los folios que se trajeron. */
export function usarFormularioDeImpresion(periodos: Ref<Periodo[]>, folios: Ref<FoliosDelLibro[]>) {
  const actual = new Date().getFullYear();
  const formulario = ref<FormularioDeImpresion>(formularioDeImpresionInicial(actual));

  const ejercicios = computed(() => ejerciciosDisponibles(periodos.value, actual));
  const meses = computed(() => opcionesDeMeses(periodos.value, formulario.value.ejercicio));
  const foliosDelLibro = computed(() => folios.value.find((f) => f.libro === formulario.value.libro));
  const problema = computed(() => problemaDelRango(formulario.value));
  const rangoFijo = computed(() => tieneRangoFijo(formulario.value.libro));

  watch(
    () => formulario.value.libro,
    () => (formulario.value = ajustarAlLibro(formulario.value)),
  );
  watch(ejercicios, (lista) => {
    formulario.value = { ...formulario.value, ejercicio: ejercicioVigente(lista, formulario.value.ejercicio, actual) };
  });

  return { formulario, ejercicios, meses, foliosDelLibro, problema, rangoFijo };
}
