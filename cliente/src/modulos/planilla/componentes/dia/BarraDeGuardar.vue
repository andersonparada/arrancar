<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { diaCorto } from '../../composables/dia/textos-del-dia';

/** Siempre a la vista: cuántos, qué día y qué falta. Sin ventana de confirmación. */
defineProps<{
  texto: string;
  fecha: string;
  impide: string | null;
  enviando: boolean;
  sinBorrador: boolean;
  /** Lo que el servidor no aceptó y no tiene casilla donde verse. */
  rechazos?: string[];
}>();
defineEmits<{ guardar: [] }>();
</script>

<template>
  <div
    class="sticky bottom-0 z-10 space-y-2 rounded-2xl bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
  >
    <p class="text-sm font-semibold" role="status">{{ texto }}</p>
    <p v-if="impide" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ impide }}</p>
    <ul v-if="rechazos?.length" class="max-h-32 overflow-y-auto text-sm text-red-700 dark:text-red-400" role="alert">
      <li v-for="rechazo in rechazos" :key="rechazo">No se guardó. {{ rechazo }}</li>
    </ul>
    <p v-if="sinBorrador" class="text-xs text-tierra-600 dark:text-tierra-300">Borrador sin guardar.</p>
    <BotonBase class="min-h-12 w-full" :cargando="enviando" :deshabilitado="!!impide" @click="$emit('guardar')">
      Guardar {{ diaCorto(fecha) }}
    </BotonBase>
  </div>
</template>
