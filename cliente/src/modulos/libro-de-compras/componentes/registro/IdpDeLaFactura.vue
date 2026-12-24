<script setup lang="ts">
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import type { LineaEnEdicion } from '../../composables/documentos/lineas-del-documento';

/** En una línea de combustible: usar el IDP que dice la factura en vez de calcularlo de los galones. */
defineProps<{ errores: Record<string, string> }>();
const linea = defineModel<LineaEnEdicion>({ required: true });
</script>

<template>
  <div class="space-y-3 @md:col-span-2 @3xl:col-span-4">
    <CampoInterruptor
      v-model="linea.escribeIdp"
      etiqueta="Escribir el IDP que dice la factura"
      descripcion="Úselo si no sabe los galones o la tasa. Si da los galones también, le avisamos si no cuadran."
    />
    <CampoNumero
      v-if="linea.escribeIdp"
      v-model="linea.idpEscrito"
      :revisar="errorDeMonto"
      class="sm:max-w-xs"
      paso="any"
      etiqueta="IDP de la factura (Q)"
      requerido
      ayuda="Está incluido en el total de la línea."
      :error="errores.idpEscrito"
    />
  </div>
</template>
