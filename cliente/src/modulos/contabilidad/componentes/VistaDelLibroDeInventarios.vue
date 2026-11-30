<script setup lang="ts">
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { LibroDeInventarios } from '../servicios/estados.api';
import InventarioDelLibro from './InventarioDelLibro.vue';

defineProps<{ estado: LibroDeInventarios }>();
</script>

<template>
  <InventarioDelLibro
    v-if="estado.inventarioInicial"
    titulo="Inventario inicial"
    :inventario="estado.inventarioInicial"
  />
  <p v-else-if="estado.fechaDeInicio" class="mb-4 text-sm text-tierra-600 dark:text-tierra-300">
    El inventario inicial solo va en el ejercicio en que empezó la contabilidad ({{
      formatearFecha(estado.fechaDeInicio)
    }}).
  </p>
  <InventarioDelLibro titulo="Balance detallado" :inventario="estado.balanceDetallado" />
</template>
