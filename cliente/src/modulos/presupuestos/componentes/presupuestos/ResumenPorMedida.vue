<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Seccion } from '../../composables/presupuestos/filas';
import { TITULOS_DE_MEDIDA } from '../../composables/presupuestos/medidas';

/** Un total por cada cosa que se mide: un gasto y una compra no se suman entre sí. */
defineProps<{ secciones: Seccion[] }>();
</script>

<template>
  <dl class="grid grid-cols-2 gap-3 lg:grid-cols-5">
    <TarjetaBase v-for="seccion in secciones" :key="seccion.mide">
      <dt class="text-xs text-tierra-500">{{ TITULOS_DE_MEDIDA[seccion.mide] }}</dt>
      <dd class="text-lg font-semibold tabular-nums wrap-break-word">{{ formatearMonto(seccion.total) }}</dd>
    </TarjetaBase>
  </dl>
</template>
