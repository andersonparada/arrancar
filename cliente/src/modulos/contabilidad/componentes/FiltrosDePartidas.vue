<script setup lang="ts">
import { computed } from 'vue';
import { X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { filtrosPuestos, rangoInvertido, type FiltrosEnPantalla } from '../composables/filtros-de-partidas';
import { OPCIONES_DE_ESTADO_DE_PARTIDA, OPCIONES_DE_TIPO_DE_PARTIDA } from '../composables/opciones-de-cuenta';

/** Búsqueda y filtros de la lista; el aviso del rango al revés sale antes de pedir nada al servidor. */
const filtros = defineModel<FiltrosEnPantalla>({ required: true });
const emit = defineEmits<{ quitar: [] }>();
const tipos = [{ valor: '', texto: 'Todos los tipos' }, ...OPCIONES_DE_TIPO_DE_PARTIDA];
const estados = [{ valor: '', texto: 'Todos los estados' }, ...OPCIONES_DE_ESTADO_DE_PARTIDA];
const hayFiltros = computed(() => filtrosPuestos(filtros.value) > 0);
</script>

<template>
  <form class="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" role="search" @submit.prevent>
    <CampoTexto v-model="filtros.texto" etiqueta="Buscar por glosa" tipo="search" class="lg:col-span-2" />
    <CampoSelector v-model="filtros.tipo" etiqueta="Tipo" :opciones="tipos" />
    <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="estados" />
    <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" />
    <CampoTexto
      v-model="filtros.hasta"
      etiqueta="Hasta"
      tipo="date"
      :error="rangoInvertido(filtros) ? 'La fecha final es anterior a la inicial.' : undefined"
    />
    <div v-if="hayFiltros" class="flex items-end">
      <BotonBase variante="fantasma" :icono="X" @click="emit('quitar')">Quitar filtros</BotonBase>
    </div>
  </form>
</template>
