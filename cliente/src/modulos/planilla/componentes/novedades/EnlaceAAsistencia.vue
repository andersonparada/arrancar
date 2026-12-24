<script setup lang="ts">
import { ClipboardCheck } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { VENTANAS_PLANILLA } from '../../textos';

/** «Asistencia del día» ya no está en el menú: es de la oficina y se abre desde Novedades. */
</script>

<template>
  <RouterLink
    v-permiso="'planilla.novedades.crear'"
    :to="{ name: 'planilla.asistencia' }"
    class="inline-flex items-center gap-1 text-sm underline"
  >
    <ClipboardCheck class="size-4" aria-hidden="true" />
    {{ VENTANAS_PLANILLA.asistenciaDeCuadrilla.titulo }}
  </RouterLink>
</template>
