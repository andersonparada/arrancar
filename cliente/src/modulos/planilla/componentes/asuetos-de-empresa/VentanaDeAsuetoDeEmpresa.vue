<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeAsuetoDeEmpresa } from '../../composables/asuetos-de-empresa/edicion-de-asueto-de-empresa';
import { VENTANAS_PLANILLA } from '../../textos';
import CamposDeAsuetoDeEmpresa from './CamposDeAsuetoDeEmpresa.vue';

defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  localidades: OpcionDeRegistro[];
  puedeElegirLocalidad: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAsuetoDeEmpresa>({ required: true });
const ventana = VENTANAS_PLANILLA.asuetosDeEmpresa;
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? ventana.editar : ventana.nuevo"
    @cerrar="emit('cerrar')"
  >
    <form id="form-asueto-de-empresa" @submit.prevent="emit('guardar')">
      <CamposDeAsuetoDeEmpresa
        v-model="edicion"
        :errores="errores"
        :localidades="localidades"
        :puede-elegir-localidad="puedeElegirLocalidad"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-asueto-de-empresa" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
