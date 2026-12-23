<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { EstadoDeLotes } from '../../composables/renta/usar-lotes-del-contrato';

/** Bajo el selector de ciclo: si los lotes aún vienen, si no llegaron, o si de verdad no hay siembra que ofrecer. */
defineProps<{ estado: EstadoDeLotes; sinCiclos: boolean; avisoDeLotes: string | null }>();
const emit = defineEmits<{ reintentar: [] }>();
</script>

<template>
  <p v-if="estado === 'cargando'" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
    Cargando los lotes del contrato…
  </p>
  <div v-else-if="estado === 'fallo'" class="space-y-2" role="alert">
    <p class="text-sm text-amber-800 dark:text-amber-300">
      No se pudieron traer los lotes del contrato: puede faltar la siembra que busca.
    </p>
    <BotonBase variante="secundario" @click="emit('reintentar')">Reintentar</BotonBase>
  </div>
  <template v-else>
    <p v-if="sinCiclos" class="text-sm text-amber-800 dark:text-amber-300" role="note">
      No hay ciclos abiertos sobre las parcelas de este contrato. Cree el ciclo primero, o cargue la renta a la bolsa
      común.
    </p>
    <p v-if="avisoDeLotes" class="text-sm text-amber-800 dark:text-amber-300" role="status">{{ avisoDeLotes }}</p>
  </template>
</template>
