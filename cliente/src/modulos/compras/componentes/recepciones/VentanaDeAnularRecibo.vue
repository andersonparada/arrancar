<script setup lang="ts">
import { ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';

const props = defineProps<{ abierta: boolean; enviando: boolean; error?: string }>();
const emit = defineEmits<{ guardar: [motivo: string]; cerrar: [] }>();
const motivo = ref('');

watch(
  () => props.abierta,
  () => (motivo.value = ''),
);
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Anular el recibo" @cerrar="emit('cerrar')">
    <form id="anular-recibo" class="flex flex-col gap-3" @submit.prevent="emit('guardar', motivo)">
      <p class="text-sm">Se vuelve a esperar lo que se anotó, y sale de la bodega lo que había entrado.</p>
      <CampoTexto v-model="motivo" etiqueta="Motivo" requerido :longitud-maxima="300" :error="error" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Volver</BotonBase>
      <BotonBase
        variante="peligro"
        tipo="submit"
        form="anular-recibo"
        :cargando="enviando"
        :deshabilitado="!motivo.trim()"
      >
        Anular el recibo
      </BotonBase>
    </template>
  </VentanaModal>
</template>
