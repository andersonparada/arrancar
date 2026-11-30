<script setup lang="ts">
import { computed } from 'vue';
import { EyeOff } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import { filasDelResumen } from '../composables/datos-del-turno';
import type { ResumenDelTurno, Turno } from '../servicios/tipos-de-caja';

/** El turno abierto: quién responde, el fondo y, si el arqueo no es ciego para quien mira, lo que se espera en la caja. */
const props = defineProps<{ turno: Turno; resumen: ResumenDelTurno | null }>();
const filas = computed(() => filasDelResumen(props.resumen));
const hayCheques = computed(() => Number(props.resumen?.chequesEsperados ?? 0) !== 0);
</script>

<template>
  <TarjetaBase class="space-y-4">
    <div>
      <h2 class="text-lg font-semibold">Turno {{ turno.numero }} de «{{ turno.cajaNombre }}»</h2>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Responde {{ turno.responsable }} · abierto el {{ formatearFechaHora(turno.abiertoEn) }}
      </p>
    </div>
    <dl class="grid grid-cols-2 gap-4 sm:grid-cols-3">
      <div>
        <dt class="text-xs text-tierra-500">Fondo inicial</dt>
        <dd class="text-lg font-semibold tabular-nums">{{ formatearMonto(turno.fondoInicial) }}</dd>
      </div>
      <div v-if="resumen && !resumen.oculto && resumen.efectivoEsperado !== null">
        <dt class="text-xs text-tierra-500">Efectivo que debe haber</dt>
        <dd class="text-lg font-semibold tabular-nums">{{ formatearMonto(resumen.efectivoEsperado) }}</dd>
      </div>
      <div v-if="hayCheques && resumen?.chequesEsperados">
        <dt class="text-xs text-tierra-500">Cheques que debe haber</dt>
        <dd class="text-lg font-semibold tabular-nums">{{ formatearMonto(resumen.chequesEsperados) }}</dd>
      </div>
    </dl>
    <p
      v-if="resumen?.oculto"
      class="flex items-start gap-2 rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800"
      role="note"
    >
      <EyeOff class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        El arqueo es ciego: cuente el efectivo sin ver cuánto se espera. Al registrar el conteo, el sistema compara por
        usted.
      </span>
    </p>
    <ul
      v-if="filas.length"
      class="divide-y divide-tierra-100 text-sm dark:divide-tierra-800"
      aria-label="Lo que se movió en el turno"
    >
      <li v-for="fila in filas" :key="fila.origen" class="flex items-center justify-between gap-2 py-1.5">
        <span>{{ fila.titulo }}</span>
        <span
          class="tabular-nums"
          :class="fila.entra ? 'text-campo-700 dark:text-campo-400' : 'text-red-700 dark:text-red-400'"
        >
          {{ fila.entra ? '+' : '−' }}{{ formatearMonto(fila.monto) }}
        </span>
      </li>
    </ul>
  </TarjetaBase>
</template>
