<script setup lang="ts">
import { computed, useId } from 'vue';
import {
  casillaDeSaldoInicial,
  opcionesDeCausa,
  type EdicionDeDescarte,
} from '../../composables/recepciones/edicion-de-descarte';
import { ENLACE_DE_SALDO_INICIAL } from '../../composables/recepciones/textos-de-descarte';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';

/**
 * Lo que el servidor pide saber del saldo inicial: en una compra anterior al inicio, la causa; en una posterior, una
 * casilla sin marcar (tras un enlace, pasado el plazo).
 */
const props = defineProps<{ linea: LineaPorRecibir; error?: string }>();
const edicion = defineModel<EdicionDeDescarte>({ required: true });
const id = useId();
const casilla = computed(() => casillaDeSaldoInicial(props.linea));
const conCasilla = computed(
  () =>
    props.linea.preguntaDeCausa === 'opcional' ||
    (props.linea.preguntaDeCausa === 'opcional_fuera_de_plazo' && edicion.value.enlaceAbierto),
);
</script>

<template>
  <fieldset
    v-if="linea.preguntaDeCausa === 'obligatoria'"
    class="space-y-1"
    :aria-describedby="error ? `${id}-error` : undefined"
  >
    <legend class="text-sm font-medium">Por qué la descarta <span class="text-red-600">*</span></legend>
    <label v-for="opcion in opcionesDeCausa(linea)" :key="opcion.valor" class="flex cursor-pointer gap-3 py-1.5">
      <input v-model="edicion.causa" type="radio" :name="id" :value="opcion.valor" class="mt-0.5 size-5 shrink-0" />
      <span class="text-sm">
        <span class="block font-medium">{{ opcion.etiqueta }}</span>
        <span class="block text-tierra-600 dark:text-tierra-300">{{ opcion.ayuda }}</span>
      </span>
    </label>
    <p v-if="error" :id="`${id}-error`" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ error }}</p>
  </fieldset>
  <button
    v-else-if="linea.preguntaDeCausa === 'opcional_fuera_de_plazo' && !edicion.enlaceAbierto"
    type="button"
    class="text-sm font-medium text-campo-800 underline dark:text-campo-300"
    @click="edicion.enlaceAbierto = true"
  >
    {{ ENLACE_DE_SALDO_INICIAL }}
  </button>
  <template v-if="conCasilla">
    <label class="flex cursor-pointer gap-3">
      <input
        v-model="edicion.yaEnSaldos"
        type="checkbox"
        class="mt-0.5 size-5 shrink-0 rounded border-tierra-300 text-campo-700 focus:ring-campo-500"
      />
      <span class="text-sm">
        <span class="block font-medium">{{ casilla.etiqueta }}</span>
        <span class="block text-tierra-600 dark:text-tierra-300">{{ casilla.ayuda }}</span>
      </span>
    </label>
    <p v-if="error" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ error }}</p>
  </template>
</template>
