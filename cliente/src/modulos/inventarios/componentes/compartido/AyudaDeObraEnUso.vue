<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import {
  ayudasDeObraEnUso,
  TITULO_DE_OBRA_EN_USO,
  type RegistroSobreObra,
} from '../../composables/compartido/textos-de-obra-en-uso';

/** Qué hacer cuando el costo toca una obra que ya está en uso; solo con Activos fijos, con o sin Contabilidad. */
const props = defineProps<{ registro: RegistroSobreObra }>();
const sesion = usarSesion();
const ayudas = computed(() => ayudasDeObraEnUso(props.registro, sesion.moduloActivo('contabilidad')));
</script>

<template>
  <details v-if="sesion.moduloActivo('activos-fijos')" class="text-sm text-tierra-700 dark:text-tierra-200">
    <summary class="cursor-pointer font-medium">{{ TITULO_DE_OBRA_EN_USO }}</summary>
    <ul class="mt-2 list-disc space-y-1 pl-5">
      <li v-for="ayuda in ayudas" :key="ayuda">{{ ayuda }}</li>
    </ul>
  </details>
</template>
