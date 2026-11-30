<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearMonto, formatearTipoDeCambio } from '@/modulos/core/utilidades/formato';
import { NATURALEZAS, deCentavos, tratosDeLaFila } from '../../composables/diferencial/etiquetas-del-diferencial';
import type { FilaDelDiferencial } from '../../servicios/diferencial.api';
import MontoConSigno from './MontoConSigno.vue';

/** Una partida del reporte en celular y tableta: lo importante primero y el detalle en lista de datos. */
defineProps<{ fila: FilaDelDiferencial; conReversion: boolean }>();
</script>

<template>
  <article class="rounded-xl bg-white p-3 ring-1 ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <RouterLink v-if="fila.ruta" :to="fila.ruta" class="font-medium text-campo-700 underline dark:text-campo-300">
          {{ fila.descripcion }}
        </RouterLink>
        <p v-else class="font-medium">{{ fila.descripcion }}</p>
        <InsigniaBase class="mt-1">{{ NATURALEZAS[fila.naturaleza] }} · {{ fila.moneda }}</InsigniaBase>
      </div>
      <p class="shrink-0 text-right text-lg font-semibold"><MontoConSigno :centavos="fila.resultadoCentavos" /></p>
    </div>
    <dl class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
      <dt class="text-tierra-600 dark:text-tierra-300">Saldo al inicio</dt>
      <dd class="text-right tabular-nums">{{ formatearMonto(deCentavos(fila.saldoAlInicioCentavos), fila.moneda) }}</dd>
      <dt class="text-tierra-600 dark:text-tierra-300">Saldo al cierre</dt>
      <dd class="text-right tabular-nums">{{ formatearMonto(deCentavos(fila.saldoAlFinalCentavos), fila.moneda) }}</dd>
      <dt class="text-tierra-600 dark:text-tierra-300">Base</dt>
      <dd class="text-right tabular-nums">{{ formatearMonto(deCentavos(fila.baseEnQuetzalesCentavos)) }}</dd>
      <dt class="text-tierra-600 dark:text-tierra-300">Tipo de cierre</dt>
      <dd class="text-right tabular-nums">{{ fila.tipoDeCierre ? formatearTipoDeCambio(fila.tipoDeCierre) : '—' }}</dd>
      <dt class="text-tierra-600 dark:text-tierra-300">Realizado</dt>
      <dd class="text-right"><MontoConSigno :centavos="fila.realizadoCentavos" /></dd>
      <dt class="text-tierra-600 dark:text-tierra-300">No realizado</dt>
      <dd class="text-right"><MontoConSigno :centavos="fila.noRealizadoCentavos" /></dd>
      <template v-if="conReversion">
        <dt class="text-tierra-600 dark:text-tierra-300">Reversión</dt>
        <dd class="text-right"><MontoConSigno :centavos="fila.reversionCentavos" /></dd>
      </template>
    </dl>
    <ul v-if="tratosDeLaFila(fila).length" class="mt-2 space-y-0.5 text-xs text-tierra-600 dark:text-tierra-300">
      <li v-for="trato in tratosDeLaFila(fila)" :key="trato">{{ trato }}</li>
    </ul>
  </article>
</template>
