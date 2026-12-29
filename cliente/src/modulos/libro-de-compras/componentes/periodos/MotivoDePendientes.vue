<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';

/** Declarar con facturas electrónicas pendientes: se ve qué falta y se escribe por qué. */
defineProps<{ pendientes: string[]; error?: string }>();
const motivo = defineModel<string>({ required: true });
</script>

<template>
  <div class="space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
    <p class="font-semibold">Hay facturas pendientes en este mes. Si declara así, puede tener que rectificar.</p>
    <ul class="list-disc pl-5">
      <li v-for="pendiente in pendientes" :key="pendiente">{{ pendiente }}</li>
    </ul>
    <CampoTexto
      v-model="motivo"
      etiqueta="Por qué declara con esto pendiente"
      :error="error"
      :longitud-maxima="500"
      contar
      multilinea
      requerido
    />
  </div>
</template>
