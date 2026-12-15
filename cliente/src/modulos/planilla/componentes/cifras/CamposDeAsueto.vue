<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { APLICA_A_ASUETO, EFECTOS_DE_ASUETO, opcionesDe, SI_NO } from '../../composables/cifras/catalogo-de-cifras';
import type { CamposDeCifra } from '../../composables/cifras/edicion-de-cifra';
import CamposDeVigencia from './CamposDeVigencia.vue';

/** Un asueto que una ley agrega (rige solo ese día) o quita (un asueto fijo deja de pagarse desde esa fecha en adelante). */
const campos = defineModel<CamposDeCifra>({ required: true });
defineProps<{ errores: Record<string, string> }>();

const efectos = opcionesDe(EFECTOS_DE_ASUETO);
const alcances = opcionesDe(APLICA_A_ASUETO);
const duraciones = opcionesDe(SI_NO);
</script>

<template>
  <div class="space-y-4">
    <CampoSelector v-model="campos.efecto" etiqueta="Qué hace la ley" requerido :opciones="efectos" />
    <CampoTexto
      v-model="campos.nombre"
      etiqueta="Nombre del asueto"
      requerido
      :longitud-maxima="80"
      :error="errores.nombre"
    />
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <CampoSelector v-model="campos.aplicaA" etiqueta="A quiénes alcanza" requerido :opciones="alcances" />
      <CampoSelector v-model="campos.medioDia" etiqueta="Duración" requerido :opciones="duraciones" />
    </div>
    <CamposDeVigencia v-model="campos" :errores="errores" campo-de-fecha="fecha" etiqueta-de-fecha="Fecha del asueto" />
  </div>
</template>
