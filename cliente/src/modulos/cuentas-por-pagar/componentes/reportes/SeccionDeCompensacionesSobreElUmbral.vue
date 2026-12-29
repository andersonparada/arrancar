<script setup lang="ts">
import { useId } from 'vue';
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CompensacionSobreElUmbral } from '../../servicios/tipos-de-reportes-de-efectivo';
import EnlaceDeProveedorDelReporte from './EnlaceDeProveedorDelReporte.vue';

/** Lo compensado sin escritura pública, aparte del efectivo: es un riesgo, no suma al crédito ni al costo perdidos. */
defineProps<{ compensaciones: CompensacionSobreElUmbral[] }>();
const id = useId();
</script>

<template>
  <section :aria-labelledby="id" class="space-y-2">
    <div>
      <h2 :id="id" class="text-base font-semibold">
        Compensado sin escritura
        <span class="font-normal text-tierra-500 dark:text-tierra-300">({{ compensaciones.length }})</span>
      </h2>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        Lo que se dio por pagado sin dinero y sin escritura pública, cuando el mes o un documento llegan al umbral.
      </p>
    </div>
    <TarjetaBase v-for="fila in compensaciones" :key="fila.pagoId" class="print:break-inside-avoid">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="min-w-0">
          <RouterLink
            :to="{ name: 'cuentas-por-pagar.pagos.ficha', params: { id: fila.pagoId } }"
            class="rounded font-semibold text-campo-700 hover:underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300 print:text-current print:no-underline"
          >
            Compensación {{ fila.referencia }}
          </RouterLink>
          <p class="text-sm">
            <EnlaceDeProveedorDelReporte :id="fila.proveedorId" :nombre="fila.proveedorNombre" />
            · {{ formatearFecha(fila.fecha) }}
          </p>
          <p class="text-xs text-tierra-600 dark:text-tierra-300">{{ fila.documentos.join(', ') }}</p>
        </div>
        <dl class="grid grid-cols-2 gap-x-4 text-right text-sm tabular-nums">
          <div>
            <dt class="text-xs text-tierra-500 dark:text-tierra-300">Compensado</dt>
            <dd class="font-semibold">{{ formatearMonto(fila.compensado) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-tierra-500 dark:text-tierra-300">Pagado en el mes</dt>
            <dd>{{ formatearMonto(fila.sumaDelMes) }}</dd>
          </div>
        </dl>
      </div>
    </TarjetaBase>
  </section>
</template>
