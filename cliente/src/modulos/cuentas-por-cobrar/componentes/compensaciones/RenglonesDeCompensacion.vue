<script setup lang="ts">
import { useId } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { RenglonDeCompensacion } from '../../servicios/tipos-de-compensaciones';

/** Los documentos de un lado, con lo que se debía, lo compensado y lo que quedó. */
defineProps<{ titulo: string; renglones: RenglonDeCompensacion[] }>();
const id = useId();
</script>

<template>
  <section :aria-labelledby="id" class="space-y-2">
    <h2 :id="id" class="text-base font-semibold">{{ titulo }}</h2>
    <ul class="space-y-2">
      <li v-for="renglon in renglones" :key="renglon.documentoId">
        <TarjetaBase class="print:break-inside-avoid">
          <p class="flex flex-wrap justify-between gap-2 font-medium">
            <span>{{ renglon.etiqueta }}</span>
            <span class="tabular-nums">{{ formatearMonto(renglon.monto) }}</span>
          </p>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">
            Se debía {{ formatearMonto(renglon.saldoAnterior) }} · queda {{ formatearMonto(renglon.saldoNuevo) }}
            <template v-if="Number(renglon.retencion) > 0">
              · retención {{ formatearMonto(renglon.retencion) }}
            </template>
          </p>
          <p v-if="renglon.autorizadoPor" class="text-xs text-tierra-500">Autorizado por {{ renglon.autorizadoPor }}</p>
        </TarjetaBase>
      </li>
    </ul>
  </section>
</template>
