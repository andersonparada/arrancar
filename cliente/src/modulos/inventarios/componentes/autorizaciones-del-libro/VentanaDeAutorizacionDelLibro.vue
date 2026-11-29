<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAutorizacionDelLibro } from '../../composables/autorizaciones-del-libro/edicion-de-autorizacion-del-libro';
import CamposDeAutorizacionDelLibro from './CamposDeAutorizacionDelLibro.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAutorizacionDelLibro>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar autorización del libro' : 'Nueva autorización del libro'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-autorizacion-del-libro" @submit.prevent="emit('guardar')">
      <CamposDeAutorizacionDelLibro v-model="edicion" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-autorizacion-del-libro" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
