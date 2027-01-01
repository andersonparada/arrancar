<script setup lang="ts">
import { computed } from 'vue';
import {
  columnasDeTarjeta,
  esNumerica,
  formatearCeldaDeCartera,
  type FilaDeCartera,
  type TablaDeCartera,
} from '../../composables/reportes-de-cartera/tabla-de-cartera';
import CeldaDeCartera from './CeldaDeCartera.vue';

/** El reporte como tarjetas para el celular: la primera columna (o el concepto del total) es el título. */
const props = defineProps<{ tabla: TablaDeCartera; titulo: string }>();
const columnas = computed(() => columnasDeTarjeta(props.tabla));
const principal = computed(() => columnas.value[0]);
const resto = computed(() => columnas.value.slice(1));
const conValor = (fila: FilaDeCartera) =>
  resto.value.filter(({ clave }) => fila.celdas[clave] !== null && fila.celdas[clave] !== undefined);
</script>

<template>
  <div class="space-y-4 sm:hidden print:hidden">
    <section v-for="(seccion, indice) in tabla.secciones" :key="indice" :aria-label="seccion.titulo ?? titulo">
      <h2 v-if="seccion.titulo" class="mb-2 text-sm font-semibold text-tierra-800 dark:text-tierra-100">
        {{ seccion.titulo }}
      </h2>
      <ul class="space-y-2">
        <li
          v-for="(fila, posicion) in seccion.filas"
          :key="posicion"
          class="rounded-xl p-3 ring-1"
          :class="
            fila.esTotal
              ? 'bg-tierra-50 font-semibold ring-tierra-300 dark:bg-tierra-800 dark:ring-tierra-600'
              : 'bg-white ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700'
          "
        >
          <p v-if="principal" class="mb-1 break-words font-medium">
            {{ formatearCeldaDeCartera(fila.celdas[principal.clave], principal, fila.esTotal) }}
          </p>
          <dl class="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
            <template v-for="columna in conValor(fila)" :key="columna.clave">
              <dt class="text-tierra-500 dark:text-tierra-300">{{ columna.titulo }}</dt>
              <dd class="break-words" :class="esNumerica(columna) ? 'text-right tabular-nums' : ''">
                <CeldaDeCartera :celda="fila.celdas[columna.clave]" :columna="columna" :es-total="fila.esTotal" />
              </dd>
            </template>
          </dl>
        </li>
      </ul>
    </section>
  </div>
</template>
