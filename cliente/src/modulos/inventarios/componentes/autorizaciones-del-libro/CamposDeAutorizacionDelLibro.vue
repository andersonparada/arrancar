<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeAutorizacionDelLibro } from '../../composables/autorizaciones-del-libro/edicion-de-autorizacion-del-libro';

/** Los campos de la autorización del libro; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeAutorizacionDelLibro>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-model="edicion.numeroDeAutorizacion"
      etiqueta="Número de autorización"
      requerido
      :error="errores.numeroDeAutorizacion"
    />
    <CampoTexto
      v-model="edicion.fechaDeAutorizacion"
      etiqueta="Fecha de autorización"
      tipo="date"
      requerido
      :error="errores.fechaDeAutorizacion"
    />
    <CampoTexto
      v-model="edicion.folioDesde"
      etiqueta="Folio inicial"
      tipo="number"
      requerido
      :error="errores.folioDesde"
    />
    <CampoTexto
      v-model="edicion.folioHasta"
      etiqueta="Folio final"
      tipo="number"
      requerido
      :error="errores.folioHasta"
    />
  </div>
</template>
