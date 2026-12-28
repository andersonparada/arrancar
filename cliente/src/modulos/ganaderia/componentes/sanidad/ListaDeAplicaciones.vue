<script setup lang="ts">
import { Ban, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { textoDeCabezas } from '../../composables/cabezas/lotes-por-cabezas';
import { accionParaCorregir, detalleDeAplicacion } from '../../composables/sanidad/textos-de-sanidad';
import type { Aplicacion } from '../../servicios/aplicaciones.api';

/** Aplicaciones de un animal o de un lote, con anular o eliminar según lo que descargaron o apartaron. */
defineProps<{ aplicaciones: Aplicacion[] }>();
const emit = defineEmits<{ anular: [aplicacion: Aplicacion]; eliminar: [aplicacion: Aplicacion] }>();
</script>

<template>
  <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
    <li
      v-for="aplicacion in aplicaciones"
      :key="aplicacion.id"
      class="flex flex-wrap items-center justify-between gap-2 py-2.5"
    >
      <div class="min-w-0">
        <p class="font-medium" :class="aplicacion.estado === 'anulada' ? 'line-through opacity-70' : ''">
          {{ aplicacion.productoNombre }}
          <span class="text-sm font-normal text-tierra-600 dark:text-tierra-300"
            >· {{ formatearFecha(aplicacion.fecha)
            }}<template v-if="aplicacion.cabezas"> · {{ textoDeCabezas(aplicacion.cabezas) }}</template></span
          >
          <InsigniaBase v-if="aplicacion.estado === 'anulada'" tono="rojo" class="ml-1">Anulada</InsigniaBase>
        </p>
        <p v-if="detalleDeAplicacion(aplicacion)" class="text-xs text-tierra-600 dark:text-tierra-300">
          {{ detalleDeAplicacion(aplicacion) }}
        </p>
        <p v-if="aplicacion.estado === 'vigente'" class="text-xs text-tierra-600 dark:text-tierra-300">
          <template v-if="aplicacion.retiroDeCarneHasta"
            >Retiro de carne hasta {{ formatearFecha(aplicacion.retiroDeCarneHasta) }}. </template
          ><template v-if="aplicacion.retiroDeLecheHasta"
            >Retiro de leche hasta {{ formatearFecha(aplicacion.retiroDeLecheHasta) }}. </template
          ><template v-if="aplicacion.retiroDeHuevosHasta"
            >Retiro de huevos hasta {{ formatearFecha(aplicacion.retiroDeHuevosHasta) }}.</template
          >
        </p>
        <p v-else class="text-xs text-tierra-600 dark:text-tierra-300">Motivo: {{ aplicacion.motivoDeAnulacion }}</p>
      </div>
      <div class="flex gap-1">
        <BotonBase
          v-if="accionParaCorregir(aplicacion) === 'anular'"
          v-permiso="'ganaderia.sanidad.anular'"
          variante="fantasma"
          pequeno
          :icono="Ban"
          :aria-label="`Anular la aplicación de ${aplicacion.productoNombre} del ${formatearFecha(aplicacion.fecha)}`"
          @click="emit('anular', aplicacion)"
        >
          Anular
        </BotonBase>
        <BotonBase
          v-else-if="accionParaCorregir(aplicacion) === 'eliminar'"
          v-permiso="'ganaderia.sanidad.eliminar'"
          variante="fantasma"
          pequeno
          :icono="Trash2"
          :aria-label="`Eliminar la aplicación de ${aplicacion.productoNombre} del ${formatearFecha(aplicacion.fecha)}`"
          @click="emit('eliminar', aplicacion)"
        >
          Eliminar
        </BotonBase>
      </div>
    </li>
  </ul>
</template>
