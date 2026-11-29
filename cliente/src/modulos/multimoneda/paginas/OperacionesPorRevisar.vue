<script setup lang="ts">
import { CircleCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FiltrosPorRevisar from '../componentes/por-revisar/FiltrosPorRevisar.vue';
import TarjetaPorRevisar from '../componentes/por-revisar/TarjetaPorRevisar.vue';
import { resumenDeLaLista } from '../composables/por-revisar/etiquetas-por-revisar';
import { usarPorRevisar } from '../composables/por-revisar/usar-por-revisar';
import { VENTANAS_MULTIMONEDA } from '../textos';

const ventana = VENTANAS_MULTIMONEDA.porRevisar;
const r = usarPorRevisar();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <FiltrosPorRevisar v-model="r.filtros" :error-del-rango="r.errorDelRango.value" />

    <p v-if="r.cargando.value && !r.lista.value" class="text-sm text-tierra-600" role="status">Buscando…</p>
    <div v-else-if="r.errorDeConsulta.value" class="space-y-2" role="alert">
      <p class="text-sm text-red-700 dark:text-red-400">{{ r.errorDeConsulta.value }}</p>
      <BotonBase variante="secundario" @click="r.reintentar">Reintentar</BotonBase>
    </div>
    <EstadoVacio
      v-else-if="r.errorDelRango.value"
      :icono="CircleCheck"
      titulo="Revise las fechas"
      :descripcion="r.errorDelRango.value"
    />
    <template v-else-if="r.lista.value">
      <EstadoVacio
        v-if="!r.lista.value.operaciones.length"
        :icono="CircleCheck"
        titulo="Todo en orden"
        :descripcion="resumenDeLaLista(0)"
      />
      <div v-else :class="{ 'opacity-60': r.cargando.value }" :aria-busy="r.cargando.value" class="space-y-3">
        <p class="text-sm" role="status">{{ resumenDeLaLista(r.lista.value.operaciones.length) }}</p>
        <ul class="grid grid-cols-1 gap-3">
          <li v-for="operacion in r.lista.value.operaciones" :key="`${operacion.recurso}-${operacion.registroId}`">
            <TarjetaPorRevisar :operacion="operacion" />
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>
