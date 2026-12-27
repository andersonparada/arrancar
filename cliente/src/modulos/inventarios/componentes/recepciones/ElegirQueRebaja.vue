<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { formatearCantidadDeInventario, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  conFlete,
  fleteElegido,
  TEXTOS_DE_ORIGEN,
  type EdicionDeRebaja,
} from '../../composables/recepciones/edicion-de-rebaja';

/** Qué rebaja la nota: la mercadería recibida, renglones del saldo inicial o un flete. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeRebaja>({ required: true });
</script>

<template>
  <fieldset v-if="edicion.origenes.length > 1" class="space-y-1">
    <legend class="text-sm font-medium">Qué rebaja la nota</legend>
    <label v-for="origen in edicion.origenes" :key="origen" class="flex min-h-11 items-center gap-2">
      <input v-model="edicion.origen" type="radio" name="origen-de-rebaja" :value="origen" class="size-4" />
      {{ TEXTOS_DE_ORIGEN[origen] }}
    </label>
  </fieldset>
  <fieldset v-if="edicion.origen === 'saldos_iniciales'" class="space-y-1">
    <legend class="text-sm font-medium">Renglones del saldo inicial que trae la nota</legend>
    <p v-if="errores.saldos" role="alert" class="text-sm text-red-700 dark:text-red-300">{{ errores.saldos }}</p>
    <label v-for="saldo in edicion.saldos" :key="saldo.movimientoId" class="flex min-h-11 items-start gap-3 py-1">
      <input v-model="edicion.elegidos" type="checkbox" :value="saldo.movimientoId" class="mt-1 size-5" />
      <span class="min-w-0">
        <span class="block font-medium">{{ saldo.articuloNombre }} ({{ saldo.articuloCodigo }})</span>
        <span class="block text-sm text-tierra-600 dark:text-tierra-300">
          Quedan {{ formatearCantidadDeInventario(saldo.quedan, saldo.unidadBaseNombre) }} · {{ saldo.bodegaNombre }}
          <template v-if="saldo.loteCodigo"> · Lote {{ saldo.loteCodigo }}</template>
          <template v-if="saldo.costo !== null"> · costó {{ formatearMonto(saldo.costo) }}</template>
        </span>
      </span>
    </label>
  </fieldset>
  <template v-if="edicion.origen === 'costo_adicional'">
    <CampoSelector
      v-if="edicion.fletes.length > 1"
      :model-value="edicion.fleteId"
      etiqueta="Flete o costo que rebaja"
      :opciones="
        edicion.fletes.map((flete) => ({
          valor: flete.lineaId,
          texto: `${flete.documento} · línea ${flete.numeroDeLinea}`,
        }))
      "
      @update:model-value="edicion = conFlete(edicion, String($event))"
    />
    <p v-if="fleteElegido(edicion)" class="text-sm">
      Repartido {{ formatearMonto(fleteElegido(edicion)!.repartido) }}, ya rebajado
      {{ formatearMonto(fleteElegido(edicion)!.rebajado) }}. Puede rebajar hasta
      {{ formatearMonto(fleteElegido(edicion)!.neto) }}.
    </p>
  </template>
</template>
