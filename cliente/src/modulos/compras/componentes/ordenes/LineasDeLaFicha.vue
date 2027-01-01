<script setup lang="ts">
import { CircleSlash } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { cantidadDeLinea, llegadoDeLinea } from '../../composables/ordenes/detalles-de-orden';
import type { LineaDeOrden } from '../../servicios/ordenes.api';

/** `sePuedeCerrar`: la orden sigue esperando y quien mira puede cerrarla. */
defineProps<{ lineas: LineaDeOrden[]; moneda: string; sePuedeCerrar: boolean }>();
defineEmits<{ cerrar: [linea: LineaDeOrden] }>();
</script>

<template>
  <TarjetaBase>
    <h2 class="text-sm font-medium">Lo que se pidió</h2>
    <ul class="mt-2 divide-y divide-tierra-100 dark:divide-tierra-700">
      <li v-for="linea in lineas" :key="linea.numero" class="flex items-start justify-between gap-3 py-2">
        <div class="min-w-0">
          <p class="font-medium wrap-break-word">{{ linea.descripcion }}</p>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">
            {{ cantidadDeLinea(linea) }}
            <template v-if="linea.precioUnitario">
              a {{ formatearMonto(linea.precioUnitario, moneda) }} cada uno{{
                linea.precioConIva || linea.exento ? '' : ' más IVA'
              }}
            </template>
          </p>
          <p v-if="llegadoDeLinea(linea)" class="text-sm font-medium">{{ llegadoDeLinea(linea) }}</p>
          <BotonBase
            v-if="sePuedeCerrar && Number(linea.recibida) > 0 && Number(linea.pendiente) > 0"
            variante="fantasma"
            pequeno
            :icono="CircleSlash"
            @click="$emit('cerrar', linea)"
          >
            Ya no se espera el resto
          </BotonBase>
        </div>
        <p v-if="linea.total && Number(linea.total) > 0" class="shrink-0 text-sm font-semibold">
          {{ formatearMonto(linea.total, moneda) }}
        </p>
      </li>
    </ul>
  </TarjetaBase>
</template>
