<script setup lang="ts">
import { computed, useId } from 'vue';
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { tituloDeDocumento } from '../../composables/detalles-de-documento';
import { detallesDePendiente, esPorCobrar } from '../../composables/sin-cartera/edicion-de-sin-cartera';
import type { PendienteSinCartera } from '../../servicios/tipos-de-sin-cartera';
import { VENTANA_SIN_CARTERA } from '../../textos-de-sin-cartera';

/** Un documento de la bandeja. El que no puede entrar no tiene casilla y dice por qué. */
const props = defineProps<{ pendiente: PendienteSinCartera; marcado: boolean; verEnElLibro: boolean }>();
defineEmits<{ alternar: [] }>();
const idDeCasilla = useId();
const libro = computed(() => ({
  name: 'libro-de-ventas.documentos.ficha',
  params: { documentoId: props.pendiente.documentoId },
}));
</script>

<template>
  <TarjetaBase class="flex h-full flex-col gap-3" :class="{ 'ring-2 ring-campo-500': marcado }">
    <div class="flex items-start gap-3">
      <input
        v-if="!pendiente.impedimento"
        :id="idDeCasilla"
        type="checkbox"
        class="mt-1 size-5 shrink-0 rounded border-tierra-300 text-campo-600 focus:ring-campo-500"
        :checked="marcado"
        @change="$emit('alternar')"
      />
      <component :is="pendiente.impedimento ? 'div' : 'label'" :for="idDeCasilla" class="min-w-0 flex-1">
        <span class="block font-semibold break-words">{{ tituloDeDocumento(pendiente) }}</span>
        <span class="block text-sm break-words text-tierra-600 dark:text-tierra-300">
          {{ pendiente.clienteNombre ?? 'Sin cliente' }}
        </span>
      </component>
      <InsigniaBase :tono="esPorCobrar(pendiente) ? 'trigo' : 'campo'">
        {{ esPorCobrar(pendiente) ? 'Por cobrar' : 'A favor' }}
      </InsigniaBase>
    </div>
    <dl class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
      <div v-for="detalle in detallesDePendiente(pendiente)" :key="detalle.etiqueta" class="min-w-0">
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd class="truncate">{{ detalle.valor }}</dd>
      </div>
    </dl>
    <p v-if="pendiente.impedimento" class="text-sm text-trigo-700 dark:text-trigo-300">
      No puede entrar: {{ pendiente.impedimento }}
    </p>
    <RouterLink
      v-if="verEnElLibro"
      :to="libro"
      class="self-start rounded text-sm font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
    >
      {{ VENTANA_SIN_CARTERA.verEnElLibro }}
    </RouterLink>
  </TarjetaBase>
</template>
