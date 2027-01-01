<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { AlertaDeLote } from '../../composables/reportes/resumen-de-rendimiento';

/** Los lotes que pide mirar el resumen, cada uno con sus cifras y el enlace a su ficha. */
defineProps<{ lotes: AlertaDeLote[] }>();
const sesion = usarSesion();
const conFicha = computed(() => sesion.puede('produccion.ordenes.ver'));
</script>

<template>
  <ul class="space-y-2">
    <li v-for="lote in lotes" :key="lote.ordenId" class="text-sm break-words">
      <component
        :is="conFicha ? RouterLink : 'span'"
        v-bind="conFicha ? { to: { name: 'produccion.lotes.ficha', params: { ordenId: lote.ordenId } } } : {}"
        class="font-semibold focus-visible:outline-2 focus-visible:outline-campo-500"
        :class="conFicha ? 'underline underline-offset-2' : ''"
        >{{ lote.titulo }}</component
      >
      · {{ lote.receta }}
      <span class="block">{{ lote.texto }}</span>
    </li>
  </ul>
</template>
