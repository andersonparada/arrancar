<script setup lang="ts">
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ReporteDeCompensaciones } from '../../servicios/tipos-de-compensaciones';
import { NOMBRES_DE_RESPALDO } from '../../textos-de-compensaciones';

/** Las compensaciones del período, una tarjeta por cada una, y el total de las vigentes. */
defineProps<{ reporte: ReporteDeCompensaciones }>();
</script>

<template>
  <div class="space-y-3">
    <p class="text-sm font-semibold">
      Del {{ formatearFecha(reporte.desde) }} al {{ formatearFecha(reporte.hasta) }}. Total vigente:
      {{ formatearMonto(reporte.total) }}
    </p>
    <ul class="space-y-2">
      <li v-for="fila in reporte.filas" :key="fila.id">
        <TarjetaBase class="print:break-inside-avoid">
          <p class="flex flex-wrap justify-between gap-2 font-medium">
            <RouterLink
              class="rounded text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 dark:text-campo-300 print:text-current print:no-underline"
              :to="{ name: 'cuentas-por-cobrar.compensaciones.ficha', params: { id: fila.id } }"
            >
              {{ fila.numero }} · {{ fila.nombre }}
            </RouterLink>
            <span class="tabular-nums" :class="{ 'line-through': fila.estado === 'anulado' }">
              {{ formatearMonto(fila.monto) }}
            </span>
          </p>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">
            {{ formatearFecha(fila.fecha) }} · {{ NOMBRES_DE_RESPALDO[fila.tipoDeRespaldo] }} ·
            {{ fila.referenciaDelAcuerdo }}
            <template v-if="fila.avisoDelUmbral"> · con aviso de bancarización</template>
            <template v-if="fila.anulacion"> · anulada el {{ formatearFecha(fila.anulacion.fecha) }}</template>
          </p>
        </TarjetaBase>
      </li>
    </ul>
    <p v-for="nota in reporte.notas" :key="nota" class="text-sm">{{ nota }}</p>
  </div>
</template>
