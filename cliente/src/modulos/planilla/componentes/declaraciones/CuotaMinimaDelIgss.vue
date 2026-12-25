<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  AVISO_DEL_EVENTUAL,
  personasQueImportan,
  textosDeRevision,
} from '../../composables/declaraciones/cuota-minima';
import type { CuotaMinima } from '../../servicios/declaraciones.tipos';

/** El estimado de la cuota mínima del IGSS por persona: no se descuenta a nadie y manda la cifra del portal. */
const props = defineProps<{ cuota: CuotaMinima }>();
const personas = computed(() => personasQueImportan(props.cuota.personas));
const hayAjuste = computed(() => Number(props.cuota.ajuste ?? '0') > 0);
</script>

<template>
  <TarjetaBase>
    <section class="space-y-2 text-sm" aria-label="Cuota mínima del IGSS">
      <h2 class="text-base font-semibold">
        Cuota mínima del IGSS
        <span v-if="cuota.parcial">(Estimado parcial)</span>
      </h2>
      <p class="text-tierra-700 dark:text-tierra-200">
        Estimado: manda la cifra del portal. Lo paga el patrono y no se le descuenta a nadie.
      </p>
      <p v-if="!cuota.completo && !cuota.parcial" role="status">
        Faltaban planillas del mes por aprobar: no se estimó el ajuste.
      </p>
      <template v-else>
        <p v-if="cuota.ajuste !== null">
          <strong>Ajuste estimado: {{ formatearMonto(cuota.ajuste) }}.</strong>
          <span v-if="Number(cuota.podriaPedirMas ?? '0') > 0">
            El IGSS podría pedir hasta {{ formatearMonto(cuota.podriaPedirMas!) }} más.
          </span>
        </p>
        <p v-if="cuota.parcial">
          Solo cuenta las semanas ya aprobadas; los grupos mensuales y quincenales salen al completar el mes.
        </p>
      </template>
      <ul v-if="personas.length" class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <li v-for="persona in personas" :key="persona.trabajadorId" class="py-2">
          <p class="font-medium">{{ persona.nombre }}</p>
          <p v-if="persona.ajuste !== null && persona.salario !== null">
            Ganó {{ formatearMonto(persona.salario) }} en {{ persona.diasDeRelacion }} de
            {{ persona.diasDelPeriodo }} días; ajuste {{ formatearMonto(persona.ajuste) }}.
          </p>
          <p v-for="texto in textosDeRevision(persona)" :key="texto" class="text-tierra-600 dark:text-tierra-300">
            {{ texto }}
          </p>
        </li>
      </ul>
      <p v-if="hayAjuste" role="note">{{ AVISO_DEL_EVENTUAL }}</p>
    </section>
  </TarjetaBase>
</template>
