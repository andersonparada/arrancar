<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { FALLO_DE_RETENCIONES } from '../../composables/cobros/usar-datos-del-cobro';

/** Las retenciones no se ven: se dice, y si fue un fallo se puede volver a intentar. */
defineProps<{ mensaje: string }>();
defineEmits<{ reintentar: [] }>();
</script>

<template>
  <div role="alert" class="space-y-2 rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/20">
    <p>{{ mensaje }}</p>
    <BotonBase v-if="mensaje === FALLO_DE_RETENCIONES" variante="secundario" pequeno @click="$emit('reintentar')">
      Reintentar
    </BotonBase>
  </div>
</template>
