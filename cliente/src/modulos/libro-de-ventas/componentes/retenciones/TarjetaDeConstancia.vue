<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  detallesDeConstancia,
  faltaElArchivo,
  tituloDeConstancia,
} from '../../composables/retenciones/datos-de-constancias';
import type { ConstanciaRecibida } from '../../servicios/constancias.api';
import { VENTANA_DE_RETENCIONES } from '../../textos-de-retenciones';

/** Una constancia en la lista; toda la tarjeta se toca para abrirla. */
defineProps<{ constancia: ConstanciaRecibida; cliente: string | null }>();
defineEmits<{ abrir: [] }>();
</script>

<template>
  <button
    type="button"
    class="block h-full w-full rounded-2xl text-left transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
    @click="$emit('abrir')"
  >
    <TarjetaBase class="flex h-full flex-col gap-3" :class="constancia.estado === 'anulada' ? 'opacity-70' : ''">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <p class="truncate font-semibold">{{ tituloDeConstancia(constancia) }}</p>
          <p class="truncate text-sm text-tierra-600 dark:text-tierra-300">
            {{ cliente ?? VENTANA_DE_RETENCIONES.sinCliente }}
          </p>
          <div class="mt-1.5 flex flex-wrap gap-1.5">
            <InsigniaBase v-if="constancia.estado === 'anulada'" tono="rojo">Anulada</InsigniaBase>
            <InsigniaBase v-if="faltaElArchivo(constancia)" tono="trigo">Falta el archivo</InsigniaBase>
          </div>
        </div>
        <ChevronRight class="size-4 shrink-0 text-tierra-400" aria-hidden="true" />
      </div>
      <dl class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
        <div v-for="detalle in detallesDeConstancia(constancia)" :key="detalle.etiqueta" class="min-w-0">
          <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
          <dd class="truncate">{{ detalle.valor }}</dd>
        </div>
      </dl>
    </TarjetaBase>
  </button>
</template>
