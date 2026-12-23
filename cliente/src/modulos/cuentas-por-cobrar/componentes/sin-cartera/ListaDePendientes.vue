<script setup lang="ts">
import { LibraryBig } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { MAXIMO_POR_INGRESO } from '../../composables/sin-cartera/edicion-de-sin-cartera';
import type { usarSinCartera } from '../../composables/sin-cartera/usar-sin-cartera';
import { VENTANA_SIN_CARTERA } from '../../textos-de-sin-cartera';
import BarraDeSeleccion from '../BarraDeSeleccion.vue';
import TarjetaDePendiente from './TarjetaDePendiente.vue';

/** Las tarjetas con sus casillas, «marcar todos» y la barra para ingresar lo marcado. */
const props = defineProps<{ bandeja: ReturnType<typeof usarSinCartera>; verEnElLibro: boolean }>();
const { visibles, marcas, ingresar } = props.bandeja;
</script>

<template>
  <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      {{ visibles.length }} en la lista (a lo sumo {{ MAXIMO_POR_INGRESO }} por ingreso)
    </p>
    <BotonBase variante="secundario" pequeno @click="marcas.marcarTodos(visibles)">Marcar todo lo que se ve</BotonBase>
  </div>
  <ul class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
    <li v-for="pendiente in visibles" :key="`${pendiente.documentoId}:${pendiente.clase}`">
      <TarjetaDePendiente
        :pendiente="pendiente"
        :marcado="marcas.estaMarcado(pendiente)"
        :ver-en-el-libro="verEnElLibro"
        @alternar="marcas.alternar(pendiente)"
      />
    </li>
  </ul>
  <p v-if="marcas.marcados.value.length" class="mt-3 text-sm" aria-live="polite">
    Marcado: por cobrar <strong>{{ formatearMonto(marcas.totales.value.porCobrar) }}</strong> · a favor
    <strong>{{ formatearMonto(marcas.totales.value.aFavor) }}</strong>
  </p>
  <BarraDeSeleccion
    :cantidad="marcas.marcados.value.length"
    :accion="VENTANA_SIN_CARTERA.ingresar"
    :icono="LibraryBig"
    :invitacion="VENTANA_SIN_CARTERA.invitacion"
    @accion="ingresar"
    @limpiar="marcas.limpiar"
  />
</template>
