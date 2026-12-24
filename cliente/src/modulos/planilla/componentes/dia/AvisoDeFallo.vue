<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/** No se pudo traer algo: se dice y se puede volver a intentar sin salir de la pantalla. */
defineProps<{ mensaje: string; accion?: string }>();
defineEmits<{ reintentar: [] }>();
</script>

<template>
  <div class="space-y-3 rounded-2xl bg-trigo-300/30 p-4 text-sm dark:bg-trigo-500/10" role="alert">
    <p>{{ mensaje }}</p>
    <BotonBase variante="secundario" @click="$emit('reintentar')">{{ accion ?? 'Reintentar' }}</BotonBase>
  </div>
</template>
