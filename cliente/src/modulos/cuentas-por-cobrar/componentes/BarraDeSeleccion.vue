<script setup lang="ts">
import type { Component } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/** La barra fija de abajo de una lista con selección: cuántos documentos hay marcados y el botón de la acción. */
defineProps<{ cantidad: number; accion: string; icono?: Component; invitacion: string }>();
const emit = defineEmits<{ accion: []; limpiar: [] }>();
</script>

<template>
  <div
    class="sticky bottom-0 z-10 -mx-4 mt-4 border-t border-tierra-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-5 dark:border-tierra-700 dark:bg-tierra-900/95"
  >
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm" aria-live="polite">
        <template v-if="cantidad">
          <strong>{{ cantidad }}</strong> {{ cantidad === 1 ? 'marcada' : 'marcadas' }}
        </template>
        <template v-else>{{ invitacion }}</template>
      </p>
      <div class="flex flex-wrap gap-2">
        <BotonBase v-if="cantidad" variante="fantasma" @click="emit('limpiar')">Quitar marcas</BotonBase>
        <BotonBase :icono="icono" :deshabilitado="cantidad === 0" @click="emit('accion')">{{ accion }}</BotonBase>
      </div>
    </div>
  </div>
</template>
