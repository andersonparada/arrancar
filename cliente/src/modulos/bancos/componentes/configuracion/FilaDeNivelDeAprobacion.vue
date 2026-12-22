<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { OPCIONES_DE_APROBADORES, type NivelEscrito } from '../../composables/configuracion/niveles-de-aprobacion';

defineProps<{ numero: number; nivel: NivelEscrito }>();
const emit = defineEmits<{ cambiar: [nivel: NivelEscrito] }>();
</script>

<template>
  <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
    <CampoTexto
      :model-value="nivel.desde"
      :etiqueta="`Nivel ${numero}: desde (Q)`"
      modo-de-entrada="decimal"
      @update:model-value="emit('cambiar', { ...nivel, desde: String($event ?? '') })"
    />
    <CampoSelector
      :model-value="nivel.aprobadores"
      :etiqueta="`Nivel ${numero}: cuántos aprueban`"
      :opciones="OPCIONES_DE_APROBADORES"
      @update:model-value="emit('cambiar', { ...nivel, aprobadores: $event ?? 1 })"
    />
  </div>
</template>
