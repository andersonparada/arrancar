<script setup lang="ts">
import { Ban } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { cabezasDeCategoria } from '../../composables/animales/textos-de-animales';
import { nombreDeMovimiento, signoDe } from '../../composables/cabezas/edicion-de-movimientos';
import type { MovimientoDeLote } from '../../servicios/cabezas.api';

/** Lo que entró y salió del lote. Lo de una compra, venta, baja, traslado o camada se anula en su documento. */
defineProps<{ movimientos: MovimientoDeLote[] }>();
const emit = defineEmits<{ anular: [movimiento: MovimientoDeLote] }>();

const esDeDocumento = (m: MovimientoDeLote) => !!(m.compraId || m.bajaId || m.trasladoId || m.partoId);
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="font-semibold">Entradas y salidas</h2>
    <p v-if="!movimientos.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Todavía no hay cabezas en este lote. Anote las que ya tiene con «Anotar entrada», o regístrelas con una compra.
    </p>
    <ul v-else class="max-h-[32rem] divide-y divide-tierra-200 overflow-y-auto dark:divide-tierra-700">
      <li v-for="m in movimientos" :key="m.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
        <div class="min-w-0" :class="{ 'opacity-60': m.estado === 'anulado' }">
          <p class="font-medium">
            {{ cabezasDeCategoria(m.categoria, m.cabezas, signoDe(m.tipo)) }} ·
            {{ nombreDeMovimiento(m) }}
          </p>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">
            {{ formatearFecha(m.fecha) }}{{ m.detalle ? ` · ${m.detalle}` : '' }}
            <template v-if="m.retiroDeCarneHasta">
              · En retiro hasta {{ formatearFecha(m.retiroDeCarneHasta) }}</template
            >
            <template v-if="m.retiroDeHuevosHasta">
              · Huevos en retiro hasta {{ formatearFecha(m.retiroDeHuevosHasta) }}</template
            >
            <template v-if="m.motivoDeAnulacion"> · Anulado: {{ m.motivoDeAnulacion }}</template>
          </p>
        </div>
        <InsigniaBase v-if="m.estado === 'anulado'" tono="rojo">Anulado</InsigniaBase>
        <RouterLink
          v-else-if="m.bajaId"
          v-permiso="'ganaderia.bajas.ver'"
          :to="{ name: 'ganaderia.bajas.ficha', params: { bajaId: m.bajaId } }"
          class="text-sm font-medium text-campo-800 underline-offset-2 hover:underline dark:text-campo-300"
        >
          Ver la baja
        </RouterLink>
        <RouterLink
          v-else-if="m.compraId"
          v-permiso="'ganaderia.compras.ver'"
          :to="{ name: 'ganaderia.compras.ficha', params: { compraId: m.compraId } }"
          class="text-sm font-medium text-campo-800 underline-offset-2 hover:underline dark:text-campo-300"
        >
          Ver la compra
        </RouterLink>
        <RouterLink
          v-else-if="m.partoId && m.madreId"
          v-permiso="'ganaderia.reproduccion.ver'"
          :to="{ name: 'ganaderia.animales.ficha', params: { animalId: m.madreId } }"
          class="text-sm font-medium text-campo-800 underline-offset-2 hover:underline dark:text-campo-300"
        >
          Ver la cerda
        </RouterLink>
        <span v-else-if="m.partoId" class="text-sm text-tierra-600 dark:text-tierra-300">De una camada</span>
        <BotonBase
          v-else-if="!esDeDocumento(m)"
          v-permiso="'ganaderia.lotes.anular'"
          variante="fantasma"
          :icono="Ban"
          @click="emit('anular', m)"
        >
          Anular
        </BotonBase>
      </li>
    </ul>
  </TarjetaBase>
</template>
