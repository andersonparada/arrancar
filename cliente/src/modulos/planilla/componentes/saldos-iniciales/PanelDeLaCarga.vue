<script setup lang="ts">
import { computed } from 'vue';
import { Info } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CargaDeLaEmpresa } from '../../servicios/carga-de-la-empresa.api';
import { explicacionDeLaCarga, type EstadoDeLaCarga } from '../../composables/saldos-iniciales/estado-de-la-carga';
import { resumenDeLaCarga } from '../../composables/saldos-iniciales/textos-de-saldos';

/** El estado de la carga inicial: el día del corte, lo cargado y por qué no se puede capturar, si es el caso. */
const props = defineProps<{ carga: CargaDeLaEmpresa | null; estado: EstadoDeLaCarga; cantidad: number }>();

const corte = computed(() => props.carga?.fechaDeInicio ?? null);
const aviso = computed(() => explicacionDeLaCarga(props.estado));
</script>

<template>
  <TarjetaBase class="space-y-3">
    <dl class="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
      <div v-if="corte">
        <dt class="text-xs text-tierra-500">La empresa empieza el</dt>
        <dd class="font-semibold">{{ formatearFecha(corte) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Cargado</dt>
        <dd class="font-semibold" aria-live="polite">{{ resumenDeLaCarga(cantidad) }}</dd>
      </div>
    </dl>
    <p
      v-if="aviso"
      role="status"
      class="flex items-start gap-2 rounded-lg bg-tierra-100 px-3 py-2 text-sm dark:bg-tierra-700/50"
    >
      <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{{ aviso }}</span>
    </p>
  </TarjetaBase>
</template>
