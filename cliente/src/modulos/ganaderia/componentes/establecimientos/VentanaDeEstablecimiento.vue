<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeEstablecimiento } from '../../composables/establecimientos/edicion-de-establecimiento';
import CamposDeEstablecimiento from './CamposDeEstablecimiento.vue';

defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  fincas: OpcionDeRegistro[];
  terceros: OpcionDeRegistro[];
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeEstablecimiento>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar establecimiento' : 'Nuevo establecimiento'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-establecimiento" @submit.prevent="emit('guardar')">
      <CamposDeEstablecimiento v-model="edicion" :errores="errores" :fincas="fincas" :terceros="terceros" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-establecimiento" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
