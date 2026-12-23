<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';

/** De qué parcela salió: se elige si el ciclo tiene varias; si tiene una, solo se muestra. */
defineProps<{
  campo: { opciones: OpcionDeRegistro[] | null; unica: string; obligatoria: boolean; ayuda?: string };
  error?: string;
}>();
const parcelaId = defineModel<string | null>({ required: true });
</script>

<template>
  <CampoSelector
    v-if="campo.opciones"
    v-model="parcelaId"
    etiqueta="Parcela de la que salió"
    :opciones="campo.opciones"
    :requerido="campo.obligatoria"
    :ayuda="campo.ayuda"
    :error="error"
  />
  <p v-else-if="campo.unica" class="text-sm text-tierra-600 dark:text-tierra-300" role="note">
    Parcela: <span class="font-medium text-tierra-800 dark:text-tierra-100">{{ campo.unica }}</span>
  </p>
</template>
