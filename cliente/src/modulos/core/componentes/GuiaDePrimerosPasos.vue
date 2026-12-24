<script setup lang="ts">
import { computed, useId } from 'vue';
import type { GrupoDeLaGuia, PasoVisible } from '../ayuda/juntar-pasos';
import PasoDeLaGuia from './PasoDeLaGuia.vue';

/**
 * La tarjeta «Ponga en marcha su empresa» de Inicio: un bloque por grupo, con su avance. Solo presenta: avisa lo que la persona decide (ocultar, omitir, volver a mostrar, ver los grupos nuevos).
 */
const props = defineProps<{
  grupos: GrupoDeLaGuia[];
  nuevos: string[];
  avisos?: PasoVisible[];
}>();
defineEmits<{ ocultar: [grupo: string]; omitir: [paso: string]; reanudar: [paso: string]; verNuevos: [] }>();

const id = useId();
const hayAvisos = computed(() => (props.avisos ?? []).length > 0);
/** El título del bloque: el de la guía si se ve alguno de sus grupos; si no, el de los avisos. */
const titulo = computed(() => (props.grupos.length || props.nuevos.length ? `${id}-titulo` : `${id}-avisos`));
const boton =
  'rounded-lg px-2.5 py-1.5 text-sm font-medium text-campo-800 underline underline-offset-2 hover:bg-campo-50 dark:text-campo-300 dark:hover:bg-tierra-700';
</script>

<template>
  <section
    class="mb-8 rounded-2xl bg-white p-4 ring-1 ring-campo-200 sm:p-5 dark:bg-tierra-800/60 dark:ring-tierra-700"
    :aria-labelledby="titulo"
  >
    <div
      v-if="hayAvisos"
      class="mb-4 rounded-xl bg-trigo-50 p-3 ring-1 ring-trigo-200 dark:bg-tierra-900 dark:ring-trigo-700"
    >
      <h2 v-if="!grupos.length && !nuevos.length" :id="`${id}-avisos`" class="sr-only">Avisos de su empresa</h2>
      <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <PasoDeLaGuia v-for="aviso in avisos" :key="aviso.clave" :paso="aviso" />
      </ul>
    </div>

    <div v-if="grupos.length">
      <h2 :id="`${id}-titulo`" class="text-lg font-semibold">Ponga en marcha su empresa</h2>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Siga estos pasos en orden; se marcan solos cuando los completa.
      </p>
    </div>

    <div v-for="grupo in grupos" :key="grupo.clave" class="mt-4">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 class="font-semibold">{{ grupo.titulo }}</h3>
        <p v-if="grupo.total" class="text-sm text-tierra-600 dark:text-tierra-300">
          {{ grupo.listos }} de {{ grupo.total }} listos
        </p>
        <button type="button" :class="[boton, 'ml-auto']" @click="$emit('ocultar', grupo.clave)">Ocultar</button>
      </div>
      <div
        v-if="grupo.total"
        class="mt-2 h-2 overflow-hidden rounded-full bg-tierra-200 dark:bg-tierra-700"
        role="progressbar"
        :aria-valuenow="grupo.listos"
        aria-valuemin="0"
        :aria-valuemax="grupo.total"
        :aria-label="`${grupo.titulo}: ${grupo.listos} de ${grupo.total} pasos listos`"
      >
        <div
          class="h-full bg-campo-700 dark:bg-campo-500"
          :style="{ width: `${(grupo.listos / grupo.total) * 100}%` }"
        />
      </div>
      <ul class="mt-1 divide-y divide-tierra-200 dark:divide-tierra-700">
        <PasoDeLaGuia
          v-for="paso in grupo.pasos"
          :key="paso.clave"
          :paso="paso"
          @omitir="$emit('omitir', paso.clave)"
          @reanudar="$emit('reanudar', paso.clave)"
        />
      </ul>
    </div>

    <div v-if="nuevos.length" class="flex flex-wrap items-center gap-2" :class="{ 'mt-4': grupos.length }">
      <p :id="grupos.length ? undefined : `${id}-titulo`" class="text-sm font-medium">
        Hay pasos nuevos: {{ nuevos.join(', ') }}.
      </p>
      <button type="button" :class="boton" @click="$emit('verNuevos')">Ver</button>
    </div>
  </section>
</template>
