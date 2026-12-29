<script
  setup
  lang="ts"
  generic="Filtros extends { clienteId: string | null; desde: string; hasta: string; estado?: string }"
>
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';

/** Persona y fechas; la lista filtra además por estado. */
defineProps<{ clientes: { valor: string | null; texto: string }[]; conEstado?: boolean }>();
const filtros = defineModel<Filtros>({ required: true });
const ESTADOS = [
  { valor: '', texto: 'Todos los estados' },
  { valor: 'anulado', texto: 'Anuladas' },
  { valor: 'vigente', texto: 'Vigentes' },
];
</script>

<template>
  <div class="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
    <CampoSelector v-model="filtros.clienteId" etiqueta="Persona" :opciones="clientes" />
    <CampoSelector v-if="conEstado" v-model="filtros.estado" etiqueta="Estado" :opciones="ESTADOS" />
    <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" />
    <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" />
  </div>
</template>
