<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeJornalero } from '../../composables/jornaleros/edicion-de-jornalero';

/** Los campos del jornalero; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeJornalero>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoTexto v-model="edicion.dpi" etiqueta="Dpi" sin-correccion :error="errores.dpi" />
    <CampoInterruptor v-model="edicion.afiliadoIgss" etiqueta="Afiliado al IGSS" />
    <CampoTexto
      v-if="edicion.afiliadoIgss"
      v-model="edicion.numeroDeAfiliacion"
      etiqueta="Número de afiliación"
      :error="errores.numeroDeAfiliacion"
    />
    <CampoInterruptor v-model="edicion.activo" etiqueta="Activo" />
  </div>
</template>
