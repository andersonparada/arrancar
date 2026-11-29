<script setup lang="ts">
import { NATURALEZAS } from '../../composables/diferencial/etiquetas-del-diferencial';
import type { TotalesPorNaturaleza } from '../../servicios/diferencial.api';
import MontoConSigno from './MontoConSigno.vue';

/** El resultado del mes por naturaleza de la partida (cuentas bancarias, por pagar, saldos a favor, conversiones). */
defineProps<{ totales: TotalesPorNaturaleza[] }>();
</script>

<template>
  <section aria-labelledby="totales-por-naturaleza" class="space-y-1">
    <h2 id="totales-por-naturaleza" class="text-sm font-medium">Resultado por naturaleza</h2>
    <ul
      class="divide-y divide-tierra-200 rounded-xl ring-1 ring-tierra-200 dark:divide-tierra-700 dark:ring-tierra-700"
    >
      <li
        v-for="total in totales"
        :key="total.naturaleza"
        class="flex items-center justify-between gap-3 px-3 py-2 text-sm"
      >
        <span>{{ NATURALEZAS[total.naturaleza] }}</span>
        <span class="font-medium"><MontoConSigno :centavos="total.resultadoCentavos" /></span>
      </li>
    </ul>
  </section>
</template>
