<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeRubro } from '../../composables/rubros/edicion-de-rubro';
import CamposDeRubro from './CamposDeRubro.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeRubro>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar rubro' : 'Nuevo rubro'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-rubro" @submit.prevent="emit('guardar')">
      <CamposDeRubro v-model="edicion" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-rubro" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
