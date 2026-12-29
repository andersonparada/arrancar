<script setup lang="ts">
import { numeroDeDevolucionDeVenta } from '../../composables/saldos/lista-de-devoluciones';
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DevolucionDeVenta } from '../../servicios/devoluciones-de-venta.api';
import type { Venta } from '../../servicios/ventas.api';

/** Lo devuelto de la venta y lo que queda; cada devolución lleva a su constancia. */
const props = defineProps<{ venta: Venta; devoluciones: DevolucionDeVenta[]; fallo: string }>();
const conNotaDelCertificador = computed(() =>
  props.devoluciones.some((d) => d.estado === 'vigente' && d.notaDelCertificador),
);
</script>

<template>
  <p v-if="fallo" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ fallo }}</p>
  <TarjetaBase v-if="devoluciones.length > 0" class="space-y-3 print:hidden">
    <h2 class="font-semibold">Devoluciones</h2>
    <p v-if="Number(venta.devuelto) > 0" class="text-sm">
      Devuelto <strong class="tabular-nums">{{ formatearMonto(venta.devuelto ?? '0') }}</strong
      >; quedan <strong class="tabular-nums">{{ formatearMonto(venta.neto ?? venta.total) }}</strong
      >.
      {{
        conNotaDelCertificador
          ? 'La venta ya no se puede anular: tiene una nota de crédito en la SAT.'
          : 'Para anular la venta, anule primero sus devoluciones.'
      }}
    </p>
    <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="devolucion in devoluciones" :key="devolucion.id">
        <RouterLink
          class="flex flex-wrap items-center justify-between gap-2 py-2 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
          :to="{ name: 'cuentas-por-cobrar.devolucion-de-venta', params: { devolucionId: devolucion.id } }"
        >
          <span class="min-w-0">
            <span class="font-medium underline">{{ numeroDeDevolucionDeVenta(devolucion) }}</span>
            · {{ formatearFecha(devolucion.fecha) }}
          </span>
          <span class="flex items-center gap-2">
            <InsigniaBase v-if="devolucion.estado === 'anulada'" tono="rojo">Anulada</InsigniaBase>
            <InsigniaBase v-else-if="devolucion.porRegularizar" tono="trigo">Por regularizar</InsigniaBase>
            <span class="tabular-nums">{{ formatearMonto(devolucion.total) }}</span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </TarjetaBase>
</template>
