<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearTexto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_ESTADO_REPRODUCTIVO } from '../../composables/reproduccion/textos-de-reproduccion';
import type { ReproduccionDeLaHembra } from '../../servicios/reproduccion.api';

/** Cómo está la cerda hoy y sus tres cifras; una cifra sin dato no se muestra. */
const props = defineProps<{ reproduccion: ReproduccionDeLaHembra }>();
const cifras = computed(() => {
  const c = props.reproduccion.cifrasDeCerda;
  return [
    { texto: 'Nacidos vivos', valor: c?.camadas.length ? c.nacidosVivos : null },
    { texto: 'Destetados', valor: c?.destetados ?? null },
    { texto: 'Días de destete a servicio', valor: c?.diasDeDesteteAServicio ?? null },
  ].filter((cifra) => cifra.valor !== null);
});
</script>

<template>
  <TarjetaBase class="space-y-3">
    <div class="flex flex-wrap items-center gap-2">
      <h2 class="font-semibold">Estado</h2>
      <InsigniaBase :tono="reproduccion.estado === 'prenada' ? 'campo' : 'trigo'">{{
        NOMBRES_DE_ESTADO_REPRODUCTIVO[reproduccion.estado]
      }}</InsigniaBase>
    </div>
    <p v-if="reproduccion.fechaProbableDeParto" class="text-sm">
      Parto probable: <strong>{{ formatearFecha(reproduccion.fechaProbableDeParto) }}</strong>
    </p>
    <dl v-if="cifras.length" class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
      <div v-for="cifra in cifras" :key="cifra.texto">
        <dt class="text-xs text-tierra-600 dark:text-tierra-300">{{ cifra.texto }}</dt>
        <dd class="font-medium">{{ formatearTexto(cifra.valor!) }}</dd>
      </div>
    </dl>
  </TarjetaBase>
</template>
