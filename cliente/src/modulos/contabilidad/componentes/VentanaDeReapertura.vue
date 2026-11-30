<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';

/** Reabrir el último mes cerrado: dice qué se deshace y pide el motivo, que queda en la auditoría. */
defineProps<{
  abierta: boolean;
  titulo: string;
  resumen: string;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const motivo = defineModel<string>('motivo', { required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-reapertura" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">{{ resumen }}</p>
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        contar
        :longitud-maxima="500"
        ayuda="Por qué se reabre; queda registrado en la auditoría."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-reapertura" variante="peligro" :cargando="enviando">Reabrir</BotonBase>
    </template>
  </VentanaModal>
</template>
