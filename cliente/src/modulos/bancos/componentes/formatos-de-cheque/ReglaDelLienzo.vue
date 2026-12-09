<script setup lang="ts">
import { computed } from 'vue';
import { marcasDeRegla, PIXELES_POR_MM } from '../../composables/formatos-de-cheque/estilos-de-impresion-de-cheque';

/**
 * La regla en milímetros de arriba o de la izquierda del papel. Solo orienta (los lectores de pantalla la saltan): cada
 * 10 mm una marca con su número, o cada 20 mm si la vista es chica y no cabrían.
 */
const props = defineProps<{
  largoMm: number;
  escala: number;
  /** Lo que ocupa la regla antes de que empiece el papel, en píxeles. */
  margen: number;
  orientacion: 'horizontal' | 'vertical';
}>();

const separacion = computed(() => (PIXELES_POR_MM * props.escala * 10 < 28 ? 20 : 10));
const marcas = computed(() => marcasDeRegla(props.largoMm, separacion.value));
const posicion = (mm: number): string => `${props.margen + mm * PIXELES_POR_MM * props.escala}px`;
const horizontal = computed(() => props.orientacion === 'horizontal');
</script>

<template>
  <div
    class="pointer-events-none absolute text-[10px] leading-none text-tierra-600 select-none dark:text-tierra-300"
    :class="horizontal ? 'top-0 left-0 h-[22px] w-full' : 'top-0 left-0 h-full w-[22px]'"
    aria-hidden="true"
  >
    <span
      v-for="marca in marcas"
      :key="marca.mm"
      class="absolute"
      :class="horizontal ? 'top-0 border-l border-tierra-400 pl-0.5' : 'left-0 border-t border-tierra-400 pt-0.5'"
      :style="horizontal ? { left: posicion(marca.mm) } : { top: posicion(marca.mm) }"
    >
      {{ marca.etiqueta }}
    </span>
  </div>
</template>
