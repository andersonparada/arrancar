<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { ACTIVIDADES, CIRCUNSCRIPCIONES, opcionesDe } from '../../composables/cifras/catalogo-de-cifras';
import type { CamposDeCifra } from '../../composables/cifras/edicion-de-cifra';
import CamposDeVigencia from './CamposDeVigencia.vue';

/** Un salario mínimo: actividad, circunscripción, y lo que paga por día y por mes tal como lo publica el acuerdo. */
const campos = defineModel<CamposDeCifra>({ required: true });
defineProps<{ errores: Record<string, string> }>();

const actividades = opcionesDe(ACTIVIDADES);
const circunscripciones = opcionesDe(CIRCUNSCRIPCIONES);
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-model="campos.actividad"
      etiqueta="Actividad"
      requerido
      :opciones="actividades"
      :error="errores.actividad"
    />
    <CampoSelector
      v-model="campos.circunscripcion"
      etiqueta="Circunscripción"
      requerido
      :opciones="circunscripciones"
      :error="errores.circunscripcion"
    />
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="campos.diario"
        etiqueta="Por día (Q)"
        requerido
        modo-de-entrada="decimal"
        sin-correccion
        :error="errores.diario"
      />
      <CampoTexto
        v-model="campos.mensual"
        etiqueta="Por mes (Q)"
        requerido
        modo-de-entrada="decimal"
        sin-correccion
        ayuda="Escríbalo como lo publica el acuerdo, no lo calcule."
        :error="errores.mensual"
      />
    </div>
    <CamposDeVigencia v-model="campos" :errores="errores" />
  </div>
</template>
