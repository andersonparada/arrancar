<script setup lang="ts">
import type { Contestacion } from '../../composables/lotes/que-paso';

/** «¿Qué pasó?» con una diferencia: ninguna respuesta viene marcada. */
defineProps<{ titulo: string; elegida: string | null; puedeHaberPerdida: boolean }>();
const emit = defineEmits<{ contestar: [contestacion: Contestacion] }>();
const BOTON =
  'rounded-lg px-3 py-2.5 text-left text-sm ring-1 focus-visible:outline-2 focus-visible:outline-campo-500 aria-pressed:bg-campo-700 aria-pressed:text-white aria-pressed:ring-campo-700';
const SUELTO = 'bg-white ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700';
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-semibold">{{ titulo }}</legend>
    <button
      type="button"
      class="flex w-full flex-col"
      :class="[BOTON, SUELTO]"
      :aria-pressed="elegida === 'normal'"
      @click="emit('contestar', 'normal')"
    >
      <span class="font-medium">Así sale normalmente</span>
      <span class="text-xs opacity-80">No se perdió nada: se usó más o menos, o rindió distinto.</span>
    </button>
    <button
      v-if="puedeHaberPerdida"
      type="button"
      class="block w-full font-medium"
      :class="[BOTON, SUELTO]"
      :aria-pressed="elegida === 'perdio'"
      @click="emit('contestar', 'perdio')"
    >
      Se echó a perder o se dañó
    </button>
    <slot v-if="elegida === 'perdio'" />
    <button
      type="button"
      class="block w-full font-medium"
      :class="[BOTON, SUELTO]"
      @click="emit('contestar', 'anote_mal')"
    >
      Anoté mal
    </button>
  </fieldset>
</template>
