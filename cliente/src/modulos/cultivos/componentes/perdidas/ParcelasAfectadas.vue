<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import type { ParcelaEnEdicion } from '../../composables/perdidas/edicion-de-perdida';
import { ABREVIATURAS_DE_UNIDAD } from '../../composables/superficie/unidades-de-superficie';
import type { UnidadDeSuperficie } from '../../composables/superficie/edicion-de-superficie';

/**
 * Las parcelas del ciclo: se marcan las afectadas y, por cada una, si fue toda o solo una parte (y cuánta, en la unidad
 * elegida). Por omisión cuenta toda la parcela sembrada.
 */
defineProps<{
  unidad: UnidadDeSuperficie;
  hayCiclo: boolean;
  sinPermiso: boolean;
  errores: Record<string, string>;
}>();
const parcelas = defineModel<ParcelaEnEdicion[]>({ required: true });
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="mb-2 text-sm font-medium text-tierra-700 dark:text-tierra-200">
      Parcelas afectadas<span class="text-red-600" aria-hidden="true"> *</span>
    </legend>
    <p v-if="!hayCiclo" class="text-sm text-tierra-500">Elija primero el ciclo para ver sus parcelas.</p>
    <p v-else-if="sinPermiso" class="text-sm text-amber-800 dark:text-amber-300" role="status">
      Su usuario no puede ver los ciclos, así que no se pueden ofrecer sus parcelas. Pida ese permiso.
    </p>
    <ul v-else class="space-y-3">
      <li
        v-for="(parcela, indice) in parcelas"
        :key="parcela.parcelaId"
        class="space-y-2 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <label class="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input
            v-model="parcela.elegida"
            type="checkbox"
            class="size-5 rounded accent-campo-700 focus-visible:ring-2 focus-visible:ring-campo-500"
          />
          {{ parcela.texto }}
          <span class="font-normal text-tierra-500">({{ formatearCantidad(parcela.areaSembradaM2, 'm²', 2) }})</span>
        </label>
        <template v-if="parcela.elegida">
          <label class="flex min-h-11 items-center gap-3 text-sm">
            <input
              v-model="parcela.parcial"
              type="checkbox"
              class="size-5 rounded accent-campo-700 focus-visible:ring-2 focus-visible:ring-campo-500"
            />
            Solo se perdió una parte de esta parcela
          </label>
          <CampoTexto
            v-if="parcela.parcial"
            v-model="parcela.cifra"
            :etiqueta="`Superficie perdida (${ABREVIATURAS_DE_UNIDAD[unidad]})`"
            modo-de-entrada="decimal"
            :error="errores[`parcelas.${indice}.superficieM2`]"
          />
        </template>
      </li>
    </ul>
  </fieldset>
</template>
