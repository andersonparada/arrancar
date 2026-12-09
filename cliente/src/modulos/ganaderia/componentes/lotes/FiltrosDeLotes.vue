<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { conOpcionTodas } from '../../composables/animales/opciones-de-animal';
import type { FiltrosDeLaLista } from '../../composables/lotes/usar-lista-de-lotes';

/** Filtrar los lotes por finca y por estado; por omisión se ven los abiertos. */
const props = defineProps<{ fincas: OpcionDeRegistro[]; hayFiltros: boolean }>();
const filtros = defineModel<FiltrosDeLaLista>({ required: true });
const emit = defineEmits<{ quitar: [] }>();

const fincas = computed(() => conOpcionTodas(props.fincas, 'Todas las fincas'));
const ESTADOS = [
  { valor: 'abierto' as FiltrosDeLaLista['estado'], texto: 'Abiertos' },
  { valor: 'cerrado' as FiltrosDeLaLista['estado'], texto: 'Cerrados' },
  { valor: null as FiltrosDeLaLista['estado'], texto: 'Todos' },
];
</script>

<template>
  <TarjetaBase class="mb-4">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <CampoSelector v-model="filtros.localidadId" etiqueta="Finca" :opciones="fincas" />
      <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="ESTADOS" />
    </div>
    <div v-if="hayFiltros" class="mt-3 flex justify-end">
      <BotonBase variante="fantasma" pequeno @click="emit('quitar')">Quitar filtros</BotonBase>
    </div>
  </TarjetaBase>
</template>
