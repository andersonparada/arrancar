<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidadDeInventario, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CifrasDePreparados, Preparados } from '../../servicios/recetas.api';

/** Lo que se hace al momento no suma a la bodega: aquí se ve cuántos se prepararon y, con permiso, cuánto costaron. */
const props = defineProps<{ preparados: Preparados }>();
const periodos = computed<{ titulo: string; cifras: CifrasDePreparados }[]>(() => [
  { titulo: 'Este mes', cifras: props.preparados.esteMes },
  { titulo: 'Desde el principio', cifras: props.preparados.total },
]);
</script>

<template>
  <TarjetaBase class="space-y-2">
    <h2 class="font-semibold">Preparados y vendidos</h2>
    <dl class="grid gap-3 sm:grid-cols-2">
      <div v-for="periodo in periodos" :key="periodo.titulo">
        <dt class="text-sm text-tierra-600 dark:text-tierra-300">{{ periodo.titulo }}</dt>
        <dd class="text-xl font-semibold tabular-nums">
          {{ formatearCantidadDeInventario(periodo.cifras.cantidad, preparados.unidad) }}
        </dd>
        <dd v-if="periodo.cifras.costo !== undefined" class="text-sm tabular-nums">
          Costaron {{ formatearMonto(periodo.cifras.costo) }} ({{
            formatearMonto(periodo.cifras.costoPorUnidad ?? '0')
          }}
          cada uno)
        </dd>
      </div>
    </dl>
    <p class="text-xs text-tierra-600 dark:text-tierra-300">
      Cuenta lo que ya salió de las bodegas que usted ve. No cuenta las ventas anuladas ni lo que volvió a la bodega por
      una devolución; lo que el cliente ya se había comido sí cuenta.
    </p>
  </TarjetaBase>
</template>
