<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Cubrible, LineaPorLigar } from '../../composables/por-facturar/edicion-de-liga';

/** Una línea de la factura y las entradas que puede cubrir. */
defineProps<{ cubribles: Cubrible[]; error?: string }>();
const linea = defineModel<LineaPorLigar>({ required: true });
const emit = defineEmits<{ alternar: [movimientoId: string] }>();
</script>

<template>
  <TarjetaBase>
    <fieldset class="space-y-3">
      <legend class="font-semibold">{{ linea.descripcion }} · {{ formatearMonto(linea.costo) }}</legend>
      <p v-if="!cubribles.length" class="text-sm text-tierra-500">No queda nada por ligar con esta línea.</p>
      <ul class="space-y-1">
        <li v-for="c in cubribles" :key="c.movimientoId">
          <label class="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm">
            <input
              type="checkbox"
              class="mt-0.5 size-5 shrink-0"
              :checked="linea.elegidas.includes(c.movimientoId)"
              @change="emit('alternar', c.movimientoId)"
            />
            <span class="min-w-0">
              <span class="font-medium">{{ c.articuloNombre }}</span>
              · {{ formatearCantidad(c.porFacturar) }} {{ c.unidadNombre }}
              <span class="block text-tierra-600 dark:text-tierra-300">
                Entrada n.º {{ c.numero }} del {{ formatearFecha(c.fecha) }} ·
                {{ c.vale ? `vale ${c.vale}` : 'sin vale' }}
              </span>
            </span>
          </label>
        </li>
      </ul>
      <CampoTexto
        v-if="linea.elegidas.length"
        v-model="linea.cantidadFacturada"
        etiqueta="Cuánto factura esta línea"
        modo-de-entrada="decimal"
        :error="error"
      />
    </fieldset>
  </TarjetaBase>
</template>
