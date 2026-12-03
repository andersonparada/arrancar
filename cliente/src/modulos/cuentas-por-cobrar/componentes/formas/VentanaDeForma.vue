<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeForma } from '../../composables/formas/edicion-de-forma';
import type { ItemMarcable } from '../../composables/formas/opciones-de-forma';
import CamposDeForma from './CamposDeForma.vue';

defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  cajas: ItemMarcable[] | null;
  usuarios: ItemMarcable[] | null;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeForma>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar forma de venta' : 'Nueva forma de venta'"
    ancha
    @cerrar="emit('cerrar')"
  >
    <form id="form-forma-de-venta" @submit.prevent="emit('guardar')">
      <CamposDeForma v-model="edicion" :errores="errores" :cajas="cajas" :usuarios="usuarios" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-forma-de-venta" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
