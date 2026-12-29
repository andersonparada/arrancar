<script setup lang="ts">
import { ref, watch } from 'vue';
import type { Contestacion } from '../../composables/lotes/que-paso';

/** «¿Qué pasó?» con una diferencia: ninguna respuesta viene marcada. */
const props = defineProps<{
  titulo: string;
  elegida: string | null;
  puedeHaberPerdida: boolean;
  /** Ya escribió cuánto se perdió: se deja a la vista para verlo y corregirlo. */
  perdidaAnotada?: boolean;
  /** Pidió anotar que algo se perdió: se muestra dónde escribirlo sin contestar por él. */
  pidioAnotar?: boolean;
  /** Lo perdido no puede ser la causa de la diferencia: se sigue viendo, pero no se ofrece como respuesta. */
  noExplica?: boolean;
  /** Lo anotado ya cuadra: no hay qué contestar, pero la casilla se queda donde está. */
  cuadra?: boolean;
  ayudaNormal?: string;
  ayudaDeAnoteMal?: string;
}>();
const emit = defineEmits<{ contestar: [contestacion: Contestacion] }>();
/**
 * La casilla de lo perdido, una vez a la vista, se queda mientras dure la pregunta: borrarla o escribir «0» para
 * corregirla no la quita bajo los dedos (ni cierra el teclado del celular).
 */
const huboPerdida = ref(props.perdidaAnotada || props.pidioAnotar);
watch(
  () => props.perdidaAnotada || props.pidioAnotar,
  (aLaVista) => (huboPerdida.value ||= aLaVista),
);
const BOTON =
  'rounded-lg px-3 py-2.5 text-left text-sm ring-1 focus-visible:outline-2 focus-visible:outline-campo-500 aria-pressed:bg-campo-700 aria-pressed:text-white aria-pressed:ring-campo-700';
const SUELTO = 'bg-white ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700';
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-semibold">{{ titulo }}</legend>
    <p v-if="cuadra" class="text-sm" role="status">Ya cuadra con lo que preparó: no hace falta contestar.</p>
    <button
      v-if="!cuadra"
      type="button"
      class="flex w-full flex-col"
      :class="[BOTON, SUELTO]"
      :aria-pressed="elegida === 'normal'"
      @click="emit('contestar', 'normal')"
    >
      <span class="font-medium">Así sale normalmente</span>
      <span class="text-xs opacity-80">{{
        ayudaNormal ??
        (perdidaAnotada
          ? 'Además de lo que se perdió, así se usa.'
          : 'No se perdió nada: se usó más o menos, o rindió distinto.')
      }}</span>
    </button>
    <button
      v-if="!cuadra && !noExplica && (puedeHaberPerdida || huboPerdida)"
      type="button"
      class="block w-full font-medium"
      :class="[BOTON, SUELTO]"
      :aria-pressed="elegida === 'perdio'"
      @click="emit('contestar', 'perdio')"
    >
      {{ perdidaAnotada ? 'Es por lo que se echó a perder' : 'Se echó a perder o se dañó' }}
    </button>
    <slot v-if="huboPerdida || elegida === 'perdio'" />
    <button
      v-if="!cuadra"
      type="button"
      class="flex w-full flex-col"
      :class="[BOTON, SUELTO]"
      @click="emit('contestar', 'anote_mal')"
    >
      <span class="font-medium">Anoté mal</span>
      <span v-if="ayudaDeAnoteMal" class="text-xs opacity-80">{{ ayudaDeAnoteMal }}</span>
    </button>
  </fieldset>
</template>
