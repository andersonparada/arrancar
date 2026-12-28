<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeInstalacion } from '../../composables/instalaciones/edicion-de-instalacion';
import CamposDeInstalacion from './CamposDeInstalacion.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean; fincas: OpcionDeRegistro[] }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeInstalacion>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar instalación' : 'Nueva instalación'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-instalacion" @submit.prevent="emit('guardar')">
      <CamposDeInstalacion v-model="edicion" :errores="errores" :fincas="fincas" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-instalacion" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
