<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import { CAMBIOS_HECHOS, nombreDeRenglon } from '../../composables/presupuestos/cambio';
import type { Cambio, Renglon } from '../../servicios/presupuestos.api';

const props = defineProps<{ cambios: Cambio[]; renglones: Renglon[] }>();
const nombres = computed(() => new Map(props.renglones.map((r) => [r.id, nombreDeRenglon(r)])));
</script>

<template>
  <TarjetaBase v-if="cambios.length">
    <h2 class="mb-2 font-semibold">Cambios desde que se aprobó</h2>
    <ul class="space-y-2 text-sm">
      <li v-for="cambio in cambios" :key="cambio.id" class="flex flex-wrap justify-between gap-x-4">
        <span class="min-w-0">
          {{ nombres.get(cambio.renglonId) }}
          <span class="block text-xs text-tierra-500">
            {{ [CAMBIOS_HECHOS[cambio.clase], cambio.motivo].filter(Boolean).join(': ') }}
          </span>
        </span>
        <span class="tabular-nums">
          {{ Number(cambio.monto) > 0 ? '+' : '' }}{{ formatearMonto(cambio.monto) }}
          <span class="block text-xs text-tierra-500">{{ formatearFechaHora(cambio.creadoEn) }}</span>
        </span>
      </li>
    </ul>
  </TarjetaBase>
</template>
