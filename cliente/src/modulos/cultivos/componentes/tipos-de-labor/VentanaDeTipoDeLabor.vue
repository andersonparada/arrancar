<script setup lang="ts">
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeTipoDeLabor } from '../../composables/tipos-de-labor/edicion-de-tipo-de-labor';
import CamposDeTipoDeLabor from './CamposDeTipoDeLabor.vue';

defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  referencias: Record<'rubroId', OpcionDeRegistro[]>;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeTipoDeLabor>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar tipo de labor' : 'Nuevo tipo de labor'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-tipo-de-labor" @submit.prevent="emit('guardar')">
      <CamposDeTipoDeLabor v-model="edicion" :errores="errores" :referencias="referencias" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-tipo-de-labor" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
