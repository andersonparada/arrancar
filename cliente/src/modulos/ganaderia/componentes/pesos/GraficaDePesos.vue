<script setup lang="ts">
import { computed } from 'vue';
import { formatearCantidad, formatearFecha } from '@/modulos/core/utilidades/formato';
import { pesoParaMostrar, type UnidadDePeso } from '../../composables/animales/conversion-de-peso';
import { calcularGrafica, type MedidasDeLaGrafica, type PuntoDeSerie } from '../../composables/pesos/grafica-de-pesos';

/**
 * El peso a lo largo del tiempo, dibujado con SVG propio. Los datos llegan en kilos y se rotulan en la unidad de la
 * empresa. Con `metaKg` se traza la línea de la meta de peso.
 */
const props = defineProps<{ serie: PuntoDeSerie[]; unidad: UnidadDePeso; metaKg?: number | null }>();

const MEDIDAS: MedidasDeLaGrafica = {
  ancho: 600,
  alto: 240,
  margen: { arriba: 16, derecha: 16, abajo: 32, izquierda: 56 },
};
const grafica = computed(() => calcularGrafica(props.serie, props.metaKg ?? null, MEDIDAS));
const rotulo = (kilos: number): string => formatearCantidad(pesoParaMostrar(kilos, props.unidad), props.unidad, 0);
const rejilla = computed(() => {
  const { minimoKg, maximoKg } = grafica.value;
  return [0, 0.5, 1].map((parte) => {
    const kilos = minimoKg + (maximoKg - minimoKg) * parte;
    const y = MEDIDAS.margen.arriba + (MEDIDAS.alto - MEDIDAS.margen.arriba - MEDIDAS.margen.abajo) * (1 - parte);
    return { y, texto: rotulo(kilos) };
  });
});
const primero = computed(() => props.serie[0]);
const ultimo = computed(() => props.serie[props.serie.length - 1]);
const descripcion = computed(() =>
  primero.value && ultimo.value
    ? `Peso de ${rotulo(primero.value.pesoKg)} el ${formatearFecha(primero.value.fecha)} a ${rotulo(ultimo.value.pesoKg)} el ${formatearFecha(ultimo.value.fecha)}`
    : 'Sin pesos',
);
</script>

<template>
  <figure class="text-tierra-600 dark:text-tierra-300">
    <svg :viewBox="`0 0 ${MEDIDAS.ancho} ${MEDIDAS.alto}`" class="h-auto w-full" role="img" :aria-label="descripcion">
      <g v-for="linea in rejilla" :key="linea.y">
        <line
          :x1="MEDIDAS.margen.izquierda"
          :x2="MEDIDAS.ancho - MEDIDAS.margen.derecha"
          :y1="linea.y"
          :y2="linea.y"
          class="stroke-tierra-200 dark:stroke-tierra-700"
        />
        <text :x="MEDIDAS.margen.izquierda - 8" :y="linea.y + 4" text-anchor="end" class="fill-current text-[12px]">
          {{ linea.texto }}
        </text>
      </g>
      <g v-if="grafica.yDeLaMeta !== null">
        <line
          :x1="MEDIDAS.margen.izquierda"
          :x2="MEDIDAS.ancho - MEDIDAS.margen.derecha"
          :y1="grafica.yDeLaMeta"
          :y2="grafica.yDeLaMeta"
          stroke-dasharray="6 4"
          class="stroke-trigo-500"
          stroke-width="2"
        />
        <text
          :x="MEDIDAS.ancho - MEDIDAS.margen.derecha"
          :y="grafica.yDeLaMeta - 5"
          text-anchor="end"
          class="fill-current text-[12px] font-medium"
        >
          Meta
        </text>
      </g>
      <polyline
        v-if="grafica.puntos.length > 1"
        :points="grafica.linea"
        fill="none"
        stroke-width="3"
        stroke-linejoin="round"
        class="stroke-campo-600 dark:stroke-campo-400"
      />
      <circle
        v-for="punto in grafica.puntos"
        :key="punto.fecha"
        :cx="punto.x"
        :cy="punto.y"
        r="5"
        class="fill-campo-700 stroke-white dark:fill-campo-400 dark:stroke-tierra-900"
        stroke-width="2"
      >
        <title>{{ formatearFecha(punto.fecha) }}: {{ rotulo(punto.pesoKg) }}</title>
      </circle>
      <text v-if="primero" :x="MEDIDAS.margen.izquierda" :y="MEDIDAS.alto - 8" class="fill-current text-[12px]">
        {{ formatearFecha(primero.fecha) }}
      </text>
      <text
        v-if="ultimo && ultimo !== primero"
        :x="MEDIDAS.ancho - MEDIDAS.margen.derecha"
        :y="MEDIDAS.alto - 8"
        text-anchor="end"
        class="fill-current text-[12px]"
      >
        {{ formatearFecha(ultimo.fecha) }}
      </text>
    </svg>
  </figure>
</template>
