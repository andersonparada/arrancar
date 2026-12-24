<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ResumenDelCobro } from '../../composables/cobros/edicion-de-cobro';

/** Lo que se está cobrando, siempre a la vista (pegado abajo en el celular), con cancelar y registrar. */
defineProps<{ resumen: ResumenDelCobro; sinDinero: boolean; enviando: boolean }>();
defineEmits<{ cancelar: [] }>();
const dinero = (centavos: number): string => formatearMonto(centavosATexto(centavos));
</script>

<template>
  <div
    class="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t border-tierra-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:rounded-2xl sm:border sm:px-5 dark:border-tierra-700 dark:bg-tierra-900/95"
  >
    <p class="text-sm" aria-live="polite">
      <span v-if="!sinDinero && resumen.malEscrito" class="text-red-700 dark:text-red-400">
        Hay un monto mal escrito: corríjalo para ver los totales.
      </span>
      <template v-else-if="sinDinero">
        <span class="block text-xs text-tierra-500">Retenciones que rebajan la deuda</span>
        <strong class="text-xl">{{ dinero(resumen.retenidoCentavos) }}</strong>
      </template>
      <template v-else>
        <span class="block text-xs text-tierra-500">Recibido</span>
        <strong class="text-xl">{{ dinero(resumen.recibidoCentavos) }}</strong>
        <span v-if="resumen.aplicadoCentavos > 0" class="ml-2 text-xs text-tierra-600 dark:text-tierra-300">
          {{ dinero(resumen.aplicadoCentavos) }} a facturas
        </span>
        <span v-if="resumen.retenidoCentavos > 0" class="ml-2 text-xs text-tierra-600 dark:text-tierra-300">
          + retenciones {{ dinero(resumen.retenidoCentavos) }}
        </span>
        <span v-if="resumen.aFavorCentavos > 0" class="ml-2 text-xs font-medium text-tierra-800 dark:text-trigo-300">
          · queda a favor {{ dinero(resumen.aFavorCentavos) }}
        </span>
      </template>
    </p>
    <div class="flex gap-2 sm:justify-end">
      <BotonBase variante="secundario" class="flex-1 sm:flex-none" @click="$emit('cancelar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" class="flex-1 sm:flex-none" :cargando="enviando">Registrar el cobro</BotonBase>
    </div>
  </div>
</template>
