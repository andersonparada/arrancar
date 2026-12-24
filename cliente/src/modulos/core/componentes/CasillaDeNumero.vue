<script setup lang="ts">
import { ref, useAttrs, useId, watch } from 'vue';
import { usarErrorDeNumero } from '../composables/usar-numero-escrito';
import { conCeroAntesDelPunto, sinMiles } from '../utilidades/numero-escrito';

/**
 * La casilla suelta de una cantidad (una grilla, el carrito, un contador), sin rótulo propio: los demás atributos van
 * al `<input>`. Entiende la coma de miles igual que `CampoTexto` y, si está mal escrito, lo dice debajo. El aviso
 * toma su propio renglón (`data-nota-de-casilla` en `estilos.css`): no estrecha la casilla ni la rejilla.
 */
defineOptions({ inheritAttrs: false });
const props = defineProps<{
  valor: string | number;
  etiqueta: string;
  modoDeEntrada?: 'decimal' | 'numeric';
  /** Lo que además debe cumplir lo escrito; devuelve qué corregir. */
  revisar?: (escrito: string) => string | null;
}>();
const emit = defineEmits<{ escribir: [texto: string]; cambiar: [texto: string] }>();
const atributos = useAttrs();
const id = useId();
const entrega = (texto: string): string => conCeroAntesDelPunto(sinMiles(texto));
const escrito = ref(String(props.valor));
watch(
  () => props.valor,
  (valor) => {
    if (entrega(escrito.value) !== String(valor)) escrito.value = String(valor);
  },
);
const numero = usarErrorDeNumero(
  () => escrito.value,
  () => props.etiqueta,
  (texto) => props.revisar?.(texto) ?? null,
);

function alEscribir(evento: Event): void {
  escrito.value = (evento.target as HTMLInputElement).value;
  emit('escribir', entrega(escrito.value));
}
</script>

<template>
  <input
    v-bind="atributos"
    :value="escrito"
    :inputmode="modoDeEntrada ?? 'decimal'"
    :aria-label="etiqueta"
    :aria-invalid="!!numero.error.value || atributos['aria-invalid'] === true"
    :aria-describedby="numero.error.value ? `${id}-nota` : undefined"
    @input="alEscribir"
    @change="emit('cambiar', entrega(escrito))"
    @focus="numero.alEntrar"
    @blur="numero.alSalir"
    @keydown.enter="numero.alSalir"
  />
  <span
    v-if="numero.error.value"
    :id="`${id}-nota`"
    role="alert"
    data-nota-de-casilla
    class="order-last col-span-full block w-full basis-full text-xs text-red-700 dark:text-red-400"
  >
    {{ numero.error.value }}
  </span>
</template>
