<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { Circle, CircleCheck, CircleDashed, CircleMinus, Info, TriangleAlert } from 'lucide-vue-next';
import { textoDelEnlace } from '../ayuda/ayuda-de-pantalla';
import type { PasoVisible } from '../ayuda/juntar-pasos';

/** Un paso de la guía «Primeros pasos». Solo presenta: avisa si la persona omite el paso o lo vuelve a mostrar. */
const props = defineProps<{ paso: PasoVisible }>();
defineEmits<{ omitir: []; reanudar: [] }>();

const ESTADOS = {
  hecho: { icono: CircleCheck, texto: 'Listo', color: 'text-campo-700 dark:text-campo-300' },
  pendiente: { icono: Circle, texto: 'Pendiente', color: 'text-tierra-500 dark:text-tierra-300' },
  omitido: { icono: CircleMinus, texto: 'No lo necesito', color: 'text-tierra-500 dark:text-tierra-300' },
  desconocido: { icono: CircleDashed, texto: 'No se pudo comprobar', color: 'text-tierra-500 dark:text-tierra-300' },
  aviso: { icono: TriangleAlert, texto: 'Aviso', color: 'text-trigo-700 dark:text-trigo-300' },
  informativo: { icono: Info, texto: '', color: 'text-tierra-500 dark:text-tierra-300' },
} as const;

const marca = computed(() => ESTADOS[props.paso.estado]);
const pendiente = computed(() => props.paso.estado === 'pendiente');
const enlaceFuerte =
  'inline-flex items-center rounded-lg bg-campo-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-campo-800 dark:bg-campo-600 dark:hover:bg-campo-500';
const botonSuave =
  'rounded-lg px-2.5 py-1.5 text-sm font-medium text-tierra-700 underline-offset-2 hover:bg-tierra-100 hover:underline dark:text-tierra-200 dark:hover:bg-tierra-800';
</script>

<template>
  <li class="flex gap-3 py-3">
    <component :is="marca.icono" class="mt-0.5 size-5 shrink-0" :class="marca.color" aria-hidden="true" />
    <div class="min-w-0 flex-1">
      <p
        class="font-medium"
        :class="{ 'text-tierra-500 line-through dark:text-tierra-400': paso.estado === 'omitido' }"
      >
        <span v-if="marca.texto" class="sr-only">{{ marca.texto }}: </span>{{ paso.titulo }}
        <span v-if="paso.opcional" class="ml-1 text-sm font-normal text-tierra-600 dark:text-tierra-300"
          >(opcional)</span
        >
      </p>
      <details v-if="pendiente" class="mt-1 text-sm text-tierra-700 dark:text-tierra-300">
        <summary class="w-fit cursor-pointer rounded font-medium text-campo-800 dark:text-campo-300">¿Por qué?</summary>
        <p class="mt-1">{{ paso.porQue }}</p>
      </details>
      <p
        v-else-if="paso.estado === 'informativo' || paso.estado === 'aviso'"
        class="mt-1 text-sm text-tierra-700 dark:text-tierra-300"
      >
        {{ paso.porQue }} {{ paso.detalle }}
      </p>
      <div v-if="paso.ruta && paso.estado !== 'hecho' && paso.estado !== 'omitido'" class="mt-2 flex flex-wrap gap-2">
        <RouterLink :to="paso.ruta" :class="pendiente ? enlaceFuerte : botonSuave">
          {{ textoDelEnlace(paso.destino) }} →
        </RouterLink>
        <button
          v-if="pendiente && paso.tipo === 'si-aplica'"
          type="button"
          :class="botonSuave"
          @click="$emit('omitir')"
        >
          No lo necesito
        </button>
      </div>
      <button
        v-if="paso.estado === 'omitido'"
        type="button"
        :class="[botonSuave, 'mt-1 -ml-2.5']"
        @click="$emit('reanudar')"
      >
        Volver a mostrar
      </button>
    </div>
  </li>
</template>
