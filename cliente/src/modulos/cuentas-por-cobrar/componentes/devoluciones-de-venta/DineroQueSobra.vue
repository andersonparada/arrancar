<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Reparto } from '../../composables/devoluciones-de-venta/dinero-de-la-devolucion';
import type { EdicionDeLaDevolucion } from '../../composables/devoluciones-de-venta/edicion-de-devolucion-de-venta';

/** A dónde va el dinero: primero la deuda de la venta; lo que sobra se entrega o queda a favor. */
const props = defineProps<{
  reparto: Reparto;
  pagadaConCheque: boolean;
  errores: Record<string, string>;
  avisos?: string[] | undefined;
}>();
const edicion = defineModel<EdicionDeLaDevolucion>({ required: true });
/** El aviso de lo que falta elegir se quita al elegir. */
const errorDelDestino = computed(() => (props.reparto.destino ? undefined : props.errores.destino));
const dinero = (centavos: number) => formatearMonto(centavosATexto(centavos));
const OPCIONES = {
  entregar: { texto: 'Entregar el dinero', ayuda: 'Se le devuelve ahora.' },
  a_favor: { texto: 'Dejar a favor', ayuda: 'Queda como saldo del cliente para otra compra.' },
};
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="font-semibold">El dinero</h2>
    <dl class="grid grid-cols-3 gap-2 text-sm" aria-live="polite">
      <div>
        <dt class="text-tierra-600 dark:text-tierra-300">Vuelve</dt>
        <dd class="font-semibold tabular-nums">{{ dinero(reparto.total) }}</dd>
      </div>
      <div>
        <dt class="text-tierra-600 dark:text-tierra-300">Baja la deuda</dt>
        <dd class="font-semibold tabular-nums">{{ dinero(reparto.aLaDeuda) }}</dd>
      </div>
      <div>
        <dt class="text-tierra-600 dark:text-tierra-300">Sobra</dt>
        <dd class="font-semibold tabular-nums">{{ dinero(reparto.sobrante) }}</dd>
      </div>
    </dl>
    <label v-if="pagadaConCheque && reparto.sobrante > 0" class="flex items-start gap-2 text-sm">
      <input v-model="edicion.chequeConfirmado" type="checkbox" class="mt-0.5 size-5 rounded accent-campo-700" />
      El cheque con que se pagó ya se cobró (sin eso, el dinero solo puede quedar a favor)
    </label>
    <fieldset v-if="reparto.sobrante > 0 && reparto.posibles.length > 0" class="grid gap-2 sm:grid-cols-2">
      <legend class="mb-1 text-sm font-medium">¿Qué se hace con {{ dinero(reparto.sobrante) }}?</legend>
      <label
        v-for="opcion in reparto.posibles"
        :key="opcion"
        class="flex cursor-pointer gap-2 rounded-lg p-3 text-sm ring-1 ring-tierra-200 has-checked:ring-2 has-checked:ring-campo-600 dark:ring-tierra-700"
      >
        <input
          type="radio"
          name="destino-del-sobrante"
          :value="opcion"
          :checked="reparto.destino === opcion"
          :aria-invalid="!!errorDelDestino"
          @change="edicion.destino = opcion"
        />
        <span>
          <strong class="block">{{ OPCIONES[opcion].texto }}</strong>
          {{ OPCIONES[opcion].ayuda }}
        </span>
      </label>
    </fieldset>
    <p
      v-for="aviso in avisos"
      :key="aviso"
      class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"
      role="status"
    >
      {{ aviso }}
    </p>
    <p v-if="errorDelDestino" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errorDelDestino }}</p>
  </TarjetaBase>
</template>
