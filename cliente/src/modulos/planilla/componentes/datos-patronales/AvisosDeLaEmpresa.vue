<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import type { AvisoDeEmpresa } from '../../servicios/datos-patronales.api';

/** Lo que el usuario debe saber de su empresa: no le impide trabajar, pero tiene consecuencias. */
defineProps<{ avisos: AvisoDeEmpresa[] }>();
</script>

<template>
  <ul v-if="avisos.length" class="space-y-2" aria-label="Avisos de la empresa">
    <li
      v-for="aviso in avisos"
      :key="aviso.codigo"
      class="flex gap-3 rounded-xl bg-trigo-300/30 p-4 text-sm text-tierra-900 dark:bg-trigo-500/20 dark:text-tierra-100"
      role="status"
    >
      <TriangleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <span>{{ aviso.mensaje }}</span>
    </li>
  </ul>
</template>
