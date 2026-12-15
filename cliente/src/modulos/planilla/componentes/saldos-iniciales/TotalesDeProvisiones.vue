<script setup lang="ts">
import { computed } from 'vue';
import { Download } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { TotalesDeProvisiones } from '../../servicios/saldos-iniciales.api';
import { alcanceDeLosTotales, filasDeTotales } from '../../composables/saldos-iniciales/totales-de-saldos';

/**
 * El cuadre propio de Planilla: lo cargado en cada provisión, para compararlo con el balance de apertura. Si el usuario no
 * ve todas las localidades o grupos, el total es parcial y lo dice.
 */
const props = defineProps<{ totales: TotalesDeProvisiones }>();
const emit = defineEmits<{ exportar: [] }>();

const filas = computed(() => filasDeTotales(props.totales));
const alcance = computed(() => alcanceDeLosTotales(props.totales));
</script>

<template>
  <TarjetaBase class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-sm font-semibold">Provisiones al corte</h2>
      <BotonBase
        v-permiso="'planilla.saldos-iniciales.exportar'"
        variante="secundario"
        :icono="Download"
        @click="emit('exportar')"
      >
        Exportar totales
      </BotonBase>
    </div>
    <dl class="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
      <div v-for="fila in filas" :key="fila.clave">
        <dt class="text-xs text-tierra-500">{{ fila.etiqueta }}</dt>
        <dd class="font-semibold tabular-nums">{{ fila.total }}</dd>
      </div>
    </dl>
    <p
      role="status"
      class="text-xs"
      :class="totales.parcial ? 'font-medium text-amber-700 dark:text-amber-300' : 'text-tierra-500'"
    >
      {{ alcance }}
    </p>
  </TarjetaBase>
</template>
