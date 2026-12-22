<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearFechaHora } from '@/modulos/core/utilidades/formato';
import type { CambioDeCierre } from '../../servicios/cierre.api';

/** Los cierres y reaperturas, del más reciente al más antiguo. */
defineProps<{ historial: CambioDeCierre[] }>();
</script>

<template>
  <ol
    class="divide-y divide-tierra-200 overflow-hidden rounded-2xl border border-tierra-200 bg-white dark:divide-tierra-700 dark:border-tierra-700 dark:bg-tierra-900"
  >
    <li v-for="cambio in historial" :key="cambio.id" class="space-y-1 px-4 py-3">
      <div class="flex flex-wrap items-center gap-2">
        <InsigniaBase :tono="cambio.accion === 'cerrar' ? 'campo' : 'trigo'">
          {{ cambio.accion === 'cerrar' ? 'Cierre' : 'Reapertura' }}
        </InsigniaBase>
        <span class="font-medium">Quedó cerrada hasta el {{ formatearFecha(cambio.cerradoHasta) }}</span>
      </div>
      <p class="text-xs text-tierra-500">Hecho el {{ formatearFechaHora(cambio.creadoEn) }}</p>
      <p v-if="cambio.motivo" class="break-words text-sm text-tierra-600 dark:text-tierra-300">
        Motivo: {{ cambio.motivo }}
      </p>
    </li>
  </ol>
</template>
