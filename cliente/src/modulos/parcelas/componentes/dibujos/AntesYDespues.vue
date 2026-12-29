<script setup lang="ts">
import type { PlanDeArea } from '../../composables/dibujos/uso-del-area';
import type { MostrarSuperficie } from '../../composables/parcelas/detalles-de-parcela';
import type { Medicion } from '../../servicios/mediciones.api';

/** Lo que vale hoy y lo que quedará, para que nada cambie sin verlo. */
defineProps<{ rige: Medicion | null; plan: PlanDeArea; mostrar: MostrarSuperficie }>();
</script>

<template>
  <table class="w-full text-sm">
    <caption class="sr-only">
      Superficie antes y después
    </caption>
    <thead>
      <tr class="text-left text-xs text-tierra-500">
        <th scope="col"></th>
        <th scope="col">Hoy</th>
        <th scope="col">Quedará</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th scope="row" class="py-1 text-left font-medium">Total</th>
        <td>{{ mostrar(rige?.superficieTotalM2 ?? null) }}</td>
        <td class="font-semibold">{{ mostrar(plan.totalM2) }}</td>
      </tr>
      <tr>
        <th scope="row" class="py-1 text-left font-medium">Útil</th>
        <td>{{ mostrar(rige?.superficieUtilM2 ?? null) }}</td>
        <td class="font-semibold">{{ mostrar(plan.utilM2) }}</td>
      </tr>
    </tbody>
  </table>
</template>
