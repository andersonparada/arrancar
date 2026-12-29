<script setup lang="ts">
import TablaDesplazable from '@/modulos/core/componentes/TablaDesplazable.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { InteresDeCargo, InteresesCorridos } from '../../servicios/tipos-de-intereses';

defineProps<{ corridos: InteresesCorridos }>();
defineSlots<{ cliente(props: { cargo: InteresDeCargo }): unknown }>();
</script>

<template>
  <p v-if="corridos.cargos.length === 0" class="text-sm text-tierra-600 dark:text-tierra-300">
    No hay intereses pendientes de documentar al {{ formatearFecha(corridos.hasta) }}.
  </p>
  <TablaDesplazable v-else etiqueta="Intereses corridos sin documentar">
    <table class="w-full text-sm">
      <thead>
        <tr class="text-left">
          <th class="p-2">Cliente</th>
          <th class="p-2">Documento</th>
          <th class="p-2 text-right">Capital pendiente</th>
          <th class="p-2 text-right">Días</th>
          <th class="p-2 text-right">Tasa anual</th>
          <th class="p-2 text-right">Interés estimado</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="cargo in corridos.cargos" :key="cargo.cargoId" class="border-t border-tierra-200">
          <td class="p-2"><slot name="cliente" :cargo="cargo" /></td>
          <td class="p-2">{{ cargo.documento }}</td>
          <td class="p-2 text-right">{{ formatearMonto(cargo.capitalPendiente) }}</td>
          <td class="p-2 text-right">{{ cargo.dias }}</td>
          <td class="p-2 text-right">{{ cargo.tasaAnual }} %</td>
          <td class="p-2 text-right font-semibold">{{ formatearMonto(cargo.pendiente) }}</td>
        </tr>
        <tr class="border-t border-tierra-300 font-semibold">
          <td class="p-2" colspan="5">Total</td>
          <td class="p-2 text-right">{{ formatearMonto(corridos.pendiente) }}</td>
        </tr>
      </tbody>
    </table>
  </TablaDesplazable>
</template>
