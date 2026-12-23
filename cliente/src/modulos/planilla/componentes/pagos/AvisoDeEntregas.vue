<script setup lang="ts">
import { PenLine } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { VENTANAS_PLANILLA } from '../../textos';

/** Al custodio: cuántas entregas del retiro faltan por marcar, con el atajo a la hoja de firmas. */
defineProps<{ pendientes: number }>();
</script>

<template>
  <p v-if="pendientes" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
    {{ pendientes === 1 ? 'Falta marcar 1 entrega.' : `Faltan por marcar ${pendientes} entregas.` }}
    <RouterLink
      :to="{ name: 'planilla.recibos-para-firmar' }"
      class="ml-1 inline-flex items-center gap-1 font-medium underline"
    >
      <PenLine class="size-4" aria-hidden="true" />{{ VENTANAS_PLANILLA.recibosParaFirmar.titulo }}
    </RouterLink>
  </p>
</template>
