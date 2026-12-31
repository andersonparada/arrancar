<script setup lang="ts">
import TablaDesplazable from '@/modulos/core/componentes/TablaDesplazable.vue';
import type { Fila, Seccion } from '../../composables/presupuestos/filas';
import { mesCorto } from '../../composables/presupuestos/meses';
import type { Renglon } from '../../servicios/presupuestos.api';
import SeccionDeLaCuadricula from './SeccionDeLaCuadricula.vue';

/** En la computadora, los meses en columnas; la primera queda fija al desplazarse. */
defineProps<{ secciones: Seccion[]; meses: string[]; editable: boolean; cambiable: boolean }>();
const emit = defineEmits<{
  escribir: [fila: Fila, mes: string, texto: string];
  cambiarRenglon: [renglon: Renglon];
  cambiar: [fila: Fila];
  quitar: [fila: Fila];
}>();
</script>

<template>
  <TablaDesplazable etiqueta="Presupuesto por mes">
    <table class="w-full">
      <thead class="text-xs text-tierra-500">
        <tr>
          <th scope="col" class="sticky left-0 z-10 bg-white px-3 py-2 text-left dark:bg-tierra-900">Rubro</th>
          <th v-for="mes in meses" :key="mes" scope="col" class="px-3 py-2 text-right">{{ mesCorto(mes) }}</th>
          <th scope="col" class="px-3 py-2 text-right">Total</th>
        </tr>
      </thead>
      <SeccionDeLaCuadricula
        v-for="seccion in secciones"
        :key="seccion.mide"
        :seccion="seccion"
        :meses="meses"
        :editable="editable"
        :cambiable="cambiable"
        @escribir="(fila, mes, texto) => emit('escribir', fila, mes, texto)"
        @cambiar-renglon="emit('cambiarRenglon', $event)"
        @cambiar="emit('cambiar', $event)"
        @quitar="emit('quitar', $event)"
      />
    </table>
  </TablaDesplazable>
</template>
