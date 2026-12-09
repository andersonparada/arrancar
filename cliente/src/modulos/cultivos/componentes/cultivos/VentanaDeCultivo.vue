<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeCultivo } from '../../composables/cultivos/edicion-de-cultivo';
import CamposDeCultivo from './CamposDeCultivo.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeCultivo>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar cultivo' : 'Nuevo cultivo'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-cultivo" @submit.prevent="emit('guardar')">
      <CamposDeCultivo v-model="edicion" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-cultivo" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
