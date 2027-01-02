<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { indicadoresDeLaHembra } from '../../composables/reproduccion/indicadores-de-la-hembra';
import { NOMBRES_DE_ESTADO_REPRODUCTIVO } from '../../composables/reproduccion/textos-de-reproduccion';
import type { ReproduccionDeLaHembra } from '../../servicios/reproduccion.api';

/** Cómo está la hembra hoy: su estado, la fecha probable de parto, su lactancia y los indicadores que calcula el servidor. */
const props = defineProps<{ reproduccion: ReproduccionDeLaHembra }>();
const indicadores = computed(() => indicadoresDeLaHembra(props.reproduccion.indicadores));
</script>

<template>
  <TarjetaBase class="space-y-3">
    <div class="flex flex-wrap items-center gap-2">
      <h2 class="font-semibold">Estado</h2>
      <InsigniaBase :tono="reproduccion.estado === 'prenada' ? 'campo' : 'trigo'">{{
        NOMBRES_DE_ESTADO_REPRODUCTIVO[reproduccion.estado]
      }}</InsigniaBase>
      <InsigniaBase v-if="reproduccion.lactanciaVigente" tono="campo">En lactancia</InsigniaBase>
    </div>
    <p v-if="reproduccion.fechaProbableDeParto" class="text-sm">
      Parto probable: <strong>{{ formatearFecha(reproduccion.fechaProbableDeParto) }}</strong>
    </p>
    <p v-if="reproduccion.lactanciaVigente" class="text-sm text-tierra-600 dark:text-tierra-300">
      Produce leche desde el parto del {{ formatearFecha(reproduccion.lactanciaVigente.desde) }}.
    </p>
    <dl class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-5">
      <div v-for="indicador in indicadores" :key="indicador.texto">
        <dt class="text-xs text-tierra-600 dark:text-tierra-300">{{ indicador.texto }}</dt>
        <dd class="font-medium">{{ indicador.valor }}</dd>
      </div>
    </dl>
  </TarjetaBase>
</template>
