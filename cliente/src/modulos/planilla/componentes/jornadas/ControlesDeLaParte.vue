<script setup lang="ts">
import CasillaDeNumero from '@/modulos/core/componentes/CasillaDeNumero.vue';
import type { ParteEnEdicion } from '../../composables/jornadas/edicion-de-reparto';
import {
  errorDeLaPersonaEntera,
  notasDeLaParte,
  pideFormaDePago,
} from '../../composables/jornadas/partes-que-se-envian';

/** Lo de una persona ya puesta: medio día o día, sus unidades y, si cobra mixto, qué se le paga. */
const props = defineProps<{
  etiqueta: string;
  unidad: string | null;
  hayUnidades: boolean;
  /** Los del servidor para esta persona, por campo. */
  errores?: Record<string, string>;
}>();
const parte = defineModel<ParteEnEdicion>({ required: true });

const JORNALES = [
  { valor: '1' as const, texto: 'Día' },
  { valor: '0.5' as const, texto: 'Medio día' },
];
const FORMAS = [
  { valor: 'tarea' as const, texto: 'Solo sus tareas' },
  { valor: 'dia' as const, texto: 'Solo el día' },
  { valor: 'dia_y_tarea' as const, texto: 'Los dos' },
];
const boton =
  'min-h-11 rounded-lg px-3 text-sm font-medium ring-1 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none';
const mensajes = (): string[] =>
  [
    errorDeLaPersonaEntera(props.errores ?? {}),
    ...['jornales', 'unidades', 'sePagaPor'].map((c) => props.errores?.[c]),
  ].filter((mensaje) => mensaje !== undefined);
const estilo = (elegido: boolean) =>
  elegido
    ? 'bg-campo-700 text-white ring-campo-700'
    : 'bg-white ring-tierra-300 dark:bg-tierra-900 dark:ring-tierra-600';
</script>

<template>
  <div class="space-y-2">
    <div class="flex flex-wrap items-end gap-2">
      <div class="flex gap-2" role="group" :aria-label="`Jornal de ${etiqueta}`">
        <button
          v-for="opcion in JORNALES"
          :key="opcion.valor"
          type="button"
          :class="[boton, estilo(parte.jornales === opcion.valor)]"
          :aria-pressed="parte.jornales === opcion.valor"
          @click="parte.jornales = opcion.valor"
        >
          {{ opcion.texto }}
        </button>
      </div>
      <label v-if="hayUnidades" class="text-xs text-tierra-600 dark:text-tierra-300">
        Unidades ({{ unidad ?? 'unidad' }})
        <CasillaDeNumero
          :valor="parte.unidades"
          :etiqueta="`Unidades de ${etiqueta}`"
          :aria-invalid="Boolean(errores?.unidades)"
          class="mt-0.5 block min-h-11 w-28 rounded-lg border border-tierra-300 bg-white p-2 text-base text-tierra-900 dark:border-tierra-600 dark:bg-tierra-900 dark:text-white"
          @escribir="parte.unidades = $event"
        />
      </label>
    </div>
    <div
      v-if="pideFormaDePago(parte)"
      class="flex flex-wrap gap-2"
      role="group"
      :aria-label="`Qué se paga a ${etiqueta}`"
    >
      <button
        v-for="opcion in FORMAS"
        :key="opcion.valor"
        type="button"
        :class="[boton, estilo(parte.sePagaPor === opcion.valor)]"
        :aria-pressed="parte.sePagaPor === opcion.valor"
        @click="parte.sePagaPor = opcion.valor"
      >
        {{ opcion.texto }}
      </button>
    </div>
    <p v-for="mensaje in mensajes()" :key="mensaje" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ mensaje }}
    </p>
    <p
      v-for="nota in notasDeLaParte(parte, hayUnidades)"
      :key="nota"
      class="text-xs text-tierra-700 dark:text-tierra-200"
    >
      {{ nota }}
    </p>
  </div>
</template>
