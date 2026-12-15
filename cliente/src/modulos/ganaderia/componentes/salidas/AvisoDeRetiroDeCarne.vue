<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { ForzadoEscrito } from '../../composables/salidas/forzado-de-retiro';

/**
 * Se ve cuando el servidor dijo que hay animales en retiro de carne y quien guarda tiene el permiso de forzar: explica
 * el riesgo y pide el motivo, que queda en la auditoría.
 */
defineProps<{ mensaje: string; error?: string }>();
const edicion = defineModel<ForzadoEscrito>({ required: true });
</script>

<template>
  <div
    class="space-y-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
    role="alert"
  >
    <p>{{ mensaje }}</p>
    <p>
      La carne de un animal en retiro no debe llegar a una mesa. Si aun así sigue, escriba por qué: queda anotado con su
      nombre en la auditoría.
    </p>
    <CampoTexto
      v-model="edicion.motivoDeForzado"
      etiqueta="Motivo para seguir pese al retiro"
      multilinea
      requerido
      :longitud-maxima="300"
      ayuda="De 10 a 300 letras."
      :error="error"
    />
  </div>
</template>
