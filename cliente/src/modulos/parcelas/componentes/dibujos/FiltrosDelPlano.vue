<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { FiltrosDelPlano, opcionesDelPlano } from '../../composables/dibujos/plano-de-finca';

const props = defineProps<{
  localidades: { valor: string; texto: string }[];
  opciones: ReturnType<typeof opcionesDelPlano>;
}>();
const localidadId = defineModel<string | null>('localidadId', { required: true });
const filtros = defineModel<FiltrosDelPlano>('filtros', { required: true });

const todos = <T,>(texto: string, lista: { valor: T; texto: string }[]) => [{ valor: null, texto }, ...lista];
const niveles = computed(() => todos('Todos los niveles', props.opciones.niveles));
const tipos = computed(() => todos('Todos los tipos', props.opciones.tipos));
const usos = computed(() => todos('Todos los usos', props.opciones.usos));
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <CampoSelector v-model="localidadId" etiqueta="Finca" :opciones="localidades" />
    <CampoSelector v-model="filtros.nivel" etiqueta="Nivel" :opciones="niveles" />
    <CampoSelector v-model="filtros.tipo" etiqueta="Tipo" :opciones="tipos" />
    <CampoSelector v-model="filtros.uso" etiqueta="Uso" :opciones="usos" />
  </div>
</template>
