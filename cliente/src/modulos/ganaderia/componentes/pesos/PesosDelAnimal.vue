<script setup lang="ts">
import { computed } from 'vue';
import { Pencil, Scale, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidad, formatearFecha } from '@/modulos/core/utilidades/formato';
import { LIBRAS_POR_KILO, type UnidadDePeso } from '../../composables/animales/conversion-de-peso';
import type { HistorialDePesos, PesajeConGanancia } from '../../servicios/pesajes.api';
import GraficaDePesos from './GraficaDePesos.vue';

/** La pestaña Pesos: la gráfica, la ganancia diaria reciente y la lista de pesajes, del más reciente al más antiguo. */
const props = defineProps<{
  historial: HistorialDePesos | null;
  unidad: UnidadDePeso;
  mostrar: (kilos: number | string | null) => string;
}>();
const emit = defineEmits<{ pesar: []; corregir: [pesaje: PesajeConGanancia]; eliminar: [pesaje: PesajeConGanancia] }>();

const serie = computed(() =>
  (props.historial?.pesajes ?? []).map(({ fecha, pesoKg }) => ({ fecha, pesoKg: Number(pesoKg) })),
);
const recientes = computed(() => [...(props.historial?.pesajes ?? [])].reverse());
const NOMBRES_DE_METODO = { bascula: 'Báscula', cinta: 'Cinta', estimado: 'Estimado' } as const;

function ganancia(kilos: number | null): string {
  if (kilos === null) return '—';
  // Una ganancia es una diferencia: se convierte tal cual, sin buscar la cifra corta de un peso escrito.
  const valor = props.unidad === 'lb' ? kilos * LIBRAS_POR_KILO : kilos;
  return formatearCantidad(valor, `${props.unidad} por día`, 2);
}
</script>

<template>
  <EstadoVacio
    v-if="!historial?.pesajes.length"
    :icono="Scale"
    titulo="Este animal todavía no tiene pesos"
    descripcion="Registre el primero aquí o pésela en la Manga junto con el resto del lote."
  >
    <BotonBase v-permiso="'ganaderia.pesajes.crear'" :icono="Scale" @click="emit('pesar')">Pesar ahora</BotonBase>
  </EstadoVacio>
  <div v-else class="space-y-4">
    <TarjetaBase>
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold">Peso en el tiempo</h2>
        <BotonBase v-permiso="'ganaderia.pesajes.crear'" :icono="Scale" pequeno @click="emit('pesar')">
          Pesar
        </BotonBase>
      </div>
      <GraficaDePesos :serie="serie" :unidad="unidad" />
      <p class="mt-2 text-sm text-tierra-600 dark:text-tierra-300">
        Ganancia reciente:
        <strong class="text-tierra-900 dark:text-white">{{ ganancia(historial.gananciaRecienteKg) }}</strong>
      </p>
      <p v-if="historial.gananciaRecienteKg === null" class="mt-1 text-xs text-tierra-500">
        La ganancia diaria aparece cuando hay dos pesajes con al menos 7 días de distancia: antes sería ruido de la
        báscula.
      </p>
    </TarjetaBase>
    <TarjetaBase>
      <h2 class="mb-2 font-semibold">Pesajes</h2>
      <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <li
          v-for="pesaje in recientes"
          :key="pesaje.id"
          class="flex flex-wrap items-center justify-between gap-2 py-2.5"
        >
          <div class="min-w-0">
            <p class="font-medium">
              {{ mostrar(pesaje.pesoKg) }}
              <span class="text-sm font-normal text-tierra-600 dark:text-tierra-300"
                >· {{ formatearFecha(pesaje.fecha) }}</span
              >
            </p>
            <p class="text-xs text-tierra-600 dark:text-tierra-300">
              {{ NOMBRES_DE_METODO[pesaje.metodo]
              }}<template v-if="pesaje.condicionCorporal"> · condición {{ pesaje.condicionCorporal }}</template>
              <template v-if="pesaje.esAlDestete"> · al destete</template>
              · {{ ganancia(pesaje.gananciaDiariaKg) }}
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
            >
              Corregir
            </BotonBase>
            <BotonBase
              v-permiso="'ganaderia.pesajes.eliminar'"
              variante="fantasma"
              pequeno
              :icono="Trash2"
              :aria-label="`Eliminar el pesaje del ${formatearFecha(pesaje.fecha)}`"
              @click="emit('eliminar', pesaje)"
            >
              Eliminar
            </BotonBase>
          </div>
        </li>
      </ul>
    </TarjetaBase>
  </div>
</template>
