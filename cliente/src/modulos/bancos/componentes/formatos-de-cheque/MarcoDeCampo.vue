<script setup lang="ts">
import { computed } from 'vue';
import type { Capa } from '../../composables/formatos-de-cheque/capas-del-formato';
import type { CajaDelLugar } from '../../composables/formatos-de-cheque/geometria-del-editor';
import type { ModoDeArrastre } from '../../composables/formatos-de-cheque/arrastre-de-campo';
import {
  CLASES_DE_CAPA,
  CLASES_DE_FUERA_DEL_PAPEL,
  NOMBRE_DE_CAPA,
} from '../../composables/formatos-de-cheque/textos-del-editor';

/**
 * Un lugar del papel en el editor: un botón con el nombre del campo, del tamaño que ocupa a escala. Se elige con un
 * toque, con el foco o con `Tab`; con ratón o lápiz se arrastra, y el tirador de la derecha cambia su ancho. Las medidas
 * están en milímetros del papel: la vista las escala.
 */
const props = defineProps<{
  etiqueta: string;
  clave: string;
  caja: CajaDelLugar;
  capa: Capa;
  elegido: boolean;
  soloLectura: boolean;
  /** Se sale del papel por algún lado: se marca en rojo y en el texto. */
  fuera: boolean;
}>();
const emit = defineEmits<{ elegir: []; arrastrar: [evento: PointerEvent, modo: ModoDeArrastre] }>();

const descripcion = computed(() => {
  const avisos = [NOMBRE_DE_CAPA[props.capa]];
  if (!props.caja.visible) avisos.push('no se imprime');
  if (props.fuera) avisos.push('se sale del papel');
  return `${props.etiqueta}, ${avisos.join(', ')}`;
});
</script>

<template>
  <button
    type="button"
    class="absolute flex items-center overflow-hidden rounded-[0.5mm] px-[0.6mm] text-left text-[2.4mm] leading-none whitespace-nowrap focus-visible:z-20 focus-visible:outline-[0.6mm] focus-visible:outline-offset-[0.4mm] focus-visible:outline-campo-600"
    :class="[
      fuera ? CLASES_DE_FUERA_DEL_PAPEL : CLASES_DE_CAPA[capa],
      caja.visible ? '' : 'border-dashed opacity-60',
      elegido ? 'z-10 ring-[0.6mm] ring-campo-500' : '',
      soloLectura ? 'cursor-pointer' : 'cursor-move',
    ]"
    :style="{
      left: `${caja.xMm}mm`,
      top: `${caja.yMm}mm`,
      width: `${caja.anchoMm}mm`,
      height: `${caja.altoMm}mm`,
    }"
    :data-clave="clave"
    :aria-label="descripcion"
    :aria-pressed="elegido"
    @focus="emit('elegir')"
    @click="emit('elegir')"
    @pointerdown="!soloLectura && emit('arrastrar', $event, 'mover')"
  >
    <span class="truncate">{{ etiqueta }}</span>
    <span
      v-if="elegido && !soloLectura"
      class="absolute inset-y-0 -right-[1.2mm] w-[2.4mm] cursor-ew-resize rounded-[0.5mm] bg-campo-600"
      aria-hidden="true"
      data-tirador
      @pointerdown.stop="emit('arrastrar', $event, 'ancho')"
    />
  </button>
</template>
