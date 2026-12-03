<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeMedioDePago } from '../../composables/medios-de-pago/edicion-de-medio-de-pago';
import CamposDeMedioDePago from './CamposDeMedioDePago.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeMedioDePago>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar medio de pago' : 'Nuevo medio de pago'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-medio-de-pago" @submit.prevent="emit('guardar')">
      <CamposDeMedioDePago v-model="edicion" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-medio-de-pago" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
