<script setup lang="ts">
import { Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { LineaDeLaEntrada, Posterior } from '../../composables/por-facturar/detalle-de-la-entrada';

/** Lo que llegó y lo que se le hizo después, cada cosa con su forma de deshacerla. */
defineProps<{ lineas: LineaDeLaEntrada[]; posteriores: Posterior[] }>();
const emit = defineEmits<{ deshacer: [posterior: Posterior] }>();

const PERMISOS = {
  liga: 'inventarios.entradas-por-facturar.ligar',
  baja: 'inventarios.entradas-por-facturar.dar-de-baja',
  devolucion: 'inventarios.recepciones.anular',
} as const;
const TEXTOS = { liga: 'Quitar la factura', baja: 'Deshacer', devolucion: 'Anular' } as const;
</script>

<template>
  <TarjetaBase>
    <h2 class="font-semibold">Productos</h2>
    <ul class="divide-y divide-tierra-100 dark:divide-tierra-800">
      <li v-for="linea in lineas" :key="linea.clave" class="py-2">
        <p class="font-medium">{{ linea.nombre }}</p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ linea.texto }}</p>
      </li>
    </ul>
  </TarjetaBase>
  <TarjetaBase v-if="posteriores.length">
    <h2 class="font-semibold">Qué se le hizo</h2>
    <ul class="divide-y divide-tierra-100 dark:divide-tierra-800">
      <li
        v-for="posterior in posteriores"
        :key="`${posterior.clase}-${posterior.id}`"
        class="flex flex-wrap items-center justify-between gap-2 py-2"
      >
        <div class="min-w-0">
          <p class="font-medium">{{ posterior.titulo }}</p>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ posterior.texto }}</p>
        </div>
        <span v-permiso="PERMISOS[posterior.clase]">
          <BotonBase variante="fantasma" pequeno :icono="Undo2" @click="emit('deshacer', posterior)">
            {{ TEXTOS[posterior.clase] }}
          </BotonBase>
        </span>
      </li>
    </ul>
  </TarjetaBase>
</template>
