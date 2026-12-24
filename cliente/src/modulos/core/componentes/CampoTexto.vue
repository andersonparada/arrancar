<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { contadorDeCaracteres } from '../utilidades/contador-de-caracteres';
import { usarErrorDescartable } from '../composables/usar-formulario';
import { usarErrorDeNumero } from '../composables/usar-numero-escrito';
import { conCeroAntesDelPunto, sinMiles, textoDeLaCasilla, textoNormalizado } from '../utilidades/numero-escrito';
import { mensajeDeValidacionNativa } from '../utilidades/validacion-nativa';
import type { PropsDeCampoDeTexto } from './campo-texto';

const props = defineProps<PropsDeCampoDeTexto>();

/**
 * Siempre texto, también con `tipo="number"`: el `v-model` de Vue sobre un `<input type="number">` entregaba un NÚMERO
 * a un formulario que declara texto, y `.trim()` o `=== ''` fallaban. Por eso el campo se enlaza a mano (`:value` e
 * `@input`); quien de verdad quiere un número usa `CampoNumero`. Con `tipo="number"` el texto se entrega normalizado
 * («.5» como «0.5»), y los de texto con teclado decimal (dinero, cantidades) reciben el cero antes del punto; la casilla
 * no se reescribe mientras se teclea.
 *
 * Los dos se dibujan como texto: el `<input type="number">` del navegador no deja escribir «1,000.00» y entrega vacío.
 * La coma de miles bien puesta se quita de lo entregado; lo mal escrito se entrega tal cual y se explica bajo el campo.
 */
const modelo = defineModel<string | null>();
const id = useId();
const escrito = ref('');
const esDeNumero = computed(() => props.tipo === 'number' || props.modoDeEntrada === 'decimal');
/** Lo que recibe el formulario de lo tecleado. */
function entrega(texto: string): string {
  if (!esDeNumero.value) return texto;
  const limpio = sinMiles(texto);
  return props.tipo === 'number' ? textoNormalizado(limpio) : conCeroAntesDelPunto(limpio);
}
const enLaCasilla = computed(() => textoDeLaCasilla(modelo.value, { escrito: escrito.value, entrega }));
const contador = computed(() =>
  props.contar && props.longitudMaxima ? contadorDeCaracteres(modelo.value, props.longitudMaxima) : null,
);
const errorDelServidor = usarErrorDescartable(
  () => props.error,
  () => modelo.value,
);
const numero = usarErrorDeNumero(
  () => (esDeNumero.value ? enLaCasilla.value : ''),
  () => props.etiqueta,
  (texto) => props.revisar?.(texto) ?? null,
);
const errorVisible = computed(() => errorDelServidor.value ?? numero.error.value ?? contador.value?.error ?? undefined);

/** Cambia el texto de la burbuja del navegador (sale en su idioma) por uno en español; se limpia al escribir. */
function alInvalidar(evento: Event): void {
  const campo = evento.target as HTMLInputElement;
  campo.setCustomValidity(
    mensajeDeValidacionNativa({ validez: campo.validity, tipo: props.tipo, maximo: props.maximo }),
  );
}
function alEscribir(evento: Event): void {
  const campo = evento.target as HTMLInputElement;
  campo.setCustomValidity('');
  escrito.value = campo.value;
  modelo.value = entrega(campo.value);
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label :for="id" class="text-sm font-medium text-tierra-700 dark:text-tierra-200">
      {{ etiqueta }}<span v-if="requerido" class="text-red-600" aria-hidden="true"> *</span>
    </label>
    <textarea
      v-if="multilinea"
      :id="id"
      v-model="modelo"
      rows="3"
      :placeholder="placeholder"
      :aria-invalid="!!errorVisible"
      :aria-describedby="errorVisible || ayuda ? `${id}-nota` : undefined"
      class="rounded-lg border-0 bg-white px-3 py-2.5 text-base ring-1 ring-tierra-200 placeholder:text-tierra-400 focus:ring-2 focus:ring-campo-500 aria-invalid:ring-red-500 sm:text-sm dark:bg-tierra-800 dark:ring-tierra-700"
    />
    <input
      v-else
      :id="id"
      :value="enLaCasilla"
      :type="tipo === 'number' ? 'text' : (tipo ?? 'text')"
      :step="paso"
      :inputmode="modoDeEntrada ?? (tipo === 'number' ? 'decimal' : undefined)"
      :max="maximo"
      :required="requerido"
      :placeholder="placeholder"
      :autocomplete="autocompletar"
      :autocapitalize="sinCorreccion ? 'none' : undefined"
      :autocorrect="sinCorreccion ? 'off' : undefined"
      :spellcheck="sinCorreccion ? false : undefined"
      :readonly="soloLectura"
      :maxlength="contar ? undefined : longitudMaxima"
      :aria-invalid="!!errorVisible"
      :aria-describedby="errorVisible || ayuda ? `${id}-nota` : undefined"
      class="rounded-lg border-0 bg-white px-3 py-2.5 text-base ring-1 ring-tierra-200 placeholder:text-tierra-400 read-only:bg-tierra-100 read-only:text-tierra-600 focus:ring-2 focus:ring-campo-500 aria-invalid:ring-red-500 sm:text-sm dark:bg-tierra-800 dark:ring-tierra-700 dark:read-only:bg-tierra-900"
      @invalid="alInvalidar"
      @input="alEscribir"
      @focus="numero.alEntrar"
      @blur="numero.alSalir"
      @keydown.enter="numero.alSalir"
    />
    <p v-if="errorVisible" :id="`${id}-nota`" class="text-sm text-red-700 dark:text-red-400">{{ errorVisible }}</p>
    <p v-else-if="ayuda" :id="`${id}-nota`" class="text-xs text-tierra-500">{{ ayuda }}</p>
    <p
      v-if="contador"
      class="text-right text-xs tabular-nums"
      :class="contador.excedido ? 'font-medium text-red-700 dark:text-red-400' : 'text-tierra-500'"
      aria-live="polite"
    >
      {{ contador.texto }}
    </p>
  </div>
</template>
