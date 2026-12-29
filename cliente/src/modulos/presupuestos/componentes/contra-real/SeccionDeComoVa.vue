<script setup lang="ts">
import type { SeccionDeComoVa } from '../../composables/contra-real/como-va';
import TarjetaDeAvance from './TarjetaDeAvance.vue';

/** Una sección (gastos, compras…): su total arriba y cada rubro debajo. */
defineProps<{ seccion: SeccionDeComoVa }>();
</script>

<template>
  <section class="space-y-2" :aria-label="seccion.titulo">
    <h2 class="text-lg font-semibold">{{ seccion.titulo }}</h2>
    <TarjetaDeAvance v-if="seccion.resumen" :avance="seccion.resumen" destacada />
    <ul class="grid gap-2 md:grid-cols-2 print:grid-cols-2">
      <li v-for="rubro in seccion.rubros" :key="rubro.clave" class="min-w-0">
        <TarjetaDeAvance :avance="rubro" />
      </li>
    </ul>
  </section>
</template>
