<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  formatearCantidadDeInventario,
  formatearCostoUnitario,
  formatearMonto,
} from '@/modulos/core/utilidades/formato';
import type { ExistenciaAlCierre } from '../../servicios/cierres.api';

/**
 * Un renglón de la foto de un mes cerrado. Lo que salió de una bodega en un traslado y no se había recibido al cierre
 * va aparte, con la marca «En tránsito interno». Sin costos no muestra dinero.
 */
defineProps<{ renglon: ExistenciaAlCierre }>();
</script>

<template>
  <TarjetaBase class="flex h-full flex-col gap-1.5">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="truncate font-semibold">{{ renglon.articuloNombre }}</p>
        <p class="truncate text-xs text-tierra-500">
          {{ renglon.articuloCodigo }} · {{ renglon.enTransitoInterno ? 'Sale de ' : '' }}{{ renglon.bodegaNombre }}
        </p>
      </div>
      <InsigniaBase v-if="renglon.enTransitoInterno" tono="trigo">En tránsito interno</InsigniaBase>
    </div>
    <p class="text-xl font-semibold tabular-nums">{{ formatearCantidadDeInventario(renglon.cantidad) }}</p>
    <p v-if="renglon.valor !== null" class="text-sm text-tierra-600 dark:text-tierra-300">
      {{ formatearMonto(renglon.valor) }}
      <span v-if="renglon.costoUnitario !== null"> · {{ formatearCostoUnitario(renglon.costoUnitario) }} c/u</span>
    </p>
  </TarjetaBase>
</template>
