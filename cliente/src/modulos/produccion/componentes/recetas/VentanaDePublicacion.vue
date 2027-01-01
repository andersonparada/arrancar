<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';

defineProps<{
  abierta: boolean;
  nombre: string;
  alVender: boolean;
  enviando: boolean;
  error?: string;
  ayuda?: string | undefined;
}>();
const emit = defineEmits<{ guardar: []; cerrar: [] }>();
const vigenteDesde = defineModel<string>({ required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Poner en uso" @cerrar="emit('cerrar')">
    <p class="mb-4 text-sm">
      «{{ nombre }}» rige desde la fecha que elija. Lo ya hecho no cambia.
      <template v-if="alVender">Su producto deja de contarse en bodega.</template>
    </p>
    <CampoTexto
      :model-value="vigenteDesde"
      etiqueta="Desde cuándo"
      tipo="date"
      :error="error"
      :ayuda="ayuda"
      requerido
      @update:model-value="vigenteDesde = $event ?? ''"
    />
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase :cargando="enviando" @click="emit('guardar')">Poner en uso</BotonBase>
    </template>
  </VentanaModal>
</template>
