<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeAjuste } from '../../composables/ajustes/edicion-de-ajuste';

/** El encabezado de un ajuste: cuándo se descubrió la diferencia y en qué bodega. */
defineProps<{ errores: Record<string, string>; opcionesDeBodegas: OpcionDeRegistro[] }>();
const edicion = defineModel<EdicionDeAjuste>({ required: true });
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
    <CampoSelector
      v-model="edicion.bodegaId"
      etiqueta="Bodega"
      :opciones="opcionesDeBodegas"
      requerido
      :error="errores.bodegaId"
    />
    <div class="sm:col-span-2">
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="500"
        :error="errores.observaciones"
      />
    </div>
  </div>
</template>
