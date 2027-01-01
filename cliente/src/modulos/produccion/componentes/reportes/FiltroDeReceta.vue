<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';

/** Ver los lotes de una sola receta; vienen ya por nombre. Con una sola no hay nada que escoger. */
const props = defineProps<{ recetas: { id: string; nombre: string }[]; elegida: string }>();
const emit = defineEmits<{ elegir: [id: string] }>();
const opciones = computed(() => [
  { valor: '', texto: 'Todas las recetas' },
  ...props.recetas.map(({ id, nombre }) => ({ valor: id, texto: nombre })),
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
