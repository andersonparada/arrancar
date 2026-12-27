<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeAplicacion } from '../../composables/sanidad/edicion-de-aplicacion';

/** Los días de retiro de la etiqueta; fuera de bovinos y búfalos hay que escribirlos. */
defineProps<{ errores: Record<string, string>; conEtiqueta?: boolean }>();
const edicion = defineModel<EdicionDeAplicacion>({ required: true });
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoTexto
      v-model="edicion.diasDeRetiroDeLeche"
      etiqueta="Días de retiro de leche"
      modo-de-entrada="numeric"
      :ayuda="
        conEtiqueta
          ? 'En ovejas, cabras, caballos, burros y mulas escriba los que dice la etiqueta.'
          : 'Vacío: los del producto. Si la etiqueta dice otra cosa, escríbala.'
      "
      :error="errores.diasDeRetiroDeLeche"
    />
    <CampoTexto
      v-model="edicion.diasDeRetiroDeCarne"
      etiqueta="Días de retiro de carne"
      modo-de-entrada="numeric"
      :error="errores.diasDeRetiroDeCarne"
    />
  </div>
</template>
