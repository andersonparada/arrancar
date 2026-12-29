<script setup lang="ts">
import { computed } from 'vue';
import type { Posicion } from '../../servicios/dibujos.api';
import { enLienzo, lienzoDe, trazo } from '../../composables/dibujos/trazos';

/** La forma de un terreno con el norte arriba, su escala y el número de cada esquina. */
const props = defineProps<{
  posiciones: Posicion[];
  cerrada: boolean;
  etiqueta: string;
  /** La orilla, si tiene lados curvos; sin ella se unen las posiciones. */
  orilla?: Posicion[];
  /** Un terreno en varias partes o con huecos: todos sus contornos; reemplaza a la orilla. */
  anillos?: Posicion[][];
}>();

const linea = computed(() => props.orilla ?? props.posiciones);
const contornos = computed(() => props.anillos ?? [linea.value]);
const lienzo = computed(() => lienzoDe(contornos.value.flat(), 0.12));
const puntos = computed(() => (lienzo.value ? enLienzo(props.posiciones, lienzo.value) : []));
const radio = computed(() => Math.max(lienzo.value?.ancho ?? 0, lienzo.value?.alto ?? 0) / 40);
</script>

<template>
  <figure v-if="lienzo" class="space-y-1">
    <svg
      :viewBox="`${lienzo.minX} ${lienzo.minY} ${lienzo.ancho} ${lienzo.alto}`"
      class="h-64 w-full rounded-lg bg-tierra-100 text-campo-800 dark:bg-tierra-900 dark:text-campo-300"
      role="img"
      :aria-label="etiqueta"
    >
      <path
        :d="contornos.map((contorno) => trazo(contorno, lienzo!, cerrada)).join(' ')"
        fill-rule="evenodd"
        :fill="cerrada ? 'currentColor' : 'none'"
        fill-opacity="0.15"
        stroke="currentColor"
        stroke-width="2"
        stroke-dasharray="6 4"
        vector-effect="non-scaling-stroke"
      />
      <g v-for="(punto, i) in puntos" :key="i">
        <circle :cx="punto.x" :cy="punto.y" :r="radio" fill="currentColor" />
        <text
          :x="punto.x + radio * 1.4"
          :y="punto.y - radio * 0.6"
          :font-size="radio * 2.6"
          class="fill-tierra-900 dark:fill-white"
        >
          {{ i + 1 }}
        </text>
      </g>
    </svg>
    <figcaption class="flex items-center justify-between text-xs text-tierra-600 dark:text-tierra-300">
      <span>Norte arriba</span>
      <span>El cuadro mide unos {{ Math.round(lienzo.ancho) }} m de ancho</span>
    </figcaption>
  </figure>
</template>
