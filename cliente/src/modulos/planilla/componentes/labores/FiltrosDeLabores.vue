<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';

const texto = defineModel<string>('texto', { required: true });
const conInactivas = defineModel<boolean>('conInactivas', { required: true });
</script>

<template>
  <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <CampoTexto
      :model-value="texto"
      tipo="search"
      etiqueta="Buscar labor"
      class="sm:w-72"
      @update:model-value="(valor) => (texto = String(valor ?? ''))"
    />
    <CampoInterruptor v-model="conInactivas" etiqueta="Ver inactivas" />
  </div>
</template>
