<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/** Lo que no puede esperar, visible sin elegir filtro. */
defineProps<{ texto: string }>();
const emit = defineEmits<{ ver: [] }>();
</script>

<template>
  <div
    class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200 dark:bg-red-950/40 dark:text-red-200 dark:ring-red-900"
    role="alert"
  >
    <p class="min-w-0 wrap-break-word">{{ texto }}</p>
    <BotonBase variante="secundario" pequeno @click="emit('ver')">Ver lo que falta informar</BotonBase>
  </div>
</template>
