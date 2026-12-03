<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import { ORDEN_DE_FUNCIONES, TEXTOS_DE_FUNCIONES } from '../../composables/funciones/edicion-de-funciones';
import type { Funciones, NombreDeFuncion } from '../../servicios/tipos-de-funciones';

defineProps<{ funciones: Funciones; deshabilitado?: boolean }>();
const emit = defineEmits<{ cambiar: [nombre: NombreDeFuncion, encendida: boolean] }>();
</script>

<template>
  <ul class="grid gap-3 sm:grid-cols-2" aria-label="Funciones de la empresa">
    <li
      v-for="nombre in ORDEN_DE_FUNCIONES"
      :key="nombre"
      class="rounded-2xl border border-tierra-200 bg-white p-4 dark:border-tierra-700 dark:bg-tierra-900"
    >
      <CampoInterruptor
        :model-value="funciones[nombre]"
        :etiqueta="TEXTOS_DE_FUNCIONES[nombre].titulo"
        :descripcion="
          nombre === 'credito' && !funciones.cartera
            ? 'Para vender a crédito primero encienda la cartera de clientes.'
            : TEXTOS_DE_FUNCIONES[nombre].ayuda
        "
        :deshabilitado="deshabilitado || (nombre === 'credito' && !funciones.cartera)"
        @update:model-value="emit('cambiar', nombre, $event)"
      />
    </li>
  </ul>
</template>
