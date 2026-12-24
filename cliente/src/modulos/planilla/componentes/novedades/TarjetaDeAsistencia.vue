<script setup lang="ts">
import CasillaDeNumero from '@/modulos/core/componentes/CasillaDeNumero.vue';
import { computed } from 'vue';
import { errorDeLaCasilla } from '../../composables/dia/numeros-del-dia';
import { Lock } from 'lucide-vue-next';
import { marcasQueAplican } from '../../composables/novedades/cobro-por-dia';
import { textoDeExtrasRegistrados } from '../../composables/novedades/extras-registrados';
import type { FilaDeAsistencia } from '../../composables/novedades/edicion-de-asistencia';
import { NOMBRES_DE_MARCA, type Marca } from '../../composables/novedades/novedades-de-captura';
import EtiquetaDeCuadrilla from './EtiquetaDeCuadrilla.vue';

/** Una persona de la cuadrilla: tres botones grandes (día, medio día, faltó) y, aparte, horas extra y unidades. */
const fila = defineModel<FilaDeAsistencia>({ required: true });

const ESTILOS: Record<Marca, string> = {
  dia: 'bg-campo-700 text-white ring-campo-700',
  medio: 'bg-campo-200 text-campo-900 ring-campo-300 dark:bg-campo-800 dark:text-campo-100 dark:ring-campo-600',
  ausencia: 'bg-red-700 text-white ring-red-700',
};

const marcas = computed<Marca[]>(() => marcasQueAplican(fila.value.cobraPorDia));
const anotados = computed(() => textoDeExtrasRegistrados(fila.value.extrasRegistrados));

/** Tocar la marca elegida la quita: así se corrige un toque equivocado sin otro botón. */
function elegir(marca: Marca): void {
  fila.value.marca = fila.value.marca === marca ? null : marca;
}
</script>

<template>
  <article class="rounded-2xl bg-white p-3 ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700">
    <div class="mb-2 flex items-center justify-between gap-2">
      <h3 class="min-w-0 truncate font-medium">{{ fila.nombre }}</h3>
      <span
        v-if="fila.yaRegistrado"
        class="flex shrink-0 items-center gap-1 text-xs text-tierra-600 dark:text-tierra-300"
      >
        <Lock class="size-3.5" aria-hidden="true" />
        Ya anotado: {{ NOMBRES_DE_MARCA[fila.yaRegistrado].toLowerCase() }}
      </span>
    </div>
    <EtiquetaDeCuadrilla v-if="fila.jornadaDeCuadrillaId" :jornada-id="fila.jornadaDeCuadrillaId" />
    <p v-if="anotados" class="mb-2 text-xs text-tierra-600 dark:text-tierra-300">Ya anotado hoy: {{ anotados }}.</p>
    <p v-if="!fila.cobraPorDia && !fila.yaRegistrado" class="mb-2 text-xs text-tierra-600 dark:text-tierra-300">
      Tiene sueldo: ya se le pagan sus días. Marque solo si faltó.
    </p>
    <div v-if="!fila.yaRegistrado" class="space-y-2">
      <div
        class="grid gap-2"
        :class="marcas.length === 1 ? 'grid-cols-1' : 'grid-cols-3'"
        role="group"
        :aria-label="`Asistencia de ${fila.nombre}`"
      >
        <button
          v-for="marca in marcas"
          :key="marca"
          type="button"
          class="min-h-12 rounded-xl px-2 text-sm font-medium ring-1 ring-tierra-300 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:ring-tierra-600"
          :class="fila.marca === marca ? ESTILOS[marca] : 'bg-white dark:bg-tierra-900'"
          :aria-pressed="fila.marca === marca"
          @click="elegir(marca)"
        >
          {{ NOMBRES_DE_MARCA[marca] }}
        </button>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <label class="text-xs text-tierra-600 dark:text-tierra-300">
          Horas extra
          <CasillaDeNumero
            :valor="fila.extras.horas"
            etiqueta="Horas extra"
            :revisar="errorDeLaCasilla"
            class="mt-0.5 block min-h-11 w-full rounded-lg border border-tierra-300 bg-white p-2 text-base text-tierra-900 dark:border-tierra-600 dark:bg-tierra-900 dark:text-white"
            @escribir="fila.extras.horas = $event"
          />
        </label>
        <label class="text-xs text-tierra-600 dark:text-tierra-300">
          Unidades
          <CasillaDeNumero
            :valor="fila.extras.unidades"
            etiqueta="Unidades"
            :revisar="errorDeLaCasilla"
            class="mt-0.5 block min-h-11 w-full rounded-lg border border-tierra-300 bg-white p-2 text-base text-tierra-900 dark:border-tierra-600 dark:bg-tierra-900 dark:text-white"
            @escribir="fila.extras.unidades = $event"
          />
        </label>
      </div>
    </div>
  </article>
</template>
