<script setup lang="ts">
import { Ban, Syringe, Trash2, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  accionParaCorregir,
  detalleDeAplicacion,
  textoDeRetiroDeCarne,
  textoDeRetiroDeLeche,
} from '../../composables/sanidad/textos-de-sanidad';
import type { Aplicacion, SanidadDelAnimal } from '../../servicios/aplicaciones.api';

/** La pestaña Sanidad: el retiro vigente en grande y las aplicaciones, de la más reciente a la más antigua. */
defineProps<{ sanidad: SanidadDelAnimal | null }>();
const emit = defineEmits<{ aplicar: []; anular: [aplicacion: Aplicacion]; eliminar: [aplicacion: Aplicacion] }>();
</script>

<template>
  <EstadoVacio
    v-if="!sanidad?.aplicaciones.length"
    :icono="Syringe"
    titulo="Este animal todavía no tiene aplicaciones"
    descripcion="Anote aquí una vacuna o una medicina, o aplíquela a todo el lote desde la Manga de sanidad."
  >
    <BotonBase v-permiso="'ganaderia.sanidad.crear'" :icono="Syringe" @click="emit('aplicar')">Aplicar ahora</BotonBase>
  </EstadoVacio>
  <div v-else class="space-y-4">
    <div
      v-if="sanidad.enRetiroDeCarne || sanidad.enRetiroDeLeche"
      class="flex gap-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
      role="alert"
    >
      <TriangleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div>
        <p v-if="sanidad.enRetiroDeCarne && sanidad.retiroDeCarneHasta">
          <strong>En retiro de carne.</strong> {{ textoDeRetiroDeCarne(sanidad.retiroDeCarneHasta) }}.
        </p>
        <p v-if="sanidad.enRetiroDeLeche && sanidad.retiroDeLecheHasta">
          <strong>En retiro de leche.</strong> {{ textoDeRetiroDeLeche(sanidad.retiroDeLecheHasta) }}.
        </p>
      </div>
    </div>
    <TarjetaBase>
      <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold">Aplicaciones</h2>
        <BotonBase v-permiso="'ganaderia.sanidad.crear'" :icono="Syringe" pequeno @click="emit('aplicar')">
          Aplicar
        </BotonBase>
      </div>
      <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <li
          v-for="aplicacion in sanidad.aplicaciones"
          :key="aplicacion.id"
          class="flex flex-wrap items-center justify-between gap-2 py-2.5"
        >
          <div class="min-w-0">
            <p class="font-medium" :class="aplicacion.estado === 'anulada' ? 'line-through opacity-70' : ''">
              {{ aplicacion.productoNombre }}
              <span class="text-sm font-normal text-tierra-600 dark:text-tierra-300"
                >· {{ formatearFecha(aplicacion.fecha) }}</span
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
                >Retiro de leche hasta {{ formatearFecha(aplicacion.retiroDeLecheHasta) }}.</template
              >
            </p>
            <p v-else class="text-xs text-tierra-600 dark:text-tierra-300">
              Motivo: {{ aplicacion.motivoDeAnulacion }}
            </p>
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
    </TarjetaBase>
  </div>
</template>
