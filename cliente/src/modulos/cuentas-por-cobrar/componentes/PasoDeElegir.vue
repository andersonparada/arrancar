<script setup lang="ts">
import { computed } from 'vue';
import { Minus } from 'lucide-vue-next';
import {
  alternarSin,
  elegidas,
  quitarUno,
  tocar,
  type PasoDeOpciones,
  type Respuesta,
} from '../composables/opciones-de-venta';

/** Un ingrediente con opciones: un botón grande por sabor (cada toque suma uno) y, si se puede, «Sin…». */
const props = defineProps<{ paso: PasoDeOpciones }>();
const respuesta = defineModel<Respuesta>({ required: true });

const renglon = computed(() => props.paso.renglon);
const van = computed(() => elegidas(respuesta.value));
const titulo = computed(() => {
  const { nombre, seElige } = renglon.value;
  const base = props.paso.componente ? `${props.paso.componente}: ${nombre}` : nombre;
  return seElige ? `${base}: elija ${props.paso.requerido}` : base;
});
const clase = (activo: boolean) =>
  activo
    ? 'bg-campo-700 text-white dark:bg-campo-600'
    : 'bg-white text-tierra-800 ring-1 ring-tierra-200 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-700';
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="flex w-full items-baseline justify-between gap-2 font-semibold">
      <span class="min-w-0 break-words">{{ titulo }}</span>
      <span v-if="renglon.seElige && !respuesta.sin" class="shrink-0 text-sm font-normal" aria-live="polite">
        {{ van }} de {{ paso.requerido }}
      </span>
    </legend>
    <ul v-if="renglon.seElige" class="grid grid-cols-2 gap-2">
      <li v-for="articulo in renglon.articulos" :key="articulo.articuloId" class="flex gap-1">
        <button
          type="button"
          class="min-h-12 min-w-0 flex-1 rounded-lg px-3 py-2 text-left text-sm font-medium break-words disabled:opacity-50"
          :class="clase(!!respuesta.veces[articulo.articuloId])"
          :disabled="respuesta.sin"
          :aria-pressed="!!respuesta.veces[articulo.articuloId]"
          @click="respuesta = tocar(respuesta, paso, articulo.articuloId)"
        >
          {{ articulo.nombre }}
          <strong v-if="respuesta.veces[articulo.articuloId] && paso.requerido > 1" class="whitespace-nowrap">
            ×{{ respuesta.veces[articulo.articuloId] }}
          </strong>
        </button>
        <button
          v-if="respuesta.veces[articulo.articuloId] && paso.requerido > 1"
          type="button"
          class="flex min-h-12 w-10 shrink-0 items-center justify-center rounded-lg bg-tierra-100 dark:bg-tierra-800"
          :aria-label="`Uno menos de ${articulo.nombre}`"
          @click="respuesta = quitarUno(respuesta, articulo.articuloId)"
        >
          <Minus class="size-5" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <button
      v-if="renglon.sePuedeQuitar"
      type="button"
      class="min-h-12 rounded-lg px-4 text-sm font-medium"
      :class="clase(respuesta.sin)"
      :aria-pressed="respuesta.sin"
      @click="respuesta = alternarSin(respuesta)"
    >
      Sin {{ renglon.nombre.toLocaleLowerCase('es') }}
    </button>
  </fieldset>
</template>
