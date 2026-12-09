<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeFierro } from '../../composables/fierros/edicion-de-fierro';
import CamposDeFierro from './CamposDeFierro.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeFierro>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar fierro' : 'Nuevo fierro'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-fierro" @submit.prevent="emit('guardar')">
      <CamposDeFierro v-model="edicion" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-fierro" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
