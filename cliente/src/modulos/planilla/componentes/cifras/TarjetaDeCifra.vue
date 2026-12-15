<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { TarjetaDeCifra } from '../../composables/cifras/tarjetas-de-cifras';

/** Una cifra de la ley: qué es, su valor y desde cuándo rige. Solo lectura: una cifra cargada no se edita. */
defineProps<{ cifra: TarjetaDeCifra }>();
</script>

<template>
  <TarjetaBase>
    <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
      <h3 class="min-w-0 font-semibold break-words">
        {{ cifra.titulo }}
        <InsigniaBase v-if="cifra.insignia" class="ml-1">{{ cifra.insignia }}</InsigniaBase>
      </h3>
      <p class="text-lg font-semibold text-campo-800 dark:text-campo-300">{{ cifra.valor }}</p>
    </div>
    <dl class="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      <div v-for="detalle in cifra.detalles" :key="detalle.etiqueta" class="min-w-0">
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd class="break-words">{{ detalle.valor }}</dd>
      </div>
    </dl>
  </TarjetaBase>
</template>
