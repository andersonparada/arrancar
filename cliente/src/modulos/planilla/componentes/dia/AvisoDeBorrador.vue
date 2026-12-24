<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearFechaHora } from '@/modulos/core/utilidades/formato';

/** Lo que quedó sin terminar: se pregunta antes de escribir encima. */
defineProps<{ guardadoEn: string }>();
defineEmits<{ seguir: []; empezar: [] }>();
</script>

<template>
  <div class="space-y-3 rounded-2xl bg-trigo-300/30 p-4 dark:bg-trigo-500/10" role="alert">
    <p class="font-medium">Tiene un borrador del {{ formatearFechaHora(guardadoEn) }}.</p>
    <p class="text-sm">Todavía no está guardado como día anotado.</p>
    <div class="flex flex-wrap gap-2">
      <BotonBase @click="$emit('seguir')">Seguir con el borrador</BotonBase>
      <BotonBase variante="secundario" @click="$emit('empezar')">Empezar de nuevo</BotonBase>
    </div>
  </div>
</template>
