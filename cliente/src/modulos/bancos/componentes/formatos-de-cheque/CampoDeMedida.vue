<script setup lang="ts">
import { computed } from 'vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';

/** Una medida (milímetros o puntos) con decimales: guarda siempre un número; si se borra, queda sin valor y el servidor avisa. */
defineProps<{ etiqueta: string; ayuda?: string; error?: string }>();
const medida = defineModel<number>({ required: true });

const texto = computed({
  get: () => (Number.isFinite(medida.value) ? medida.value : ''),
  set: (nuevo: string | number | null | undefined) =>
    (medida.value = nuevo === '' || nuevo === null || nuevo === undefined ? Number.NaN : Number(nuevo)),
});
</script>

<template>
  <CampoNumero v-model="texto" :etiqueta="etiqueta" paso="any" requerido :ayuda="ayuda" :error="error" />
</template>
