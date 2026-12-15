<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { CIRCUNSCRIPCIONES, DEPARTAMENTOS, opcionesDe } from '../../composables/cifras/catalogo-de-cifras';
import type { CamposDeCifra } from '../../composables/cifras/edicion-de-cifra';
import CamposDeVigencia from './CamposDeVigencia.vue';

/** En qué circunscripción queda un departamento. */
const campos = defineModel<CamposDeCifra>({ required: true });
defineProps<{ errores: Record<string, string> }>();

const departamentos = opcionesDe(DEPARTAMENTOS);
const circunscripciones = opcionesDe(CIRCUNSCRIPCIONES);
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-model="campos.departamentoCodigo"
      etiqueta="Departamento"
      requerido
      :opciones="departamentos"
      :error="errores.departamentoCodigo"
    />
    <CampoSelector
      v-model="campos.circunscripcion"
      etiqueta="Circunscripción"
      requerido
      :opciones="circunscripciones"
      :error="errores.circunscripcion"
    />
    <CamposDeVigencia v-model="campos" :errores="errores" />
  </div>
</template>
