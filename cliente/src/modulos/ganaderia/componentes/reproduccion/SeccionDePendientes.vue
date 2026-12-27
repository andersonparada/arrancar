<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { FilaDePendiente } from '../../composables/reproduccion/filas-de-pendientes';

/**
 * Una lista de Pendientes: su título con la cantidad, lo que hay que hacer y, por fila, el animal (con su ficha) y los
 * botones de la acción que lo resuelve (slot `acciones`).
 */
defineProps<{ titulo: string; ayuda: string; filas: FilaDePendiente[]; vacio: string }>();
const sesion = usarSesion();
</script>

<template>
  <TarjetaBase>
    <div class="mb-1 flex flex-wrap items-center gap-2">
      <h2 class="font-semibold">{{ titulo }}</h2>
      <InsigniaBase :tono="filas.length ? 'trigo' : 'campo'">{{ filas.length }}</InsigniaBase>
    </div>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ ayuda }}</p>
    <p v-if="!filas.length" class="mt-3 text-sm text-campo-800 dark:text-campo-300" role="status">{{ vacio }}</p>
    <ul v-else class="mt-2 divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="fila in filas" :key="fila.animalId" class="flex flex-wrap items-center justify-between gap-2 py-2.5">
        <div class="min-w-0">
          <RouterLink
            v-if="sesion.puede('ganaderia.animales.ver')"
            :to="
              fila.loteId
                ? { name: 'ganaderia.lotes.ficha', params: { loteId: fila.loteId } }
                : { name: 'ganaderia.animales.ficha', params: { animalId: fila.animalId } }
            "
            class="font-medium text-campo-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-campo-600 dark:text-campo-300"
          >
            {{ fila.rotulo }}
          </RouterLink>
          <p v-else class="font-medium">{{ fila.rotulo }}</p>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ fila.detalle }}</p>
        </div>
        <div class="flex shrink-0 flex-wrap gap-2">
          <slot name="acciones" :fila="fila" />
        </div>
      </li>
    </ul>
  </TarjetaBase>
</template>
