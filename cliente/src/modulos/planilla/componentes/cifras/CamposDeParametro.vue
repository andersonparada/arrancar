<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeClaves, unidadDeClave } from '../../composables/cifras/catalogo-de-cifras';
import type { CamposDeCifra } from '../../composables/cifras/edicion-de-cifra';
import CamposDeVigencia from './CamposDeVigencia.vue';

/** Una cifra de la ley: cuál es y su valor. */
const campos = defineModel<CamposDeCifra>({ required: true });
defineProps<{ errores: Record<string, string> }>();

const opciones = opcionesDeClaves();
const AYUDAS = {
  porcentaje: 'En porcentaje: escriba 4.83 para 4.83 %.',
  dinero: 'En quetzales, por ejemplo 250.00.',
  horas: 'En horas, por ejemplo 12.',
  dias: 'En días, por ejemplo 15.',
  meses: 'En meses, por ejemplo 12.',
} as const;
const ayuda = computed(() => (campos.value.clave ? AYUDAS[unidadDeClave(campos.value.clave)] : undefined));
</script>

<template>
  <div class="space-y-4">
    <CampoSelector v-model="campos.clave" etiqueta="Cifra" requerido :opciones="opciones" :error="errores.clave" />
    <CampoTexto
      v-model="campos.valor"
      etiqueta="Valor"
      requerido
      modo-de-entrada="decimal"
      sin-correccion
      :ayuda="ayuda"
      :error="errores.valor"
    />
    <CamposDeVigencia v-model="campos" :errores="errores" />
  </div>
</template>
