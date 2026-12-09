<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeDestino } from '../../composables/destinos/edicion-de-destino';
import CamposDeDestino from './CamposDeDestino.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeDestino>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar destino' : 'Nuevo destino'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-destino" @submit.prevent="emit('guardar')">
      <CamposDeDestino v-model="edicion" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-destino" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
