<script setup lang="ts">
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { puedeResolverDiasEnDescanso } from '../../composables/dias-en-descanso/usar-arreglo-en-descanso';
import type { PanelDeAsuetos } from '../../composables/dias-en-descanso/pagado-de-menos';
import type { Concepto } from '../../servicios/conceptos.api';
import DestajoPorDecir from './DestajoPorDecir.vue';
import FechaConDiasEnDescanso from './FechaConDiasEnDescanso.vue';
import PagadoSinRecargo from './PagadoSinRecargo.vue';
import RecargosEnDiaComun from './RecargosEnDiaComun.vue';

/** Los días comunes anotados en asueto o descanso: impiden aprobar; en una aprobada, lo que se pagó de menos. */
defineProps<{ planillaId: string; panel: PanelDeAsuetos; conceptos: Concepto[]; aprobada: boolean }>();
defineEmits<{ cambio: [] }>();
const puede = puedeResolverDiasEnDescanso();
</script>

<template>
  <PagadoSinRecargo v-if="aprobada && (panel.fechas.length || panel.sinPagar.length)" :panel="panel" />
  <DestajoPorDecir
    v-if="panel.horasSinProducir.length || panel.unidadesSinSeparar.length"
    :planilla-id="planillaId"
    :panel="panel"
    :conceptos="conceptos"
    :aprobada="aprobada"
    :puede="puede"
    @cambio="$emit('cambio')"
  />
  <RecargosEnDiaComun
    v-if="!aprobada && panel.recargos.length"
    :planilla-id="planillaId"
    :fechas="panel.recargos"
    :puede="puede"
    @cambio="$emit('cambio')"
  />
  <section
    v-if="!aprobada && panel.fechas.length"
    class="space-y-3 rounded-xl bg-amber-100 p-3 text-sm dark:bg-amber-900/40"
    role="status"
  >
    <h3 class="font-medium">Días anotados como comunes en asueto o descanso</h3>
    <p>
      Lo trabajado en asueto o descanso se paga además del día, con 50 % más. No se puede aprobar mientras quede alguno.
    </p>
    <p v-if="!puede">Lo resuelve quien puede anotar novedades y calcular la planilla.</p>
    <template v-for="fecha in panel.fechas" :key="fecha.fecha">
      <FechaConDiasEnDescanso v-if="puede" :planilla-id="planillaId" :fecha="fecha" @cambio="$emit('cambio')" />
      <p v-else>{{ formatearFecha(fecha.fecha) }}: {{ fecha.personas.map((persona) => persona.nombre).join(', ') }}</p>
    </template>
  </section>
</template>
