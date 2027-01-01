<script setup lang="ts">
import { formatearFecha, formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DineroPorMes } from '../../servicios/dinero.api';

/** Las siembras se informan y no se suman: su dinero se anota en el presupuesto. */
defineProps<{ siembras: NonNullable<DineroPorMes['siembras']> }>();
</script>

<template>
  <details
    class="rounded-2xl bg-white p-4 text-sm ring-1 ring-tierra-200/70 print:hidden dark:bg-tierra-800/60 dark:ring-tierra-700"
  >
    <summary class="cursor-pointer text-base font-semibold">Sus siembras (aparte, no se suman)</summary>
    <p class="mt-1">
      Para que cuenten arriba, anote en el presupuesto sus jornales, compras, renta y venta, en el mes en que se pagan o
      se cobran.
    </p>
    <p v-if="siembras.soloLasQueVe">Solo salen las siembras que usted puede ver.</p>
    <div v-for="siembra in siembras.siembras" :key="siembra.nombre" class="mt-3">
      <h3 class="font-medium wrap-break-word">{{ siembra.nombre }}</h3>
      <p class="tabular-nums">
        Lleva gastado {{ formatearMonto(siembra.gastado) }}
        <template v-if="siembra.presupuestado !== null"> de {{ formatearMonto(siembra.presupuestado) }}</template>
      </p>
      <p v-if="siembra.fechaDeCosecha">Cosecha: {{ formatearFecha(siembra.fechaDeCosecha) }}</p>
      <ul>
        <li v-for="m in siembra.porMes" :key="m.mes" class="tabular-nums">
          Falta usar en {{ formatearMes(m.mes) }}: {{ formatearMonto(m.monto) }}
        </li>
      </ul>
    </div>
  </details>
</template>
