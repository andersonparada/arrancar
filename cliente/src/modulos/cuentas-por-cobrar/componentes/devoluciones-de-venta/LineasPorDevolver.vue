<script setup lang="ts">
import { Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { lineasVisibles } from '../../composables/devoluciones-de-venta/cuentas-de-devolucion';
import type { EdicionDeLaDevolucion } from '../../composables/devoluciones-de-venta/edicion-de-devolucion-de-venta';
import type { DatosParaDevolver } from '../../servicios/devoluciones-de-venta.api';
import LineaPorDevolver from './LineaPorDevolver.vue';

/** Qué vuelve: una fila por producto vendido, con lo que queda por devolver y lo que vale lo escrito. */
defineProps<{ datos: DatosParaDevolver; errores: Record<string, string> }>();
defineEmits<{ todo: [] }>();
const edicion = defineModel<EdicionDeLaDevolucion>({ required: true });
</script>

<template>
  <TarjetaBase class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="font-semibold">Qué vuelve</h2>
      <BotonBase variante="secundario" :icono="Undo2" @click="$emit('todo')">Vuelve todo</BotonBase>
    </div>
    <p v-if="errores.lineas" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.lineas }}</p>
    <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="linea in lineasVisibles(datos)" :key="linea.lineaId" class="py-3 first:pt-0 last:pb-0">
        <LineaPorDevolver v-model="edicion" :datos="datos" :linea="linea" :errores="errores" />
      </li>
    </ul>
  </TarjetaBase>
</template>
