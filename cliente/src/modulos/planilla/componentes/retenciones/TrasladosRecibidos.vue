<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ReasignacionPorPagar } from '../../servicios/retenciones.tipos';

/** Lo que el juzgado mandó pasar de otra orden a esta, con lo que falta pagarle. Se paga aparte. */
defineProps<{ traslados: ReasignacionPorPagar[] }>();
const emit = defineEmits<{ pagar: [] }>();
</script>

<template>
  <div class="space-y-2 text-sm">
    <ul class="space-y-1">
      <li v-for="traslado in traslados" :key="traslado.autorizacionId">
        <p class="flex flex-wrap justify-between gap-x-3">
          <span class="min-w-0 wrap-break-word">
            {{ traslado.trabajador.nombre ?? 'Trabajador' }}, del {{ formatearFecha(traslado.periodoDesde) }} al
            {{ formatearFecha(traslado.periodoHasta) }}. Viene de la orden {{ traslado.referenciaDeOrigen }}.
          </span>
          <span class="tabular-nums">
            Por pagar {{ traslado.porPagar === null ? '—' : formatearMonto(traslado.porPagar) }}
          </span>
        </p>
        <p v-if="traslado.yaNoSirve" class="text-amber-800 dark:text-amber-200">
          Este traslado ya no alcanza con lo de hoy: quítelo y pídalo de nuevo.
        </p>
      </li>
    </ul>
    <span v-if="traslados.some(({ puedePagar }) => puedePagar)" v-permiso="'planilla.retenciones.pagar'">
      <BotonBase @click="emit('pagar')">Pagar lo que pasó de otra orden</BotonBase>
    </span>
  </div>
</template>
