<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { SobranteDeInventario } from '../../servicios/inventarios.api';

/** Lo que apareció sin estar en la lista. Regularizarlo (darlo de alta) se hace aparte, con un alta de activo. */
defineProps<{ sobrantes: SobranteDeInventario[] }>();
</script>

<template>
  <section v-if="sobrantes.length" aria-labelledby="sobrantes" class="space-y-2">
    <h2 id="sobrantes" class="font-semibold">Sobrantes ({{ sobrantes.length }})</h2>
    <TarjetaBase>
      <ul class="divide-y divide-tierra-200 text-sm dark:divide-tierra-700">
        <li v-for="sobrante in sobrantes" :key="sobrante.id" class="py-2 break-words">
          {{ sobrante.descripcion }}
        </li>
      </ul>
    </TarjetaBase>
  </section>
</template>
