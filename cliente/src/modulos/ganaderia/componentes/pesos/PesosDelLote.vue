<script setup lang="ts">
import { computed } from 'vue';
import { Pencil, Scale, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { UnidadDePeso } from '../../composables/animales/conversion-de-peso';
import type { HistorialDePesosDeLote, PesajeDeLote } from '../../servicios/pesajes-de-lote.api';
import AvanceDeLevante from './AvanceDeLevante.vue';
import GraficaDePesos from './GraficaDePesos.vue';

/**
 * Los pesos del lote: avance contra el plan de levante, la gráfica del peso promedio con la meta, y los pesajes (del más
 * reciente al más antiguo). El botón «Pesar el lote» solo lo ve quien puede registrar pesajes.
 */
const props = defineProps<{
  historial: HistorialDePesosDeLote | null;
  unidad: UnidadDePeso;
  mostrar: (kilos: number | string | null) => string;
}>();
const emit = defineEmits<{ pesar: []; corregir: [pesaje: PesajeDeLote]; eliminar: [pesaje: PesajeDeLote] }>();

const serie = computed(() =>
  (props.historial?.pesajes ?? []).map(({ fecha, pesoPromedioKg }) => ({ fecha, pesoKg: pesoPromedioKg })),
);
const recientes = computed(() => [...(props.historial?.pesajes ?? [])].reverse());
const hayPesajes = computed(() => (props.historial?.pesajes.length ?? 0) > 0);
const meta = computed(() => (props.historial?.pesoMetaKg ? Number(props.historial.pesoMetaKg) : null));
</script>

<template>
  <TarjetaBase v-if="historial" class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="font-semibold">Pesos del lote</h2>
      <BotonBase v-permiso="'ganaderia.pesajes.crear'" :icono="Scale" pequeno @click="emit('pesar')">
        Pesar el lote
      </BotonBase>
    </div>
    <p v-if="!hayPesajes" class="text-sm text-tierra-600 dark:text-tierra-300">
      Todavía no se ha pesado este lote. Pese todas las cabezas o una muestra y anote el peso total: el sistema calcula
      el promedio y la ganancia diaria.
    </p>
    <template v-else>
      <AvanceDeLevante :historial="historial" :mostrar="mostrar" />
      <GraficaDePesos :serie="serie" :unidad="unidad" :meta-kg="meta" />
      <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <li
          v-for="pesaje in recientes"
          :key="pesaje.id"
          class="flex flex-wrap items-center justify-between gap-2 py-2.5"
        >
          <div class="min-w-0">
            <p class="font-medium">
              {{ mostrar(pesaje.pesoPromedioKg) }} por cabeza
              <span class="text-sm font-normal text-tierra-600 dark:text-tierra-300"
                >· {{ formatearFecha(pesaje.fecha) }}</span
              >
            </p>
            <p class="text-xs text-tierra-600 dark:text-tierra-300">
              {{ pesaje.cabezasPesadas }} {{ pesaje.cabezasPesadas === 1 ? 'cabeza' : 'cabezas' }} ·
              {{ mostrar(pesaje.pesoTotalKg) }} en total
              <template v-if="pesaje.observaciones"> · {{ pesaje.observaciones }}</template>
            </p>
          </div>
          <div class="flex gap-1">
            <BotonBase
              v-permiso="'ganaderia.pesajes.editar'"
              variante="fantasma"
              pequeno
              :icono="Pencil"
              :aria-label="`Corregir el pesaje del ${formatearFecha(pesaje.fecha)}`"
              @click="emit('corregir', pesaje)"
              >Corregir</BotonBase
            >
            <BotonBase
              v-permiso="'ganaderia.pesajes.eliminar'"
              variante="fantasma"
              pequeno
              :icono="Trash2"
              :aria-label="`Eliminar el pesaje del ${formatearFecha(pesaje.fecha)}`"
              @click="emit('eliminar', pesaje)"
              >Eliminar</BotonBase
            >
          </div>
        </li>
      </ul>
    </template>
  </TarjetaBase>
</template>
