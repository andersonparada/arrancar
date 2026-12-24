<script setup lang="ts">
import type { FormularioDeAlta } from '../../composables/plataforma/alta-de-cuenta';
import CampoTexto from '../CampoTexto.vue';

/** Solo el dueño puede devolver dinero sin otra persona: soporte contesta aquí, sin respuesta por omisión. */
defineProps<{ errores: Record<string, string> }>();
const alta = defineModel<FormularioDeAlta>({ required: true });
const RESPUESTAS = [
  { valor: true, texto: 'Sí' },
  { valor: false, texto: 'No' },
];
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="mb-2 text-sm font-semibold">¿Esta persona es el dueño o representante legal?</legend>
    <label v-for="respuesta in RESPUESTAS" :key="respuesta.texto" class="mr-6 inline-flex items-center gap-2 text-sm">
      <input
        v-model="alta.esElDueno"
        type="radio"
        name="es-el-dueno"
        :value="respuesta.valor"
        class="accent-campo-700"
      />
      {{ respuesta.texto }}
    </label>
    <p v-if="errores.propietarioEsElDueno" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ errores.propietarioEsElDueno }}
    </p>
    <CampoTexto
      v-if="alta.esElDueno"
      v-model="alta.motivoDeDueno"
      etiqueta="Quién lo pidió y con qué se comprobó"
      ayuda="Por ejemplo: patente de comercio o nombramiento del representante legal."
      :error="errores.motivoDeDueno"
    />
  </fieldset>
</template>
