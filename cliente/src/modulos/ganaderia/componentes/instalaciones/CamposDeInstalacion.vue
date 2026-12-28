<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { OPCIONES_DE_TIPO } from '../../composables/instalaciones/edicion-de-instalacion';
import type { EdicionDeInstalacion } from '../../composables/instalaciones/edicion-de-instalacion';

/** Los campos de la instalación. */
defineProps<{ errores: Record<string, string>; fincas: OpcionDeRegistro[] }>();
const edicion = defineModel<EdicionDeInstalacion>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-model="edicion.localidadId"
      etiqueta="Finca"
      :opciones="fincas"
      requerido
      :error="errores.localidadId"
    />
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoSelector
      v-model="edicion.tipo"
      etiqueta="Tipo"
      :opciones="opcionesDeLista(OPCIONES_DE_TIPO, false)"
      requerido
      :error="errores.tipo"
    />
    <CampoNumero
      v-model="edicion.capacidad"
      etiqueta="Capacidad (cabezas)"
      ayuda="Opcional. Si la anota, se avisa cuando hay más cabezas; no lo impide."
      :error="errores.capacidad"
    />
    <CampoInterruptor v-model="edicion.activo" etiqueta="Activa" />
  </div>
</template>
