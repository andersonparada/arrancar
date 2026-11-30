<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto, formatearTipoDeCambio } from '@/modulos/core/utilidades/formato';
import { esMonedaExtranjera } from '../../composables/documentos/moneda-del-documento';
import type { FichaDeDocumento } from '../../servicios/documentos.api';

/**
 * En una factura en otra moneda: el total en su moneda, el tipo de cambio de la emisión y lo que equivale en quetzales,
 * por línea y en total. Los reportes y las retenciones siempre van en quetzales. En quetzales no se muestra.
 */
const props = defineProps<{
  ficha: Pick<
    FichaDeDocumento,
    'moneda' | 'tipoDeCambio' | 'fechaDelTipoDeCambio' | 'totalEnMoneda' | 'totales' | 'lineas'
  >;
}>();
const visible = computed(() => esMonedaExtranjera(props.ficha.moneda));
const lineas = computed(() => (props.ficha.lineas.length > 1 ? props.ficha.lineas : []));
</script>

<template>
  <TarjetaBase v-if="visible" aria-label="Moneda y tipo de cambio">
    <p class="text-sm">
      <span class="text-tierra-500">Total de la factura:</span>
      <span class="ml-1 font-semibold tabular-nums">{{ formatearMonto(ficha.totalEnMoneda, ficha.moneda) }}</span>
      <span class="mx-1 text-tierra-500" aria-hidden="true">=</span>
      <span class="sr-only">equivale a</span>
      <span class="font-semibold tabular-nums">{{ formatearMonto(ficha.totales.total) }}</span>
    </p>
    <p class="mt-1 text-xs text-tierra-600 dark:text-tierra-300">
      Tipo de cambio de la emisión: Q {{ formatearTipoDeCambio(ficha.tipoDeCambio) }}
      <template v-if="ficha.fechaDelTipoDeCambio">(del {{ formatearFecha(ficha.fechaDelTipoDeCambio) }})</template>. El
      libro, el crédito fiscal y las retenciones van en quetzales.
    </p>
    <ul v-if="lineas.length" class="mt-2 space-y-0.5 text-sm" aria-label="Líneas en quetzales">
      <li v-for="linea in lineas" :key="linea.numero" class="tabular-nums">
        Línea {{ linea.numero }}: {{ formatearMonto(linea.totalEnMoneda, ficha.moneda) }} =
        {{ formatearMonto(linea.total) }}
      </li>
    </ul>
  </TarjetaBase>
</template>
