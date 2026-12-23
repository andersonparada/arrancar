<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { PrecioCorto } from '../../composables/labores/precios-cortos';

/** Los precios por día o por hora que quedan bajo el salario mínimo, con el botón para corregirlos. */
defineProps<{ cortos: PrecioCorto[] }>();
const emit = defineEmits<{ poner: [PrecioCorto] }>();
</script>

<template>
  <section
    class="mb-4 rounded-2xl bg-trigo-300/30 p-4 ring-1 ring-trigo-500/50 dark:bg-trigo-500/10"
    aria-labelledby="precios-cortos"
  >
    <h2 id="precios-cortos" class="flex items-center gap-2 font-semibold">
      <TriangleAlert class="size-5 shrink-0" aria-hidden="true" />
      Precios que ya no alcanzan ({{ cortos.length }})
    </h2>
    <ul class="mt-2 divide-y divide-trigo-500/30">
      <li v-for="corto in cortos" :key="corto.clave" class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
        <div class="min-w-0 flex-1">
          <RouterLink
            :to="{ name: 'planilla.labores.ficha', params: { laborId: corto.fila.laborId } }"
            class="font-medium underline-offset-2 hover:underline"
          >
            {{ corto.titulo }}
          </RouterLink>
          <p class="text-sm text-tierra-700 dark:text-tierra-200">{{ corto.explicacion }}</p>
        </div>
        <span v-permiso="'planilla.precios-de-labor.crear'" class="flex flex-col">
          <BotonBase @click="emit('poner', corto)">Poner precio</BotonBase>
        </span>
      </li>
    </ul>
  </section>
</template>
