<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeConceptoDeCaja } from '../../composables/conceptos-de-caja/edicion-de-concepto-de-caja';
import CamposDeConceptoDeCaja from './CamposDeConceptoDeCaja.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeConceptoDeCaja>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar concepto de caja' : 'Nuevo concepto de caja'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-concepto-de-caja" @submit.prevent="emit('guardar')">
      <CamposDeConceptoDeCaja v-model="edicion" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-concepto-de-caja" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
