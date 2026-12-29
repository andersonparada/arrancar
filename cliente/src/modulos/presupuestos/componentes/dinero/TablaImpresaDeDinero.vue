<script setup lang="ts">
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { TarjetaDeMes } from '../../composables/dinero/meses-de-dinero';
import { NOMBRES_DE_IMPUESTO } from '../../composables/dinero/textos-de-dinero';

/** Solo en papel: los meses en una tabla y, debajo, de dónde sale cada cifra. */
defineProps<{ tarjetas: TarjetaDeMes[] }>();
</script>

<template>
  <div class="hidden space-y-4 text-sm print:block">
    <table class="w-full text-right tabular-nums">
      <thead>
        <tr class="border-b">
          <th class="text-left">Mes</th>
          <th>Empieza</th>
          <th>Entra</th>
          <th>Sale</th>
          <th>Termina</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="t in tarjetas" :key="t.mes" class="border-b" :class="t.falta && 'font-bold'">
          <td class="text-left">{{ formatearMes(t.mes) }}{{ t.falta ? ' (falta)' : '' }}</td>
          <td>{{ formatearMonto(t.empieza) }}</td>
          <td>{{ formatearMonto(t.entra) }}</td>
          <td>{{ formatearMonto(t.sale) }}</td>
          <td>{{ formatearMonto(t.termina) }}</td>
        </tr>
      </tbody>
    </table>
    <section v-for="t in tarjetas" :key="t.mes" class="break-inside-avoid">
      <h2 class="font-semibold">{{ formatearMes(t.mes) }}</h2>
      <ul v-for="lado in t.lados" :key="lado.sentido">
        <li v-for="p in lado.previsto" :key="p.clave">
          {{ lado.titulo }}: {{ p.rubro }} {{ formatearMonto(p.monto) }}
        </li>
        <li v-for="(linea, i) in lado.lineas" :key="i">
          {{ lado.titulo }}: {{ linea.origen }}{{ linea.concepto ? `, ${linea.concepto}` : '' }}
          {{ formatearMonto(linea.monto) }}
        </li>
      </ul>
      <ul>
        <li v-for="impuesto in t.impuestos" :key="impuesto.clase">
          Sale: {{ NOMBRES_DE_IMPUESTO[impuesto.clase] }} {{ formatearMonto(impuesto.monto) }}
        </li>
      </ul>
    </section>
  </div>
</template>
