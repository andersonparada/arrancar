<script setup lang="ts">
import { useId } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeForma } from '../../composables/labores/edicion-de-forma';
import CamposDeForma from './CamposDeForma.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionDeForma | null>({ required: true });
const emit = defineEmits<{ guardar: []; cerrar: [] }>();
const formulario = useId();
</script>

<template>
  <VentanaModal
    :abierta="!!edicion"
    :titulo="edicion?.id ? 'Editar forma de pago' : 'Cómo se paga'"
    @cerrar="emit('cerrar')"
  >
    <form v-if="edicion" :id="formulario" @submit.prevent="emit('guardar')">
      <CamposDeForma v-model="edicion" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" :form="formulario" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
