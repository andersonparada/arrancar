<script setup lang="ts">
import { computed } from 'vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import { detallesDeCorreccion } from '../../composables/correcciones/detalles-de-correccion';
import type { Correccion } from '../../servicios/correcciones.api';

const props = defineProps<{ correccion: Correccion; usuarioId: string | undefined }>();
const detalles = computed(() => detallesDeCorreccion(props.correccion, props.usuarioId));
</script>

<template>
  <DatosDelRegistro :detalles="detalles" />
</template>
