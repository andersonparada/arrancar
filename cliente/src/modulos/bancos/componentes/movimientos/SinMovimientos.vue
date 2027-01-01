<script setup lang="ts">
import { computed } from 'vue';
import { Inbox } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import type { FiltrosDeMovimientos } from '../../composables/movimientos/filtros-de-movimientos';
import { listaSinMovimientos } from '../../composables/movimientos/lista-sin-movimientos';

/** La lista vacía de notas o transferencias: dice qué filtro está puesto y ofrece quitar las fechas. */
const props = defineProps<{ que: 'notas' | 'transferencias' }>();
const filtros = defineModel<FiltrosDeMovimientos>({ required: true });
const vacia = computed(() => listaSinMovimientos(filtros.value, props.que));

function verTodasLasFechas(): void {
  filtros.value.desde = '';
  filtros.value.hasta = '';
}
</script>

<template>
  <EstadoVacio :icono="Inbox" :titulo="vacia.titulo" :descripcion="vacia.descripcion">
    <BotonBase v-if="vacia.porFechas" variante="secundario" @click="verTodasLasFechas">Ver todas las fechas</BotonBase>
  </EstadoVacio>
</template>
