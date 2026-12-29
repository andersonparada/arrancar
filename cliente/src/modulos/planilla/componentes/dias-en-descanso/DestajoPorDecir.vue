<script setup lang="ts">
import { computed } from 'vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { conceptosPorUnidad } from '../../composables/dias-en-descanso/conceptos-por-unidad';
import { separarPorMonto } from '../../composables/dias-en-descanso/monto-del-recargo';
import type { PanelDeAsuetos } from '../../composables/dias-en-descanso/pagado-de-menos';
import type { Concepto } from '../../servicios/conceptos.api';
import FechaConHorasSinProducir from './FechaConHorasSinProducir.vue';
import FechaConUnidades from './FechaConUnidades.vue';
import PreguntaDelMonto from './PreguntaDelMonto.vue';

/** Lo trabajado a destajo que falta decir: impide aprobar; en una aprobada, se avisa lo que pudo pagarse de menos. */
const props = defineProps<{
  planillaId: string;
  panel: PanelDeAsuetos;
  conceptos: Concepto[];
  aprobada: boolean;
  puede: boolean;
}>();
defineEmits<{ cambio: [] }>();
const unidades = computed(() => separarPorMonto(props.panel.unidadesSinSeparar));
/** Quienes, además de las horas sin producido, tienen abajo la pregunta de las unidades de ese día. */
const conPreguntaDeUnidades = (fecha: string) =>
  props.panel.unidadesSinSeparar.find((f) => f.fecha === fecha)?.personas.map((p) => p.trabajadorId) ?? [];
const porUnidad = computed(() => conceptosPorUnidad(props.conceptos));
const personas = computed(() =>
  [...props.panel.horasSinProducir, ...props.panel.unidadesSinSeparar].flatMap((fecha) =>
    fecha.personas.map((persona) => ({
      llave: `${fecha.fecha}-${persona.trabajadorId}`,
      texto: `${persona.nombre}, ${formatearFecha(fecha.fecha)}`,
      diferencia: 'diferencia' in persona ? persona.diferencia : undefined,
    })),
  ),
);
</script>

<template>
  <section class="space-y-3 rounded-xl bg-amber-100 p-3 text-sm dark:bg-amber-900/40" role="status">
    <h3 class="font-medium">A destajo en asueto o descanso</h3>
    <p v-if="aprobada">
      Esta planilla no se recalcula. Estas horas se pagaron con la hora mínima y estas unidades de medio asueto sin el
      50 % de la tarde. Si faltó, páguelo en su complementaria como un monto de salario extraordinario con la fecha de
      ese día. Revise si ya se pagó en una complementaria. No incluye el séptimo.
    </p>
    <p v-else>
      Lo trabajado a destajo se paga a lo producido con 50 % más. No se puede aprobar mientras falte decirlo.
    </p>
    <p v-if="!aprobada && !puede">Lo resuelve quien puede anotar novedades y calcular la planilla.</p>
    <ul v-if="aprobada || !puede" class="space-y-1">
      <li v-for="persona in personas" :key="persona.llave">
        {{ persona.texto }}
        <template v-if="persona.diferencia">
          : con el reparto por horas faltarían {{ formatearMonto(persona.diferencia) }}
        </template>
      </li>
    </ul>
    <template v-else>
      <FechaConHorasSinProducir
        v-for="fecha in panel.horasSinProducir"
        :key="fecha.fecha"
        :planilla-id="planillaId"
        :fecha="fecha"
        :conceptos="porUnidad"
        :con-pregunta="conPreguntaDeUnidades(fecha.fecha)"
        @cambio="$emit('cambio')"
      />
      <PreguntaDelMonto
        v-for="fecha in unidades.porResponder"
        :key="`${fecha.fecha}-${fecha.personas.length}`"
        :planilla-id="planillaId"
        :fecha="fecha"
        @cambio="$emit('cambio')"
      />
      <FechaConUnidades
        v-for="fecha in unidades.porRepartir"
        :key="`${fecha.fecha}-${fecha.personas.length}`"
        :planilla-id="planillaId"
        :fecha="fecha"
        :proponer="panel.proponerReparto"
        @cambio="$emit('cambio')"
      />
    </template>
  </section>
</template>
