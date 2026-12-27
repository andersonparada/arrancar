<script setup lang="ts">
import { computed, watch } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { EdicionDeDescarga } from '../../composables/descarga/edicion-de-descarga';
import type { ReferenciasDeDescarga } from '../../composables/descarga/usar-referencias-de-descarga';

/**
 * Descontar de Inventarios lo que se aplica: se elige la bodega y cuánto sale por animal (en la unidad del artículo).
 * Sin bodega, la aplicación solo se anota. Dice cuánto hay en la bodega elegida para no pasarse.
 */
const props = defineProps<{
  referencias: ReferenciasDeDescarga;
  errores: Record<string, string>;
  /** La cantidad es la de toda la aplicación, no la de cada animal. */
  cantidadTotal?: boolean;
}>();
const descarga = defineModel<EdicionDeDescarga>({ required: true });

const conLotes = computed(() => props.referencias.lotes.length > 0);
const lotes = computed(() => props.referencias.lotes);

/** Sincroniza si el artículo pide lote y suelta el lote elegido si ya no está en la bodega. */
watch(
  [conLotes, lotes, () => descarga.value.bodegaId],
  () => {
    descarga.value.exigeLote = conLotes.value && descarga.value.bodegaId !== null;
    if (descarga.value.loteId && !lotes.value.some((lote) => lote.valor === descarga.value.loteId))
      descarga.value.loteId = null;
  },
  { immediate: true },
);
watch(
  () => descarga.value.bodegaId,
  () => (descarga.value.loteId = null),
);

const unidad = computed(() => props.referencias.hay?.unidad ?? null);
const etiquetaDeCantidad = computed(
  () => `Cantidad ${props.cantidadTotal ? 'total' : 'por animal'}${unidad.value ? ` (${unidad.value})` : ''}`,
);
const hayEnBodega = computed(() => {
  if (!descarga.value.bodegaId || !props.referencias.puedeVerExistencias) return '';
  if (descarga.value.exigeLote && !descarga.value.loteId) return '';
  const hay = props.referencias.hay;
  return hay
    ? `En esta bodega hay ${formatearCantidadDeInventario(hay.cantidad, hay.unidad)}.`
    : 'En esta bodega no hay existencias de este artículo: el servidor no dejará descontar.';
});
</script>

<template>
  <fieldset class="space-y-3 rounded-lg border border-tierra-200 p-3 dark:border-tierra-700">
    <legend class="px-1 text-sm font-medium">Descontar de Inventarios (opcional)</legend>
    <CampoSelector
      v-model="descarga.bodegaId"
      etiqueta="Bodega de la que sale"
      :opciones="referencias.opcionesDeBodegas"
      :error="errores.bodegaId"
    />
    <template v-if="descarga.bodegaId">
      <CampoSelector
        v-if="conLotes"
        v-model="descarga.loteId"
        etiqueta="Lote de inventario"
        :opciones="lotes"
        requerido
        :error="errores.loteId"
      />
      <CampoTexto
        v-model="descarga.cantidad"
        :etiqueta="etiquetaDeCantidad"
        modo-de-entrada="decimal"
        sin-correccion
        requerido
        :error="errores.cantidad"
      />
      <p v-if="hayEnBodega" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ hayEnBodega }}</p>
    </template>
  </fieldset>
</template>
