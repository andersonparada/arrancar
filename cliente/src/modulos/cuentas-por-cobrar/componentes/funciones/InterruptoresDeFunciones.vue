<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import {
  descripcionDe,
  funcionesOfrecidas,
  noSePuedeEncender,
  TEXTOS_DE_FUNCIONES,
  type ModulosDeLasFunciones,
} from '../../composables/funciones/edicion-de-funciones';
import type { Funciones, NombreDeFuncion } from '../../servicios/tipos-de-funciones';

defineProps<{ funciones: Funciones; deshabilitado?: boolean; modulos: ModulosDeLasFunciones }>();
const emit = defineEmits<{ cambiar: [nombre: NombreDeFuncion, encendida: boolean] }>();
</script>

<template>
  <ul class="grid gap-3 sm:grid-cols-2" aria-label="Funciones de la empresa">
    <li
      v-for="nombre in funcionesOfrecidas(funciones, modulos)"
      :key="nombre"
      class="rounded-2xl border border-tierra-200 bg-white p-4 dark:border-tierra-700 dark:bg-tierra-900"
    >
      <CampoInterruptor
        :model-value="funciones[nombre]"
        :etiqueta="TEXTOS_DE_FUNCIONES[nombre].titulo"
        :descripcion="descripcionDe(nombre, funciones)"
        :deshabilitado="deshabilitado || noSePuedeEncender(nombre, funciones)"
        @update:model-value="emit('cambiar', nombre, $event)"
      />
    </li>
  </ul>
</template>
