<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeTraslado } from '../../composables/traslados/edicion-de-traslado';

/** El encabezado de un traslado: cuándo, de qué bodega a cuál, quién lo lleva y una nota. */
defineProps<{
  errores: Record<string, string>;
  opcionesDeOrigen: OpcionDeRegistro[];
  opcionesDeDestino: OpcionDeRegistro[];
}>();
const edicion = defineModel<EdicionDeTraslado>({ required: true });
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
    <CampoTexto
      v-model="edicion.entregadoA"
      etiqueta="Lo lleva"
      ayuda="Quien se lleva la mercadería: firma la boleta."
      :longitud-maxima="150"
      :error="errores.entregadoA"
    />
    <CampoSelector
      v-model="edicion.bodegaId"
      etiqueta="Sale de la bodega"
      :opciones="opcionesDeOrigen"
      requerido
      :error="errores.bodegaId ?? errores.bodegaDeOrigenId"
    />
    <CampoSelector
      v-model="edicion.bodegaDeDestinoId"
      etiqueta="Va a la bodega"
      :opciones="opcionesDeDestino"
      requerido
      :error="errores.bodegaDeDestinoId"
    />
    <div class="sm:col-span-2">
      <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
    </div>
  </div>
</template>
