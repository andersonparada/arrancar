<script setup lang="ts">
import { computed } from 'vue';
import {
  altoDeImpresion,
  type EtiquetaParaImprimir,
  type FormatoDeEtiquetas,
} from '../../composables/etiquetas/armado-de-etiquetas';
import CodigoQr from './CodigoQr.vue';

/** Las etiquetas acomodadas como saldrán en el papel. Siempre en blanco y negro, también en modo oscuro. */
const props = defineProps<{ etiquetas: EtiquetaParaImprimir[]; formato: FormatoDeEtiquetas }>();

const cuadricula = computed(() => {
  const { columnas, ancho, alto, huecoX, huecoY } = props.formato.cuadricula;
  return {
    gridTemplateColumns: `repeat(${columnas}, ${ancho})`,
    '--alto-fila': alto,
    '--alto-impresion': altoDeImpresion(props.formato),
    columnGap: huecoX,
    rowGap: huecoY,
  };
});
const rollo = computed(() => props.formato.clave === 'rollo');
</script>

<template>
  <div
    class="grid w-max auto-rows-(--alto-fila) print:auto-rows-(--alto-impresion) bg-white text-black"
    :style="cuadricula"
    data-hoja-de-etiquetas
  >
    <article
      v-for="etiqueta in etiquetas"
      :key="etiqueta.id"
      class="box-border flex items-center gap-2 overflow-hidden border border-dashed border-tierra-300 p-1.5 print:border-transparent"
      :class="{ 'break-after-page': rollo }"
    >
      <div class="aspect-square h-full shrink-0">
        <CodigoQr :texto="etiqueta.url" :descripcion="`Código QR de ${etiqueta.codigo}`" />
      </div>
      <div class="min-w-0 leading-tight">
        <p class="text-[13px] font-bold">{{ etiqueta.codigo }}</p>
        <p class="line-clamp-3 text-[10px]">{{ etiqueta.descripcion }}</p>
        <p v-if="etiqueta.localidad" class="truncate text-[9px] text-tierra-700">{{ etiqueta.localidad }}</p>
      </div>
    </article>
  </div>
</template>
