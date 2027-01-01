<script setup lang="ts">
import { computed } from 'vue';
import { usarNombresDeRecetas } from '../../composables/reportes/usar-nombres-de-recetas';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';

/** Ver los lotes de una sola receta; vienen ya por nombre. Con una sola no hay nada que escoger. */
const props = defineProps<{ recetas: { id: string; nombre: string }[]; elegida: string }>();
const emit = defineEmits<{ elegir: [id: string] }>();
const nombreDe = usarNombresDeRecetas(() => props.recetas);
/** La elegida sigue a la vista aunque en estas fechas no tenga lotes: si no, el selector quedaría en blanco. */
const ausente = computed(() =>
  props.elegida && !props.recetas.some(({ id }) => id === props.elegida)
    ? [{ valor: props.elegida, texto: `${nombreDe(props.elegida)} (sin lotes en estas fechas)` }]
    : [],
);
const opciones = computed(() => [
  { valor: '', texto: 'Todas las recetas' },
  ...props.recetas.map(({ id, nombre }) => ({ valor: id, texto: nombre })),
  ...ausente.value,
]);
</script>

<template>
  <CampoSelector
    v-if="recetas.length > 1 || elegida"
    :model-value="elegida"
    etiqueta="Receta"
    :opciones="opciones"
    class="print:hidden sm:max-w-sm"
    @update:model-value="emit('elegir', String($event ?? ''))"
  />
</template>
