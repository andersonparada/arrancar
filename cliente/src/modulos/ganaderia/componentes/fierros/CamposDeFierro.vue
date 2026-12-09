<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeFierro } from '../../composables/fierros/edicion-de-fierro';

/** Los campos del fierro; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeFierro>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoTexto v-model="edicion.numeroDeRegistro" etiqueta="Numero de registro" :error="errores.numeroDeRegistro" />
    <CampoTexto
      v-model="edicion.fechaDeRegistro"
      etiqueta="Fecha de registro"
      tipo="date"
      :error="errores.fechaDeRegistro"
    />
    <CampoTexto v-model="edicion.registradoEn" etiqueta="Registrado en" :error="errores.registradoEn" />
    <CampoTexto v-model="edicion.titular" etiqueta="Titular" :error="errores.titular" />
    <CampoInterruptor v-model="edicion.activo" etiqueta="Activo" />
  </div>
</template>
