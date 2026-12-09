<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeRaza } from '../../composables/razas/edicion-de-raza';
import CamposDeRaza from './CamposDeRaza.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeRaza>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="edicion.id ? 'Editar raza' : 'Nueva raza'" @cerrar="emit('cerrar')">
    <form id="form-raza" @submit.prevent="emit('guardar')">
      <CamposDeRaza v-model="edicion" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-raza" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
