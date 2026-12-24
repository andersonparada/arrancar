import { computed, getCurrentScope, onScopeDispose, ref } from 'vue';
import { errorDeNumeroEscrito } from '../utilidades/numero-escrito';
import { anotarCampoDeNumero } from '../utilidades/numeros-mal-escritos';

/**
 * El error de una casilla de número. No se dice mientras se teclea (a «1,000» se llega pasando por «1,0»): aparece al
 * salir de la casilla o al pulsar Entrar, y mientras se vea no se puede guardar.
 */
export function usarErrorDeNumero(
  escrito: () => string,
  etiqueta: () => string,
  revisar: (texto: string) => string | null = () => null,
) {
  const escribiendo = ref(false);
  const error = computed(() => (escribiendo.value ? null : (errorDeNumeroEscrito(escrito()) ?? revisar(escrito()))));
  const quitar = anotarCampoDeNumero(() => (error.value ? `Revise «${etiqueta()}». ${error.value}` : null));
  if (getCurrentScope()) onScopeDispose(quitar);
  return {
    error,
    alEntrar: () => void (escribiendo.value = true),
    alSalir: () => void (escribiendo.value = false),
  };
}
