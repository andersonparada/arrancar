<script setup lang="ts">
import { computed } from 'vue';
import { Maximize, Minus, Navigation, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { Posicion } from '../../servicios/dibujos.api';
import type { FiguraDibujada } from '../../composables/dibujos/plano-de-finca';
import { enLienzo, largoDeEscala, type Lienzo } from '../../composables/dibujos/trazos';
import { usarVistaDelPlano } from '../../composables/dibujos/usar-vista-del-plano';

/** El plano de la finca con el norte arriba. La lista de abajo es su equivalente para teclado y lector de pantalla. */
const props = defineProps<{ figuras: FiguraDibujada[]; lienzo: Lienzo; aqui: Posicion | null }>();
const emit = defineEmits<{ abrir: [parcelaId: string]; ubicarme: [] }>();

const { vista, verTodo, zoom, alBajar, alMover, alSoltar, fueToque } = usarVistaDelPlano(() => props.lienzo);

const letra = computed(() => vista.value.ancho / 32);
const margen = computed(() => vista.value.ancho / 30);
const escala = computed(() => largoDeEscala(vista.value.ancho));
const pie = computed(() => ({
  x: vista.value.minX + margen.value,
  y: vista.value.minY + vista.value.alto - margen.value,
}));
const marca = computed(() => (props.aqui ? enLienzo([props.aqui], props.lienzo)[0] : null));
const tocar = (parcelaId: string) => fueToque() && emit('abrir', parcelaId);
</script>

<template>
  <div class="space-y-2">
    <div class="flex flex-wrap gap-2">
      <BotonBase variante="secundario" pequeno :icono="Plus" @click="zoom(0.7)">Acercar</BotonBase>
      <BotonBase variante="secundario" pequeno :icono="Minus" @click="zoom(1.4)">Alejar</BotonBase>
      <BotonBase variante="secundario" pequeno :icono="Maximize" @click="verTodo">Ver todo</BotonBase>
      <BotonBase variante="secundario" pequeno :icono="Navigation" @click="emit('ubicarme')">
        Usted está aquí
      </BotonBase>
    </div>
    <svg
      :viewBox="`${vista.minX} ${vista.minY} ${vista.ancho} ${vista.alto}`"
      class="h-[60vh] w-full touch-none rounded-lg bg-tierra-100 text-campo-800 select-none dark:bg-tierra-900 dark:text-campo-300"
      role="img"
      aria-label="Plano de la finca con el norte arriba. Las parcelas están también en la lista de abajo."
      @pointerdown="alBajar"
      @pointermove="alMover"
      @pointerup="alSoltar"
      @pointercancel="alSoltar"
      @pointerleave="alSoltar"
    >
      <g
        v-for="figura in figuras"
        :key="figura.parcela.parcelaId"
        class="cursor-pointer"
        @click="tocar(figura.parcela.parcelaId)"
      >
        <path
          :d="figura.trazo"
          fill="currentColor"
          :fill-opacity="figura.esMadre ? 0 : 0.18"
          fill-rule="evenodd"
          stroke="currentColor"
          :stroke-width="figura.esMadre ? 3 : 1.5"
          :stroke-dasharray="figura.parcela.caminada ? '6 4' : undefined"
          vector-effect="non-scaling-stroke"
        />
        <text
          :x="figura.centro.x"
          :y="figura.centro.y"
          :font-size="letra"
          text-anchor="middle"
          class="fill-tierra-900 font-semibold dark:fill-white"
        >
          {{ figura.parcela.codigo }}
        </text>
      </g>
      <circle v-if="marca" :cx="marca.x" :cy="marca.y" :r="letra / 2" class="fill-red-600 stroke-white" />
      <g class="fill-tierra-900 stroke-current text-tierra-900 dark:fill-white dark:text-white">
        <line
          :x1="pie.x"
          :y1="pie.y"
          :x2="pie.x + escala"
          :y2="pie.y"
          stroke-width="3"
          vector-effect="non-scaling-stroke"
        />
        <text :x="pie.x" :y="pie.y - letra / 2" :font-size="letra" stroke="none">{{ escala }} m</text>
        <text
          :x="vista.minX + vista.ancho - margen"
          :y="vista.minY + margen + letra"
          :font-size="letra"
          text-anchor="middle"
          stroke="none"
        >
          N ↑
        </text>
      </g>
    </svg>
    <p class="text-xs text-tierra-600 dark:text-tierra-300">
      Línea punteada: caminada con celular (aproximada). Línea continua: de un plano. Contorno sin relleno: parcela con
      subparcelas.
    </p>
  </div>
</template>
