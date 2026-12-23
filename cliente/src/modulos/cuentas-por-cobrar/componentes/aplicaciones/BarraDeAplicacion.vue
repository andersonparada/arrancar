<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ResumenDeAplicacion } from '../../composables/aplicaciones/edicion-de-aplicacion';

/** Cuánto va a rebajar la nota y cuánto le queda libre, siempre a la vista (pegado abajo en el celular). */
defineProps<{ resumen: ResumenDeAplicacion; enviando: boolean; textoDelBoton?: string }>();
defineEmits<{ cancelar: [] }>();
const dinero = (centavos: number): string => formatearMonto(centavosATexto(centavos));
</script>

<template>
  <div
    class="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t border-tierra-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:rounded-2xl sm:border sm:px-5 dark:border-tierra-700 dark:bg-tierra-900/95"
  >
    <p class="text-sm" aria-live="polite">
      <span class="block text-xs text-tierra-500">Rebaja a las facturas</span>
      <strong class="text-xl" :class="{ 'text-red-700 dark:text-red-400': resumen.sobrepasa }">
        {{ dinero(resumen.aplicadoCentavos) }}
      </strong>
      <span class="ml-2 text-xs text-tierra-600 dark:text-tierra-300">
        de {{ dinero(resumen.libreCentavos) }} libres
      </span>
      <span v-if="!resumen.sobrepasa && resumen.aplicadoCentavos > 0" class="ml-2 text-xs font-medium">
        · quedan {{ dinero(resumen.restanteCentavos) }}
      </span>
      <span v-if="resumen.sobrepasa" class="ml-2 text-xs font-medium text-red-700 dark:text-red-400" role="alert">
        · se pasa de lo libre
      </span>
    </p>
    <div class="flex gap-2 sm:justify-end">
      <BotonBase variante="secundario" class="flex-1 sm:flex-none" @click="$emit('cancelar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" class="flex-1 sm:flex-none" :cargando="enviando">
        {{ textoDelBoton ?? 'Aplicar la nota' }}
      </BotonBase>
    </div>
  </div>
</template>
