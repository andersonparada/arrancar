<script setup lang="ts">
import { computed } from 'vue';
import { Ban, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  detalleDeDiagnostico,
  detalleDeParto,
  detalleDeServicio,
} from '../../composables/reproduccion/detalles-de-reproduccion';
import type { Especie } from '../../composables/especies';
import type { Diagnostico, Parto, ReproduccionDeLaHembra, Servicio } from '../../servicios/reproduccion.api';

/** La historia de la hembra: servicios, diagnósticos y partos, lo más reciente arriba, con eliminar y anular según permiso. */
const props = defineProps<{ reproduccion: ReproduccionDeLaHembra; especie: Especie }>();
const emit = defineEmits<{
  eliminarServicio: [servicio: Servicio];
  eliminarDiagnostico: [diagnostico: Diagnostico];
  anularParto: [parto: Parto];
}>();
const recientes = <T extends { fecha: string }>(filas: T[]): T[] =>
  [...filas].sort((a, b) => b.fecha.localeCompare(a.fecha));
const servicios = computed(() => recientes(props.reproduccion.servicios));
const diagnosticos = computed(() => recientes(props.reproduccion.diagnosticos));
const partos = computed(() => recientes(props.reproduccion.partos));
</script>

<template>
  <div class="grid gap-4 lg:grid-cols-3">
    <TarjetaBase>
      <h2 class="mb-2 font-semibold">Servicios</h2>
      <p v-if="!servicios.length" class="text-sm text-tierra-600 dark:text-tierra-300">Sin servicios todavía.</p>
      <ul v-else class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <li v-for="servicio in servicios" :key="servicio.id" class="flex items-start justify-between gap-2 py-2">
          <div class="min-w-0 text-sm">
            <p class="font-medium">{{ formatearFecha(servicio.fecha) }}</p>
            <p class="text-tierra-600 dark:text-tierra-300">{{ detalleDeServicio(servicio, especie) }}</p>
          </div>
          <BotonBase
            v-permiso="'ganaderia.reproduccion.eliminar'"
            variante="fantasma"
            pequeno
            :icono="Trash2"
            :aria-label="`Eliminar el servicio del ${formatearFecha(servicio.fecha)}`"
            @click="emit('eliminarServicio', servicio)"
          />
        </li>
      </ul>
    </TarjetaBase>
    <TarjetaBase>
      <h2 class="mb-2 font-semibold">Diagnósticos</h2>
      <p v-if="!diagnosticos.length" class="text-sm text-tierra-600 dark:text-tierra-300">Sin diagnósticos todavía.</p>
      <ul v-else class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <li
          v-for="diagnostico in diagnosticos"
          :key="diagnostico.id"
          class="flex items-start justify-between gap-2 py-2"
        >
          <div class="min-w-0 text-sm">
            <p class="font-medium">{{ formatearFecha(diagnostico.fecha) }}</p>
            <p class="text-tierra-600 dark:text-tierra-300">{{ detalleDeDiagnostico(diagnostico) }}</p>
          </div>
          <BotonBase
            v-permiso="'ganaderia.reproduccion.eliminar'"
            variante="fantasma"
            pequeno
            :icono="Trash2"
            :aria-label="`Eliminar el diagnóstico del ${formatearFecha(diagnostico.fecha)}`"
            @click="emit('eliminarDiagnostico', diagnostico)"
          />
        </li>
      </ul>
    </TarjetaBase>
    <slot name="partos">
      <TarjetaBase>
        <h2 class="mb-2 font-semibold">Partos</h2>
        <p v-if="!partos.length" class="text-sm text-tierra-600 dark:text-tierra-300">Sin partos todavía.</p>
        <ul v-else class="divide-y divide-tierra-200 dark:divide-tierra-700">
          <li v-for="parto in partos" :key="parto.id" class="flex items-start justify-between gap-2 py-2">
            <div class="min-w-0 text-sm">
              <p class="font-medium">
                {{ formatearFecha(parto.fecha) }}
                <InsigniaBase v-if="parto.estado === 'anulado'" tono="rojo">Anulado</InsigniaBase>
              </p>
              <p class="text-tierra-600 dark:text-tierra-300">{{ detalleDeParto(parto) }}</p>
            </div>
            <BotonBase
              v-if="parto.estado === 'vigente'"
              v-permiso="'ganaderia.reproduccion.anular'"
              variante="fantasma"
              pequeno
              :icono="Ban"
              :aria-label="`Anular el parto del ${formatearFecha(parto.fecha)}`"
              @click="emit('anularParto', parto)"
            />
          </li>
        </ul>
      </TarjetaBase>
    </slot>
  </div>
</template>
