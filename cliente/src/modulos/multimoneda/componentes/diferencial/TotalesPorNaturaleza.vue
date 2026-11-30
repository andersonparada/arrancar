<script setup lang="ts">
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { NATURALEZAS, cifrasDelReporte } from '../../composables/diferencial/etiquetas-del-diferencial';
import type { TotalesPorNaturaleza } from '../../servicios/diferencial.api';

/**
 * Realizado, no realizado (con la reversión si el método la usa), ganancias, pérdidas y resultado de cada naturaleza.
 * La pérdida no realizada de las cuentas por pagar es la cifra que se deduce del mes.
 */
defineProps<{ totales: TotalesPorNaturaleza[]; conReversion: boolean }>();
</script>

<template>
  <section aria-labelledby="totales-por-naturaleza" class="space-y-2">
    <h2 id="totales-por-naturaleza" class="text-sm font-medium">Totales por naturaleza</h2>
    <div class="grid grid-cols-1 gap-3 md:grid-cols-2 print:grid-cols-2">
      <article
        v-for="total in totales"
        :key="total.naturaleza"
        class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <h3 class="text-sm font-medium">{{ NATURALEZAS[total.naturaleza] }}</h3>
        <dl class="mt-1 space-y-0.5 text-sm">
          <div
            v-for="cifra in cifrasDelReporte(total, conReversion, formatearMonto)"
            :key="cifra.etiqueta"
            class="flex justify-between gap-3"
            :class="{ 'border-t border-tierra-200 pt-1 font-semibold dark:border-tierra-700': cifra.destacado }"
          >
            <dt class="text-tierra-600 dark:text-tierra-300">{{ cifra.etiqueta }}</dt>
            <dd class="tabular-nums">{{ cifra.valor }}</dd>
          </div>
        </dl>
      </article>
    </div>
  </section>
</template>
