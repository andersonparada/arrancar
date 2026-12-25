<script setup lang="ts">
import { computed } from 'vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { SaldoInicialDelCiclo } from '../../servicios/carga-inicial.api';

/** Las compras de antes de empezar que ya se cargaron aparte: para no sumarlas otra vez en lo ya gastado. */
const props = defineProps<{ lectura: SaldoInicialDelCiclo }>();
const DESTINOS = { ciclo: 'a esta siembra', bolsa: 'a la bolsa común de la localidad' } as const;
const resumen = computed(() =>
  (['ciclo', 'bolsa'] as const)
    .map((destino) => ({ destino, ...props.lectura.resumenDeCompras[destino] }))
    .filter((renglon) => renglon.cantidad > 0),
);
</script>

<template>
  <section
    v-if="resumen.length"
    class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    aria-label="Compras de antes de empezar cargadas aparte"
  >
    <h3 class="font-medium">Compras de antes de empezar que ya se cargaron aparte</h3>
    <p v-if="!lectura.impedimento">No las vuelva a sumar en lo ya gastado.</p>
    <ul class="mt-1 space-y-1">
      <li v-for="renglon in resumen" :key="renglon.destino">
        {{ renglon.cantidad }} {{ renglon.cantidad === 1 ? 'compra' : 'compras' }} {{ DESTINOS[renglon.destino] }}, por
        {{ formatearMonto(renglon.total) }}.
      </li>
    </ul>
    <ul v-if="lectura.comprasAnteriores.length" class="mt-2 max-h-40 space-y-1 overflow-y-auto" tabindex="0">
      <li v-for="compra in lectura.comprasAnteriores" :key="compra.asignacionId" class="flex justify-between gap-3">
        <span class="min-w-0">
          {{ formatearFecha(compra.fechaDelOrigen) }} · {{ compra.rubroNombre }} · asignación {{ compra.numero }}-{{
            compra.anio
          }}<template v-if="compra.destino === 'bolsa'"> · bolsa común</template>
        </span>
        <span class="shrink-0 tabular-nums">{{ formatearMonto(compra.monto) }}</span>
      </li>
    </ul>
  </section>
</template>
