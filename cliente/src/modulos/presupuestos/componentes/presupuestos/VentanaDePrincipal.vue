<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';

defineProps<{ abierta: boolean; esPrincipal: boolean; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const motivo = defineModel<string>('motivo', { required: true });
</script>

<template>
  <VentanaModal
    :abierta="abierta"
    :titulo="esPrincipal ? 'Dejar de ser el principal' : 'Usar como principal'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-principal" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">
        El principal es el que responde por sus meses cuando hay más de un presupuesto en uso. Solo puede haber uno por
        mes.
      </p>
      <CampoTexto v-model="motivo" etiqueta="Motivo" requerido :longitud-maxima="300" :error="errores.motivo" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-principal" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
