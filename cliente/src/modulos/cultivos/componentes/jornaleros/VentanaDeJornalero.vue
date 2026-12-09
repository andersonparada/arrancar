<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeJornalero } from '../../composables/jornaleros/edicion-de-jornalero';
import CamposDeJornalero from './CamposDeJornalero.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeJornalero>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar jornalero' : 'Nuevo jornalero'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-jornalero" @submit.prevent="emit('guardar')">
      <CamposDeJornalero v-model="edicion" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-jornalero" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
