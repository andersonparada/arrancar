<script setup lang="ts">
import BotonBase from '../BotonBase.vue';

/** No llegaron las ventas del día: se dice y se vuelve a pedir sin cambiar la fecha. */
defineProps<{ mensaje: string }>();
defineEmits<{ reintentar: [] }>();
</script>

<template>
  <div class="space-y-2">
    <p role="alert" class="text-red-700 dark:text-red-300">{{ mensaje }}</p>
    <BotonBase variante="secundario" pequeno @click="$emit('reintentar')">Intentar de nuevo</BotonBase>
  </div>
</template>
