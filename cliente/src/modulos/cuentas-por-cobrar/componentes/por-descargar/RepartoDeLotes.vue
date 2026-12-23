<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import { estaVencido } from '../../composables/lotes-vencidos';
import type { Reparto } from '../../composables/por-descargar/reparto-de-lotes';
import type { LineaPorDescargar } from '../../servicios/por-descargar.api';

/** Cuánto sale de cada lote; el vencido solo se puede llenar si la empresa deja autorizarlo. */
const props = defineProps<{ linea: LineaPorDescargar; autoriza: boolean }>();
const reparto = defineModel<Reparto>({ required: true });

const vencido = (lote: LineaPorDescargar['lotes'][number]) => estaVencido(lote, props.linea.fechaDeDescarga);

function etiqueta(lote: LineaPorDescargar['lotes'][number]): string {
  const hay = formatearCantidadDeInventario(lote.disponible, props.linea.unidad ?? undefined);
  const fecha = lote.fechaDeVencimiento ? formatearFecha(lote.fechaDeVencimiento) : null;
  const vence = fecha ? ` · ${vencido(lote) ? 'Vencido el' : 'vence'} ${fecha}` : '';
  return `Lote ${lote.codigo} (hay ${hay})${vence}`;
}
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-medium">De qué lotes sale {{ linea.descripcion }}</legend>
    <CampoTexto
      v-for="lote in linea.lotes"
      :key="lote.id"
      :model-value="reparto[lote.id] ?? ''"
      :etiqueta="etiqueta(lote)"
      modo-de-entrada="decimal"
      :solo-lectura="vencido(lote) && !autoriza"
      autocompletar="off"
      @update:model-value="reparto = { ...reparto, [lote.id]: String($event ?? '') }"
    />
  </fieldset>
</template>
