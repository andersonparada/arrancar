<script setup lang="ts">
import { computed } from 'vue';
import { Ban, Landmark } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AccionesDelIsr } from '../../composables/declaraciones/acciones-de-declaracion';
import { detallesDelPagoDeIsr } from '../../composables/declaraciones/detalles-de-declaracion';
import { nombreDelMes } from '../../composables/declaraciones/mes-de-declaracion';
import { estadoDelIsr } from '../../composables/declaraciones/textos-de-declaraciones';
import type { IsrDelMes } from '../../servicios/declaraciones.tipos';

/** El ISR retenido de un mes y su pago a la SAT: lo que se retuvo, si ya se pagó y las acciones que corresponden. */
const props = defineProps<{ isr: IsrDelMes; acciones: AccionesDelIsr | null }>();
const emit = defineEmits<{ pagar: []; anular: [] }>();
const sinRetencion = computed(() => props.isr.retenido !== null && Number(props.isr.retenido) <= 0);
const estado = computed(() => estadoDelIsr(props.isr));
</script>

<template>
  <TarjetaBase class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="text-xs text-tierra-500">ISR retenido en {{ nombreDelMes(isr.mes) }}</p>
        <p v-if="isr.retenido !== null" class="text-3xl font-semibold tabular-nums">
          {{ formatearMonto(isr.retenido) }}
        </p>
        <p v-else-if="isr.cifrasOcultas" class="text-sm text-tierra-600 dark:text-tierra-300">Monto no visible.</p>
        <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">
          Para ver el monto necesita el permiso de ver montos de Planilla.
        </p>
      </div>
      <InsigniaBase :tono="estado.tono">{{ estado.texto }}</InsigniaBase>
    </div>
    <p v-if="sinRetencion" class="text-sm text-tierra-700 dark:text-tierra-200">
      En este mes no hay ISR retenido para pagar.
    </p>
    <DatosDelRegistro v-if="isr.pago" :detalles="detallesDelPagoDeIsr(isr.pago)" />
    <div v-if="acciones?.pagar || acciones?.anular" class="flex flex-wrap gap-2">
      <BotonBase
        v-if="acciones.pagar"
        v-permiso="'planilla.declaraciones.pagar'"
        :icono="Landmark"
        @click="emit('pagar')"
      >
        Pagar a la SAT
      </BotonBase>
      <BotonBase
        v-if="acciones.anular"
        v-permiso="'planilla.declaraciones.anular'"
        variante="peligro"
        :icono="Ban"
        @click="emit('anular')"
      >
        Anular el pago
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
