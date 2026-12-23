<script setup lang="ts">
import { HandCoins } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ResumenDelPago } from '../../composables/pagos-en-caja/edicion-de-pago';

/** Los totales a la vista mientras se arma el pago, y el botón de recibirlo. */
defineProps<{ resumen: ResumenDelPago; enviando: boolean }>();
defineEmits<{ cancelar: [] }>();
const monto = (centavos: number): string => formatearMonto(centavosATexto(centavos));
</script>

<template>
  <div
    class="sticky bottom-0 flex flex-col gap-3 rounded-xl bg-white p-3 shadow-lg ring-1 ring-tierra-200 sm:flex-row sm:items-center sm:justify-between dark:bg-tierra-900 dark:ring-tierra-700"
  >
    <p class="text-sm" aria-live="polite">
      Recibe <strong class="tabular-nums">{{ monto(resumen.recibidoCentavos) }}</strong> · abona
      <strong class="tabular-nums">{{ monto(resumen.abonadoCentavos) }}</strong>
      <template v-if="resumen.sobranteCentavos > 0"> · a favor {{ monto(resumen.sobranteCentavos) }}</template>
    </p>
    <div class="flex gap-2">
      <BotonBase variante="secundario" @click="$emit('cancelar')">Limpiar</BotonBase>
      <BotonBase tipo="submit" :icono="HandCoins" :cargando="enviando">Recibir el pago</BotonBase>
    </div>
  </div>
</template>
