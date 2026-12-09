<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeAnimal } from '../../composables/animales/edicion-de-animal';
import { NOMBRES_DE_PROPIEDAD } from '../../composables/animales/textos-de-animales';

/** De quién es el animal y qué fierro lleva; se piden al dar de alta, y después cambian desde la ficha. */
defineProps<{ errores: Record<string, string>; terceros: OpcionDeRegistro[]; fierros: OpcionDeRegistro[] }>();
const edicion = defineModel<EdicionDeAnimal>({ required: true });
</script>

<template>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <CampoSelector
      v-model="edicion.propiedad"
      etiqueta="Propiedad"
      :opciones="opcionesDeLista(NOMBRES_DE_PROPIEDAD, false)"
      requerido
      :error="errores.propiedad"
    />
    <template v-if="edicion.propiedad !== 'propio'">
      <CampoSelector
        v-if="terceros.length > 1"
        v-model="edicion.propietarioId"
        etiqueta="Propietario (de sus terceros)"
        :opciones="terceros"
        :error="errores.propietarioId"
      />
      <CampoTexto
        v-if="!edicion.propietarioId"
        v-model="edicion.propietario"
        etiqueta="Propietario (nombre)"
        ayuda="De quién es el animal, si no está en sus terceros."
        requerido
        :longitud-maxima="150"
        :error="errores.propietario"
      />
      <CampoTexto
        v-if="edicion.propiedad === 'en_sociedad'"
        v-model="edicion.porcentajePropio"
        etiqueta="Parte de la empresa (%)"
        ayuda="Entre 0.01 y 99.99."
        modo-de-entrada="decimal"
        requerido
        :error="errores.porcentajePropio"
      />
    </template>
    <CampoSelector
      v-if="fierros.length > 1"
      v-model="edicion.fierroId"
      etiqueta="Fierro"
      :opciones="fierros"
      :error="errores.fierroId"
    />
    <CampoTexto
      v-if="!edicion.fierroId"
      v-model="edicion.fierroAjeno"
      etiqueta="Fierro ajeno"
      ayuda="Si lleva el fierro de otra finca, escríbalo."
      :longitud-maxima="80"
      :error="errores.fierroAjeno"
    />
  </div>
</template>
