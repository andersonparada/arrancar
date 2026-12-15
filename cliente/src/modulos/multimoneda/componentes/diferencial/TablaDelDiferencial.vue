<script setup lang="ts">
import { formatearMonto, formatearTipoDeCambio } from '@/modulos/core/utilidades/formato';
import { NATURALEZAS, deCentavos, tratosDeLaFila } from '../../composables/diferencial/etiquetas-del-diferencial';
import type { FilaDelDiferencial } from '../../servicios/diferencial.api';
import MontoConSigno from './MontoConSigno.vue';

/** La tabla del reporte para pantallas anchas y para el papel; la sugerencia fiscal va bajo cada partida. */
defineProps<{ filas: FilaDelDiferencial[]; conReversion: boolean }>();
</script>

<template>
  <div class="overflow-x-auto rounded-xl ring-1 ring-tierra-200 dark:ring-tierra-700">
    <table class="w-full text-sm">
      <caption class="sr-only">
        Diferencial cambiario por partida
      </caption>
      <thead class="bg-tierra-100 text-left text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200">
        <tr>
          <th scope="col" class="px-3 py-2 font-medium">Partida</th>
          <th scope="col" class="px-3 py-2 font-medium">Moneda</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Saldo al inicio</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Saldo al cierre</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Base (Q)</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Tipo de cierre</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Realizado</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">No realizado</th>
          <th v-if="conReversion" scope="col" class="px-3 py-2 text-right font-medium">Reversión</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Ganancia o pérdida</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <tr v-for="fila in filas" :key="`${fila.recurso}-${fila.registroId}-${fila.naturaleza}`" class="align-top">
          <td class="max-w-xs px-3 py-2">
            <RouterLink
              v-if="fila.ruta"
              :to="fila.ruta"
              class="font-medium text-campo-700 underline dark:text-campo-300 print:no-underline"
            >
              {{ fila.descripcion }}
            </RouterLink>
            <span v-else class="font-medium">{{ fila.descripcion }}</span>
            <span class="block text-xs text-tierra-600 dark:text-tierra-300">{{ NATURALEZAS[fila.naturaleza] }}</span>
            <span
              v-for="trato in tratosDeLaFila(fila)"
              :key="trato"
              class="block text-xs text-tierra-600 dark:text-tierra-300"
            >
              {{ trato }}
            </span>
          </td>
          <td class="px-3 py-2">{{ fila.moneda }}</td>
          <td class="px-3 py-2 text-right tabular-nums">
            {{ formatearMonto(deCentavos(fila.saldoAlInicioCentavos), fila.moneda) }}
          </td>
          <td class="px-3 py-2 text-right tabular-nums">
            {{ formatearMonto(deCentavos(fila.saldoAlFinalCentavos), fila.moneda) }}
          </td>
          <td class="px-3 py-2 text-right tabular-nums">
            {{ formatearMonto(deCentavos(fila.baseEnQuetzalesCentavos)) }}
          </td>
          <td class="px-3 py-2 text-right tabular-nums">
            {{ fila.tipoDeCierre ? formatearTipoDeCambio(fila.tipoDeCierre) : '—' }}
          </td>
          <td class="px-3 py-2 text-right"><MontoConSigno :centavos="fila.realizadoCentavos" /></td>
          <td class="px-3 py-2 text-right"><MontoConSigno :centavos="fila.noRealizadoCentavos" /></td>
          <td v-if="conReversion" class="px-3 py-2 text-right"><MontoConSigno :centavos="fila.reversionCentavos" /></td>
          <td class="px-3 py-2 text-right font-semibold"><MontoConSigno :centavos="fila.resultadoCentavos" /></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
